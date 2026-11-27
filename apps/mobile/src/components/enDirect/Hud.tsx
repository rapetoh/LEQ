import { useEffect, useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  FadeInDown,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { Icone } from '@/components/ui/Icone'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import type { MessageChat } from '@/services/enDirect/chat'
import { VOLUME_VERT } from '@/services/enDirect/public'
import type { Lecture } from '@/services/mots'
import { nombreDecimal, nombreEntier } from '@/services/nombres'
import { couleurs, polices, rayons } from '@/theme/tokens'

// What sits over the set while the show is on air: the red light, the audience, the clock, the
// dead-air warning, the meter, the prompter and the chat.

export const ROUGE_DIRECT = '#FF2D55'

/** « ● EN DIRECT », its dot breathing. */
export function PiluleDirect() {
  const pouls = useSharedValue(1)
  useEffect(() => {
    pouls.value = withRepeat(
      withTiming(0.25, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    )
  }, [pouls])
  const stylePoint = useAnimatedStyle(() => ({ opacity: pouls.value }))
  return (
    <View style={styles.pilule} accessibilityRole="text">
      <Animated.View style={[styles.point, stylePoint]} />
      <Text style={styles.piluleTexte}>{t('jeux.enDirect.enDirect').toUpperCase()}</Text>
    </View>
  )
}

/** The audience: the number flashes green when it rises and red when it falls. */
export function Compteur({ spectateurs }: { spectateurs: number }) {
  const precedent = useRef(spectateurs)
  const eclat = useSharedValue(0)
  useEffect(() => {
    const ecart = spectateurs - precedent.current
    precedent.current = spectateurs
    if (Math.abs(ecart) < 3) return
    eclat.value = withSequence(
      withTiming(ecart > 0 ? 1 : -1, { duration: 90 }),
      withTiming(0, { duration: 500 }),
    )
  }, [spectateurs, eclat])
  const style = useAnimatedStyle(() => ({
    backgroundColor:
      eclat.value > 0
        ? `rgba(34, 176, 102, ${eclat.value * 0.55})`
        : `rgba(255, 45, 85, ${-eclat.value * 0.55})`,
  }))
  return (
    <Animated.View
      style={[styles.compteur, style]}
      accessibilityLabel={t('jeux.enDirect.spectateurs', { n: nombreEntier(spectateurs) })}
    >
      <Icone sf="eye.fill" material="visibility" taille={15} couleur={couleurs.blanc} />
      <Text style={styles.compteurTexte}>{nombreEntier(spectateurs)}</Text>
    </Animated.View>
  )
}

/** The time on air, as a thin gold bar under the head of the screen. */
export function Chrono({ t: ecoule, duree }: { t: number; duree: number }) {
  const part = Math.min(1, ecoule / duree)
  const reste = Math.max(0, Math.ceil(duree - ecoule))
  return (
    <View style={styles.chrono}>
      <View style={styles.chronoPiste}>
        <View style={[styles.chronoBarre, { width: `${part * 100}%` }]} />
      </View>
      <Text style={styles.chronoTexte}>{`0:${String(reste).padStart(2, '0')}`}</Text>
    </View>
  )
}

/** Dead air coming: from one second of silence, a ring that fills up to the limit. */
export function AlerteBlanc({ silenceS, limiteS }: { silenceS: number; limiteS: number }) {
  if (silenceS < 1) return null
  const depasse = silenceS > limiteS
  return (
    <Animated.View
      entering={FadeInDown.duration(160)}
      exiting={FadeOut.duration(160)}
      style={[styles.blanc, depasse && styles.blancRouge]}
    >
      <Icone sf="waveform.slash" material="graphic-eq" taille={16} couleur={couleurs.blanc} />
      <Text
        style={styles.blancTexte}
      >{`${t('jeux.enDirect.blanc')} · ${nombreDecimal(silenceS)} s`}</Text>
    </Animated.View>
  )
}

/** The red edges of the screen while the air is dead. */
export function VoileBlanc({ actif }: { actif: boolean }) {
  const opacite = useSharedValue(0)
  useEffect(() => {
    opacite.value = actif
      ? withRepeat(
          withSequence(withTiming(0.85, { duration: 380 }), withTiming(0.35, { duration: 380 })),
          -1,
        )
      : withTiming(0, { duration: 250 })
  }, [actif, opacite])
  const style = useAnimatedStyle(() => ({ opacity: opacite.value }))
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.voile, style]} />
  )
}

/** Where a loudness sits on the meter's scale, from -60 to -4 dBFS. */
function position(db: number): number {
  return Math.max(0, Math.min(1, (db + 60) / 56))
}

/**
 * The meter: the voice's loudness on a scale, the green band where it should sit. `bande` moves
 * the green zone when a game's difficulty does (« Tenir la foule »).
 */
