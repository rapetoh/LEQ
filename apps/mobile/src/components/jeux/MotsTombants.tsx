import type { JeuDe, ReponsesJeu } from '@leq/domaine'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { Icone } from '@/components/ui/Icone'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { melanger } from '@/services/jeux'
import { vibrerErreur, vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

import { CadreJeu, CompteARebours, Vies } from './CadreJeu'

// Les mots qui tombent: Rebecca's piano, with words for notes. Words fall in three lanes as white
// keys, each lane its own colour; the person taps the ones that carry a sentence and lets the
// fillers fall. Every word looks the same until it is touched: the game is to read it, so nothing
// in its colour gives it away. A good catch flashes green with « +1 », a filler orange with the
// heart it costs.

const COLONNES = 3
/** A word takes this long to cross the screen at the start, and speeds up to the second value. */
const CHUTE_DEBUT_MS = 4600
const CHUTE_FIN_MS = 3000
/** One word every this many milliseconds at the start, and at the end. */
const RYTHME_DEBUT_MS = 1000
const RYTHME_FIN_MS = 620
/** A share of the falling words are fillers. */
const PART_PIEGES = 0.36
/** Each lane its colour, like the keys of a toy piano: blue, gold, orange. */
const TEINTES_COULOIRS = [
  { socle: '#1d5fc7', voile: 'rgba(42, 111, 224, 0.10)' },
  { socle: '#d99b32', voile: 'rgba(255, 189, 89, 0.08)' },
  { socle: '#d64f00', voile: 'rgba(255, 94, 1, 0.08)' },
] as const

interface MotEnChute {
  id: number
  texte: string
  bon: boolean
  colonne: number
  dureeMs: number
}

export function MotsTombants({
  jeu,
  onFin,
  onQuitter,
}: {
  jeu: JeuDe<'mots_tombants'>
  onFin: (reponses: ReponsesJeu, dureeS: number) => void
  onQuitter: () => void
}) {
  const minuteries = useMinuteries()
  const [phase, setPhase] = useState<'rebours' | 'partie'>('rebours')
  const [mots, setMots] = useState<MotEnChute[]>([])
  const [hauteur, setHauteur] = useState(0)
  const [largeur, setLargeur] = useState(0)
  const [ecoule, setEcoule] = useState(0)
  // Shown on screen, and kept in a ref for the end of the game, which reads it outside a render.
  const [compte, setCompte] = useState({ attrapes: 0, pieges: 0, manques: 0 })
  const compteRef = useRef({ attrapes: 0, pieges: 0, manques: 0 })
  const compter = useCallback((champ: 'attrapes' | 'pieges' | 'manques') => {
    compteRef.current = { ...compteRef.current, [champ]: compteRef.current[champ] + 1 }
    setCompte(compteRef.current)
  }, [])
  const fini = useRef(false)
  const prochainId = useRef(0)
  const debut = useRef(0)
  const dernieresColonnes = useRef<number[]>([])

  // Two decks dealt in turn, reshuffled when empty, so a word comes back only after the others.
  const paquets = useRef<{ bons: string[]; pieges: string[] }>({ bons: [], pieges: [] })
  const tirerMot = useCallback((): { texte: string; bon: boolean } => {
    const bon = Math.random() >= PART_PIEGES
    const cle = bon ? 'bons' : 'pieges'
    if (paquets.current[cle].length === 0)
      paquets.current[cle] = melanger(bon ? jeu.bons : jeu.pieges)
    return { texte: paquets.current[cle].pop() as string, bon }
  }, [jeu.bons, jeu.pieges])

  const vies = Math.max(0, jeu.vies - compte.pieges)
  const dureeMs = jeu.duree_s * 1000

  const terminer = useCallback(() => {
    if (fini.current) return
    fini.current = true
    const c = compteRef.current
    onFin(
      {
        mecanique: 'mots_tombants',
        attrapes: c.attrapes,
        pieges_touches: c.pieges,
        manques: c.manques,
      },
      (Date.now() - debut.current) / 1000,
    )
  }, [onFin])

  // The clock, and the words dropped on it, faster as the game goes on.
  useEffect(() => {
    if (phase !== 'partie' || hauteur === 0) return
    debut.current = Date.now()
    let prochain = 0
    const annuler = minuteries.chaque(80, () => {
      const passe = Date.now() - debut.current
      setEcoule(passe)
      if (passe >= dureeMs) {
        annuler()
        terminer()
        return
      }
      if (passe < prochain) return
      const avance = passe / dureeMs
      prochain = passe + RYTHME_DEBUT_MS - (RYTHME_DEBUT_MS - RYTHME_FIN_MS) * avance
      // A lane different from the last two, so two words never fall on top of each other.
      const libres = [0, 1, 2].filter((c) => !dernieresColonnes.current.includes(c))
      const colonne = libres[Math.floor(Math.random() * libres.length)] ?? 0
      dernieresColonnes.current = [...dernieresColonnes.current.slice(-1), colonne]
      const { texte, bon } = tirerMot()
      prochainId.current += 1
      setMots((courants) => [
        ...courants,
        {
          id: prochainId.current,
          texte,
          bon,
          colonne,
          dureeMs: CHUTE_DEBUT_MS - (CHUTE_DEBUT_MS - CHUTE_FIN_MS) * avance,
        },
      ])
    })
    return annuler
  }, [phase, hauteur, dureeMs, terminer, tirerMot, minuteries])

  useEffect(() => {
    if (phase === 'partie' && vies === 0) terminer()
  }, [phase, vies, terminer])

  const toucher = useCallback(
    (mot: MotEnChute) => {
      if (fini.current) return
      if (mot.bon) {
        vibrerLeger()
        compter('attrapes')
      } else {
        vibrerErreur()
        compter('pieges')
      }
    },
    [compter],
  )

  const sortir = useCallback(
    (mot: MotEnChute, touche: boolean) => {
      setMots((courants) => courants.filter((m) => m.id !== mot.id))
      if (!touche && mot.bon && !fini.current) compter('manques')
    },
    [compter],
  )

  const mesurer = (e: LayoutChangeEvent) => {
    setHauteur(e.nativeEvent.layout.height)
    setLargeur(e.nativeEvent.layout.width)
  }

  return (
    <CadreJeu
      nom={t('jeux.noms.mots_tombants')}
      progression={phase === 'partie' ? Math.max(0, 1 - ecoule / dureeMs) : 1}
      droite={<Vies restantes={vies} total={jeu.vies} />}
      onQuitter={onQuitter}
    >
      <Compteur valeur={compte.attrapes} />
      <View style={styles.terrain} onLayout={mesurer}>
        {/* The three lanes, drawn faintly so the eye knows where words fall. */}
        <View style={styles.couloirs} pointerEvents="none">
          {[0, 1, 2].map((c) => (
            <View
              key={c}
              style={[
                styles.couloir,
                c < 2 && styles.couloirBord,
                { backgroundColor: TEINTES_COULOIRS[c]?.voile },
              ]}
            />
          ))}
        </View>
        {hauteur > 0
          ? mots.map((mot) => (
              <MotQuiTombe
                key={mot.id}
                mot={mot}
                hauteur={hauteur}
                largeurColonne={largeur / COLONNES}
                onToucher={toucher}
                onSortie={sortir}
              />
            ))
          : null}
        {phase === 'rebours' ? <CompteARebours onFini={() => setPhase('partie')} /> : null}
      </View>
    </CadreJeu>
  )
}

function MotQuiTombe({
  mot,
  hauteur,
  largeurColonne,
  onToucher,
  onSortie,
}: {
  mot: MotEnChute
  hauteur: number
  largeurColonne: number
  onToucher: (mot: MotEnChute) => void
  onSortie: (mot: MotEnChute, touche: boolean) => void
}) {
  const chute = useSharedValue(-70)
  const eclat = useSharedValue(0)
  const [touche, setTouche] = useState(false)
  const toucheRef = useRef(false)

  const tombe = useCallback(() => {
    if (!toucheRef.current) onSortie(mot, false)
  }, [mot, onSortie])
  const eclate = useCallback(() => onSortie(mot, true), [mot, onSortie])

  useEffect(() => {
    chute.set(
      withTiming(hauteur + 20, { duration: mot.dureeMs, easing: Easing.linear }, (fin) => {
        if (fin) scheduleOnRN(tombe)
      }),
    )
    return () => cancelAnimation(chute)
    // The fall starts once, when the word appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const appuyer = () => {
    if (toucheRef.current) return
    toucheRef.current = true
    setTouche(true)
    cancelAnimation(chute)
    onToucher(mot)
    eclat.set(
      withTiming(1, { duration: 260 }, (fin) => {
        if (fin) scheduleOnRN(eclate)
      }),
    )
  }

  const style = useAnimatedStyle(() => ({
    opacity: 1 - eclat.get() * eclat.get(),
    transform: [{ translateY: chute.get() }, { scale: 1 + 0.25 * eclat.get() }],
  }))
  const styleGain = useAnimatedStyle(() => ({
    opacity: eclat.get() < 0.7 ? 1 : (1 - eclat.get()) / 0.3,
    transform: [{ translateY: -14 - 26 * eclat.get() }],
  }))

  const fondTouche = mot.bon ? couleurs.vertJeu : couleurs.orange
  const socle = TEINTES_COULOIRS[mot.colonne]?.socle ?? couleurs.bleu

  return (
    <Animated.View
      style={[
        styles.mot,
        {
          left: mot.colonne * largeurColonne + espaces.xs,
          width: largeurColonne - espaces.xs * 2,
        },
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={mot.texte}
        onPressIn={appuyer}
        hitSlop={8}
        style={[
          styles.puce,
          { borderBottomColor: socle },
          touche && { backgroundColor: fondTouche, borderBottomColor: fondTouche },
        ]}
      >
        <Text
          style={[styles.texte, touche && { color: couleurs.blanc }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {mot.texte}
        </Text>
      </Pressable>
      {touche ? (
        <Animated.View style={[styles.gain, styleGain]} pointerEvents="none">
          {mot.bon ? (
            <Text style={[styles.gainTexte, { color: couleurs.vertJeu }]}>+1</Text>
          ) : (
            <Icone
              sf="heart.slash.fill"
              material="heart-broken"
              taille={22}
              couleur={couleurs.orange}
            />
          )}
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

/** The words caught, big, with a little jump at each one. */
function Compteur({ valeur }: { valeur: number }) {
  const echelle = useSharedValue(1)
  const precedente = useRef(valeur)
  useEffect(() => {
    if (valeur > precedente.current) {
      echelle.set(withSequence(withTiming(1.25, { duration: 90 }), withSpring(1, { damping: 8 })))
    }
    precedente.current = valeur
  }, [valeur, echelle])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: echelle.get() }] }))
  return (
    <View style={styles.compteur} accessibilityLabel={t('jeux.attrapesLibelle')}>
      <Animated.Text style={[styles.compteurChiffre, style]}>
        {t('jeux.attrapes', { n: valeur })}
      </Animated.Text>
      <Text style={styles.compteurLibelle}>{t('jeux.attrapesLibelle')}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  compteur: { alignItems: 'center', paddingTop: espaces.s },
  compteurChiffre: {
    color: couleurs.blanc,
    fontFamily: polices.extraBold,
    fontSize: 40,
    lineHeight: 46,
  },
  compteurLibelle: {
    color: couleurs.encre3,
    fontFamily: polices.semiBold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  terrain: { flex: 1, marginTop: espaces.s, overflow: 'hidden' },
  couloirs: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  couloir: { flex: 1 },
  couloirBord: { borderRightWidth: StyleSheet.hairlineWidth, borderColor: couleurs.voileClair },
  mot: { position: 'absolute', top: 0 },
  puce: {
    minHeight: 56,
    borderRadius: rayons.xl,
    paddingHorizontal: espaces.s,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.blanc,
    borderBottomWidth: 6,
  },
  texte: { color: couleurs.bleuNuit, fontFamily: polices.extraBold, fontSize: 17 },
  gain: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  gainTexte: { fontFamily: polices.extraBold, fontSize: 22 },
})
