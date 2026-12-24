// Two steps of attention: look at a scene before being questioned on it (observer), and listen to
// someone speak while catching each filler word (reperer). Neither uses the microphone.
import { REGLAGES_RANG, verdictReperer } from '@leq/domaine'
import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t, tNombre } from '@/i18n/fr'
import { normaliser, syllabes } from '@/services/mots'
import { nombreEntier } from '@/services/nombres'
import { commandeDecor } from '@/services/ville/scene'
import { prechargerLigne } from '@/services/ville/voix'
import { vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices } from '@/theme/tokens'

import {
  Feuille,
  Objectif,
  Objectifs,
  Puce,
  Surtitre,
  Texte,
  TitreFeuille,
  Vitre,
  type PropsEtape,
  useMesureHaut,
} from './commun'

// ── Observer ──────────────────────────────────────────────────────────────────────────────

export function EtapeObserver({ etape, ctx, surFin }: PropsEtape<'observer'>) {
  const mesurerHaut = useMesureHaut()
  const minuteries = useMinuteries()
  const [phase, setPhase] = useState<'consigne' | 'regarde'>('consigne')
  const duree = Math.round(etape.duree_s * REGLAGES_RANG[ctx.rang].duree)
  const [reste, setReste] = useState(duree)

  // The scene to remember, when it is not the scenario's stage.
  useEffect(() => {
    if (etape.decor) ctx.envoyer(commandeDecor(etape.decor, ctx.personnages, ctx.moi))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (phase !== 'regarde') return
    const debut = Date.now()
    const annuler = minuteries.chaque(200, () => {
      const r = Math.max(0, duree - Math.floor((Date.now() - debut) / 1000))
      setReste(r)
      if (r === 0) {
        annuler()
        vibrerLeger()
        if (etape.decor) ctx.envoyer(commandeDecor(ctx.decor, ctx.personnages, ctx.moi))
        surFin({
          mecanique: 'observer',
          gagnee: null,
          parlee: false,
          moments: [],
          lignes: [],
          conseil: null,
          resultat: {},
        })
      }
    })
    return annuler
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  if (phase === 'consigne') {
    return (
      <Feuille bas={ctx.bas}>
        <Surtitre>{t('ville.observer.regarde')}</Surtitre>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Objectifs>
          <Objectif genre="temps">{`${nombreEntier(duree)} s`}</Objectif>
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => setPhase('regarde')} relief />
      </Feuille>
    )
  }
  return (
    <View
      style={[styles.hautCentre, { top: ctx.haut }]}
      onLayout={mesurerHaut}
      pointerEvents="none"
    >
      <Vitre style={styles.vitreObserver}>
        <Text style={styles.observerTitre}>{t('ville.observer.regarde')}</Text>
        <Text style={styles.observerReste}>{`${reste} s`}</Text>
      </Vitre>
    </View>
  )
}

// ── Repérer ───────────────────────────────────────────────────────────────────────────────

/**
 * When each filler should come in the recording, from where it stands in the text: the time is
 * shared out by syllables, a comma counting as one more and a full stop as two (the voice pauses
 * there). Good to a few tenths of a second on a voice that speaks evenly, inside the window a
 * tap is given (`reglagesReperer`: 2.6 s at Facile, 1.2 s at Expert).
 */
export function occurrencesEstimees(texte: string, cibles: readonly string[], dureeS: number) {
  const jetons = texte.split(/\s+/).filter(Boolean)
  const poids = jetons.map((j) => {
    const n = normaliser(j)
    const base = n === '' ? 0 : n.split(' ').reduce((s, m) => s + Math.max(1, syllabes(m)), 0)
    return base + (/[.?!…]$/.test(j) ? 2 : /[,;:]$/.test(j) ? 1 : 0)
  })
  const total = poids.reduce((a, b) => a + b, 0) || 1
  const normes = jetons.map((j) => normaliser(j))
  const occurrences: { t: number; cible: string }[] = []
  const cumul: number[] = []
  poids.reduce((s, p, i) => ((cumul[i] = s), s + p), 0)
  for (const cible of cibles) {
    const mots = normaliser(cible).split(' ')
    for (let i = 0; i < normes.length; i += 1) {
      if (mots.every((m, k) => normes[i + k] === m)) {
        occurrences.push({ t: (dureeS * cumul[i]!) / total, cible })
      }
    }
  }
  return occurrences.sort((a, b) => a.t - b.t)
}

export function EtapeReperer({ etape, ctx, surFin }: PropsEtape<'reperer'>) {
  const mesurerHaut = useMesureHaut()
  const minuteries = useMinuteries()
  const [phase, setPhase] = useState<'consigne' | 'chargement' | 'ecoute' | 'indisponible'>(
    'consigne',
  )
  const [attrapees, setAttrapees] = useState(0)
  const taps = useRef<number[]>([])
  const debut = useRef(0)
  const fini = useRef(false)
  const occurrences = useRef<{ t: number; cible: string }[]>([])
  const echelle = useSharedValue(1)
  const anneau = useAnimatedStyle(() => ({ transform: [{ scale: echelle.get() }] }))

  useEffect(() => {
    prechargerLigne(etape.voix, etape.texte)
  }, [etape])

  useEffect(
    () => () => {
      fini.current = true
      ctx.plateau.arreter()
    },
    [ctx.plateau],
  )

  const terminer = () => {
    if (fini.current) return
    fini.current = true
    const v = verdictReperer(etape, ctx.rang, occurrences.current, taps.current)
    const total = occurrences.current.length
    surFin({
      mecanique: 'reperer',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes: [
        {
          texte: tNombre(v.attrapees, 'ville.reperer.attrapee', 'ville.reperer.attrapees', {
            total,
          }),
          ok: v.gagnee,
        },
        ...(v.fausses > 0
          ? [
              {
                texte:
                  v.fausses === 1
                    ? t('ville.reperer.uneEnTrop')
                    : t('ville.reperer.enTrop', { n: v.fausses }),
                ok: null,
              },
            ]
          : []),
      ],
      conseil: null,
      resultat: { attrapees: v.attrapees, fausses: v.fausses, total },
    })
  }

  const ecouter = () => {
    setPhase('chargement')
    fini.current = false
    taps.current = []
    setAttrapees(0)
    void ctx.plateau
      .dire(etape.voix, etape.texte, {
        surDebut: (ms) => {
          if (ms <= 0) {
            fini.current = true
            setPhase('indisponible')
            return
          }
          debut.current = Date.now()
          occurrences.current = occurrencesEstimees(etape.texte, etape.cibles, ms / 1000)
          setPhase('ecoute')
        },
      })
      .then(() => {
        if (!fini.current) minuteries.apres(1200, terminer)
      })
  }

  const toucher = () => {
    const tS = (Date.now() - debut.current) / 1000
    taps.current.push(tS)
    vibrerLeger()
    echelle.set(withSequence(withTiming(0.92, { duration: 60 }), withTiming(1, { duration: 140 })))
    // A tap near a filler not caught yet lights the counter at once.
    const v = verdictReperer(etape, ctx.rang, occurrences.current, taps.current)
    setAttrapees(v.attrapees)
  }

  if (phase === 'consigne' || phase === 'indisponible') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Text style={styles.etiquette}>{t('ville.reperer.cibles').toUpperCase()}</Text>
        <View style={styles.puces}>
          {etape.cibles.map((c) => (
            <Puce key={c} texte={`« ${c} »`} etat="attente" />
          ))}
        </View>
        {phase === 'indisponible' ? <Texte>{t('ville.reperer.indisponible')}</Texte> : null}
        <Bouton
          libelle={
            phase === 'indisponible' ? t('ville.scene.reessayer') : t('ville.reperer.ecouter')
          }
          onPress={ecouter}
          relief
        />
      </Feuille>
    )
  }

  return (
    <>
      <View
        style={[styles.hautCentre, { top: ctx.haut }]}
        onLayout={mesurerHaut}
        pointerEvents="none"
      >
        <Vitre>
          <Text style={styles.observerTitre}>{ctx.nom(etape.voix)}</Text>
          <View style={styles.puces}>
            {etape.cibles.map((c) => (
              <Puce key={c} texte={`« ${c} »`} etat="attente" />
            ))}
          </View>
        </Vitre>
      </View>
      <View style={[styles.zoneTap, { paddingBottom: ctx.bas + espaces.xl }]}>
        {phase === 'chargement' ? (
          <Animated.Text entering={FadeIn} style={styles.chargement}>
            {t('ville.reperer.chargement')}
          </Animated.Text>
        ) : (
          <Animated.View entering={FadeInDown.duration(260)} style={styles.colonne}>
            <Text style={styles.compteur}>{String(attrapees)}</Text>
            <Animated.View style={anneau}>
              <Pressable
                onPressIn={toucher}
                accessibilityRole="button"
                accessibilityLabel={t('ville.reperer.toucher')}
                style={styles.bouton}
              >
                <Text style={styles.boutonTexte}>{t('ville.reperer.toucher')}</Text>
              </Pressable>
            </Animated.View>
          </Animated.View>
        )}
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  hautCentre: { position: 'absolute', left: espaces.m, right: espaces.m, alignItems: 'center' },
  vitreObserver: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingHorizontal: espaces.m,
  },
  observerTitre: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.blanc,
    textAlign: 'center',
  },
  observerReste: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.or,
    fontVariant: ['tabular-nums'],
  },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  zoneTap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  colonne: { alignItems: 'center', gap: espaces.m },
  chargement: { fontFamily: polices.bold, fontSize: 15, color: couleurs.blanc },
  compteur: {
    fontFamily: polices.extraBold,
    fontSize: 56,
    lineHeight: 60,
    color: couleurs.or,
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowRadius: 12,
  },
  bouton: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: couleurs.orange,
    borderWidth: 6,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: espaces.l,
    shadowColor: couleurs.orange,
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 6 },
  },
  boutonTexte: {
    fontFamily: polices.extraBold,
    fontSize: 17,
    lineHeight: 22,
    color: couleurs.blanc,
    textAlign: 'center',
  },
})