export function Vumetre({
  volumeDb,
  bande = VOLUME_VERT,
}: {
  volumeDb: number | null
  bande?: { min: number; max: number }
}) {
  const debutVert = position(bande.min)
  const finVert = position(bande.max)
  const aiguille = useSharedValue(0)
  useEffect(() => {
    aiguille.value = withTiming(volumeDb === null ? 0 : position(volumeDb), { duration: 140 })
  }, [volumeDb, aiguille])
  const style = useAnimatedStyle(() => ({ left: `${aiguille.value * 100}%` }))
  const dansLeVert = volumeDb !== null && volumeDb >= bande.min && volumeDb <= bande.max
  return (
    <View style={styles.vumetre}>
      <Text style={styles.vumetreTitre}>{t('jeux.enDirect.vumetre').toUpperCase()}</Text>
      <View style={styles.vumetrePiste}>
        <View
          style={[
            styles.vumetreVert,
            { left: `${debutVert * 100}%`, width: `${(finVert - debutVert) * 100}%` },
          ]}
        />
        <Animated.View
          style={[
            styles.aiguille,
            { backgroundColor: dansLeVert ? couleurs.vertJeu : ROUGE_DIRECT },
            style,
          ]}
        />
      </View>
    </View>
  )
}

/**
 * The text cut into lines the way a teleprompter shows them: at each comma or full stop, and
 * never more than seven words. Each line keeps the index of its first word in the text.
 */
export function lignesPrompteur(texte: string): { debut: number; mots: string[] }[] {
  const mots = texte.split(/\s+/).filter(Boolean)
  const lignes: { debut: number; mots: string[] }[] = []
  let courante: string[] = []
  let debut = 0
  mots.forEach((mot, i) => {
    courante.push(mot)
    if (/[,.;:?!]$/.test(mot) || courante.length >= 7 || i === mots.length - 1) {
      lignes.push({ debut, mots: courante })
      debut = i + 1
      courante = []
    }
  })
  return lignes
}

/** The prompter: the line being read, large, its words lighting up; the next one below, dim. */
export function Prompteur({ texte, lecture }: { texte: string; lecture: Lecture | null }) {
  const lignes = lignesPrompteur(texte)
  const position = lecture?.position ?? 0
  const indexLigne = Math.max(
    0,
    lignes.findIndex((l) => position < l.debut + l.mots.length),
  )
  const ligne = lignes[indexLigne]
  const suivante = lignes[indexLigne + 1]
  return (
    <View style={styles.prompteur}>
      <Text style={styles.prompteurTitre}>{t('jeux.enDirect.aLire').toUpperCase()}</Text>
      {ligne ? (
        <Animated.Text
          key={indexLigne}
          entering={FadeInDown.duration(200)}
          style={styles.prompteurTexte}
        >
          {ligne.mots.map((mot, k) => {
            const i = ligne.debut + k
            const lu = lecture?.lus[i] ?? false
            const passe = i < position
            const courant = i === position
            return (
              <Text
                key={i}
                style={[
                  lu ? styles.motLu : passe ? styles.motSaute : styles.motAVenir,
                  courant && styles.motCourant,
                ]}
              >
                {mot}
                {k < ligne.mots.length - 1 ? ' ' : ''}
              </Text>
            )
          })}
        </Animated.Text>
      ) : null}
      {suivante ? <Text style={styles.prompteurSuite}>{suivante.mots.join(' ')}</Text> : null}
    </View>
  )
}

const PALETTE_NOMS = [
  couleurs.or,
  couleurs.orangeSurNuit,
  couleurs.vertSurNuit,
  '#9BB8FF',
  '#F7A8D0',
  '#B9A2FF',
]

function couleurNom(nom: string): string {
  let h = 0
  for (let i = 0; i < nom.length; i += 1) h = (h * 31 + nom.charCodeAt(i)) % 997
  return PALETTE_NOMS[h % PALETTE_NOMS.length]!
}

/** The live chat: the last messages, the newest at the bottom, the older ones fading. */
export function ChatDirect({ messages }: { messages: readonly MessageChat[] }) {
  const visibles = messages.slice(-5)
  return (
    <View style={styles.chat} pointerEvents="none">
      {visibles.map((m, i) => (
        // The entrance animates the outer view; the fading of older lines sits on the inner one,
        // so the two never fight over the same opacity.
        <Animated.View
          key={m.id}
          entering={FadeInDown.duration(220)}
          layout={LinearTransition.duration(180)}
        >
          <View style={[styles.message, { opacity: 0.45 + (0.55 * (i + 1)) / visibles.length }]}>
            <Text style={styles.messageTexte} numberOfLines={2}>
              <Text style={[styles.messageNom, { color: couleurNom(m.nom) }]}>{`${m.nom}  `}</Text>
              <Text style={m.ton === 'mal' ? styles.messageMal : undefined}>{m.texte}</Text>
            </Text>
          </View>
        </Animated.View>
      ))}
    </View>
  )
}

/** One heart rising from the bottom right, drifting, then gone. */
function Coeur({
  depart,
  derive,
  couleur,
  surFin,
}: {
  depart: number
  derive: number
  couleur: string
  surFin: () => void
}) {
  const avance = useSharedValue(0)
  const minuteries = useMinuteries()
  useEffect(() => {
    avance.set(withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }))
    // The parent drops the heart once it has risen.
    return minuteries.apres(1750, surFin)
  }, [avance, surFin, minuteries])
  const style = useAnimatedStyle(() => ({
    opacity: avance.value < 0.15 ? avance.value / 0.15 : 1 - (avance.value - 0.15) / 0.85,
    transform: [
      { translateY: -avance.value * 260 },
      { translateX: Math.sin(avance.value * Math.PI * 2) * derive },
      { scale: 0.6 + Math.min(avance.value * 4, 1) * 0.6 },
    ],
  }))
  return (
    <Animated.View style={[styles.coeur, { right: depart }, style]}>
      <Icone sf="heart.fill" material="favorite" taille={26} couleur={couleur} />
    </Animated.View>
  )
}

export interface CoeurVolant {
  id: number
  depart: number
  derive: number
  couleur: string
}

const COULEURS_COEURS = ['#FF2D55', '#FF6B8A', couleurs.or, couleurs.orangeSurNuit]

export function nouveauxCoeurs(depuis: number, n: number): CoeurVolant[] {
  return Array.from({ length: n }, (_v, i) => ({
    id: depuis + i,
    depart: 18 + Math.random() * 40,
    derive: 8 + Math.random() * 18,
    couleur: COULEURS_COEURS[Math.floor(Math.random() * COULEURS_COEURS.length)]!,
  }))
}

export function Coeurs({
  coeurs,
  retirer,
}: {
  coeurs: readonly CoeurVolant[]
  retirer: (id: number) => void
}) {
  return (
    <View style={styles.coeurs} pointerEvents="none">
      {coeurs.map((c) => (
        <Coeur
          key={c.id}
          depart={c.depart}
          derive={c.derive}
          couleur={c.couleur}
          surFin={() => retirer(c.id)}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  pilule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ROUGE_DIRECT,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
  },
  point: { width: 7, height: 7, borderRadius: 4, backgroundColor: couleurs.blanc },
  piluleTexte: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 1,
    color: couleurs.blanc,
  },
  compteur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    borderWidth: 1,
    borderColor: couleurs.voileFort,
  },
  compteurTexte: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  chrono: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chronoPiste: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: couleurs.voile,
    overflow: 'hidden',
  },
  chronoBarre: { height: '100%', backgroundColor: couleurs.or, borderRadius: 2 },
  chronoTexte: {
    fontFamily: polices.bold,
    fontSize: 13,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  blanc: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(255, 163, 110, 0.9)',
  },
  blancRouge: { backgroundColor: ROUGE_DIRECT },
  blancTexte: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  voile: { borderWidth: 10, borderColor: 'rgba(255, 45, 85, 0.75)', borderRadius: 48 },
  vumetre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(2, 8, 23, 0.6)',
    borderRadius: rayons.pilule,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  vumetreTitre: {
    fontFamily: polices.extraBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: couleurs.encre3,
  },
  vumetrePiste: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'visible',
  },
  vumetreVert: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 6,
    backgroundColor: 'rgba(34, 176, 102, 0.55)',
  },
  aiguille: {
    position: 'absolute',
    top: -5,
    width: 6,
    height: 22,
    marginLeft: -3,
    borderRadius: 3,
  },
  prompteur: {
    backgroundColor: 'rgba(2, 8, 23, 0.72)',
    borderRadius: rayons.xl,
    borderWidth: 1,
    borderColor: couleurs.voile,
    padding: 14,
    gap: 6,
  },
  prompteurTitre: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  prompteurTexte: { fontFamily: polices.extraBold, fontSize: 24, lineHeight: 32 },
  prompteurSuite: {
    fontFamily: polices.bold,
    fontSize: 17,
    lineHeight: 24,
    color: 'rgba(255, 255, 255, 0.4)',
  },
  motLu: { color: couleurs.or },
  motSaute: { color: 'rgba(255, 45, 85, 0.85)', textDecorationLine: 'line-through' },
  motAVenir: { color: 'rgba(255, 255, 255, 0.75)' },
  motCourant: {
    color: couleurs.blanc,
    textDecorationLine: 'underline',
    textDecorationColor: couleurs.or,
  },
  chat: { gap: 6 },
  message: {
    alignSelf: 'flex-start',
    maxWidth: '82%',
    backgroundColor: 'rgba(2, 8, 23, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  messageTexte: {
    fontFamily: polices.semiBold,
    fontSize: 14,
    lineHeight: 19,
    color: couleurs.blanc,
  },
  messageNom: { fontFamily: polices.extraBold },
  messageMal: { color: '#FFC2B0' },
  coeurs: { position: 'absolute', right: 0, bottom: 120, width: 90, height: 300 },
  coeur: { position: 'absolute', bottom: 0 },
})
