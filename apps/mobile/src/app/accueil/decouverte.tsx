import { BlurView } from 'expo-blur'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bouton } from '@/components/ui/Bouton'
import { Halo } from '@/components/ui/Halo'
import { Fondu, PhotoVivante, type ArretFondu } from '@/components/ui/Photo'
import { Titre } from '@/components/ui/Titre'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { t, type CleTexte } from '@/i18n/fr'
import { useDrapeaux } from '@/services/configuration'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// A1b · Comment ça marche. Three screens between the welcome and the microphone, asked for after
// the meeting of 12 September: people arrive on an application that records their voice and
// nothing has told them what it will do with it or what the week looks like.
//
// One idea per screen, in the order someone meets them: the city (or, without it, the challenge
// of the day), the feedback, the Arena. Each shows the thing itself: a hearing in the city's
// tribunal, the tiles of a real feedback, the speaker at the lectern. The screens slide under the
// finger, the picture a little slower than the words. Skippable, because the person who already
// knows should not be made to read it. The flags are known here: the startup gate opens the
// anonymous session before any screen, and the flags are fetched with the configuration while A1
// is shown. Not there yet, or failed, they count as off, as on every other screen, so this screen
// and the tabs the person then finds always agree.

type Visuel = { photo: ImageSourcePropType } | 'retour'
type Ecran = { cle: string; titre: CleTexte; corps: CleTexte; visuel: Visuel }

const SALLE = require('../../../assets/accueil/arene.jpg')

const PREMIER: Ecran = {
  cle: 'defi',
  titre: 'decouverte.defi',
  corps: 'decouverte.defiCorps',
  visuel: { photo: SALLE },
}
const PREMIER_VILLE: Ecran = {
  cle: 'ville',
  titre: 'decouverte.ville',
  corps: 'decouverte.villeCorps',
  visuel: { photo: require('../../../assets/accueil/ville.jpg') },
}
const RETOUR: Ecran = {
  cle: 'retour',
  titre: 'decouverte.retour',
  corps: 'decouverte.retourCorps',
  visuel: 'retour',
}

/**
 * The Arena's screen promises only what is on: the week's subject with « arene », the duel and
 * the debate with theirs. With none of the three the tab is not there, and neither is the screen.
 */
function ecranArene(d: { arene?: boolean; duels?: boolean; face_a_face?: boolean }): Ecran | null {
  const corps: CleTexte | null = d.arene
    ? 'decouverte.areneCorps'
    : d.duels && d.face_a_face
      ? 'decouverte.areneCorpsDuelDebat'
      : d.duels
        ? 'decouverte.areneCorpsDuel'
        : d.face_a_face
          ? 'decouverte.areneCorpsDebat'
          : null
  return corps ? { cle: 'arene', titre: 'decouverte.arene', corps, visuel: { photo: SALLE } } : null
}

/** Shade under the status bar and the pill, the picture clear, night under the words. */
const FONDU: readonly ArretFondu[] = [
  [0, 0.5],
  [0.18, 0],
  [0.55, 0.05],
  [0.8, 0.75],
  [0.94, 1],
  [1, 1],
]

export default function Decouverte() {
  const theme = useTheme()
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const drapeaux = useDrapeaux()
  const arene = ecranArene(drapeaux.data ?? {})
  const ecrans = [
    drapeaux.data?.ville === true ? PREMIER_VILLE : PREMIER,
    RETOUR,
    ...(arene ? [arene] : []),
  ]
  const [index, setIndex] = useState(0)
  const dernier = index === ecrans.length - 1
  const defilement = useRef<Animated.ScrollView>(null)
  const x = useSharedValue(0)
  const surDefilement = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x)
  })

  const surArret = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
  }
  const suite = () => {
    if (dernier) {
      router.replace('/accueil/micro')
      return
    }
    defilement.current?.scrollTo({ x: (index + 1) * width, animated: true })
    setIndex(index + 1)
  }

  return (
    <View style={[styles.ecran, { backgroundColor: theme.hero }]}>
      <Animated.ScrollView
        ref={defilement}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={surDefilement}
        scrollEventThrottle={16}
        onMomentumScrollEnd={surArret}
        style={styles.pages}
      >
        {ecrans.map((ecran, i) => (
          <Page key={ecran.cle} ecran={ecran} rang={i} x={x} largeur={width} actif={i === index} />
        ))}
      </Animated.ScrollView>

      {dernier ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/accueil/micro')}
          hitSlop={12}
          style={[styles.passer, { top: insets.top + espaces.s }]}
        >
          <BlurView intensity={40} tint="dark" style={styles.passerVerre}>
            <Text style={styles.passerTexte}>{t('decouverte.passer')}</Text>
          </BlurView>
        </Pressable>
      )}

      <View style={[styles.actions, { paddingBottom: insets.bottom + espaces.l }]}>
        <View
          style={styles.points}
          accessibilityRole="progressbar"
          accessibilityLabel={t('decouverte.etape', {
            numero: String(index + 1),
            total: String(ecrans.length),
          })}
        >
          {ecrans.map((ecran, i) => (
            <Point key={ecran.cle} rang={i} x={x} largeur={width} />
          ))}
        </View>
        <Bouton
          libelle={dernier ? t('decouverte.commencer') : t('commun.continuer')}
          relief={dernier}
          onPress={suite}
        />
      </View>
    </View>
  )
}

function Page({
  ecran,
  rang,
  x,
  largeur,
  actif,
}: {
  ecran: Ecran
  rang: number
  x: SharedValue<number>
  largeur: number
  actif: boolean
}) {
  const theme = useTheme()
  const autour = [(rang - 1) * largeur, rang * largeur, (rang + 1) * largeur]
  // The picture travels at two thirds of the page, the words fade as they leave.
  const visuel = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          x.get(),
          autour,
          [-largeur / 3, 0, largeur / 3],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }))
  const mots = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), autour, [0, 1, 0], Extrapolation.CLAMP),
    transform: [{ translateX: interpolate(x.get(), autour, [40, 0, -40], Extrapolation.CLAMP) }],
  }))
  return (
    <View style={[styles.page, { width: largeur }]}>
      <View style={styles.visuel}>
        <Animated.View style={[StyleSheet.absoluteFill, visuel]}>
          {ecran.visuel === 'retour' ? (
            <ApercuRetour actif={actif} />
          ) : (
            <>
              <PhotoVivante source={ecran.visuel.photo} amplitude={0.05} />
              <Fondu couleur={couleurs.bleuNuit} arrets={FONDU} />
            </>
          )}
        </Animated.View>
      </View>
      <Animated.View style={[styles.mots, mots]}>
        <Titre niveau="ecran" surFondSombre>
          {t(ecran.titre)}
        </Titre>
        <Text style={[typographie.corps, { color: theme.heroTexteSecondaire }]}>
          {t(ecran.corps)}
        </Text>
      </Animated.View>
    </View>
  )
}

function Point({ rang, x, largeur }: { rang: number; x: SharedValue<number>; largeur: number }) {
  const theme = useTheme()
  const autour = [(rang - 1) * largeur, rang * largeur, (rang + 1) * largeur]
  const style = useAnimatedStyle(() => {
    const p = interpolate(x.get(), autour, [0, 1, 0], Extrapolation.CLAMP)
    return {
      width: 8 + p * 16,
      backgroundColor: interpolateColor(p, [0, 1], [theme.heroBordure, theme.voix]),
    }
  })
  return <Animated.View style={[styles.point, style]} />
}

// The feedback as the person will get it after each take: the voice drawn in gold, then the three
// measures in the tiles of the feedback screen. The numbers are those of an ordinary first take.
const MESURES_EXEMPLE = { debit: 138, bequilles: 2, silences: 5, tenus: 3 }
const BARRES = 34
/** The bars of a held silence, in the middle of the take: they stay down. */
const SILENCE = [15, 16, 17, 18]

function ApercuRetour({ actif }: { actif: boolean }) {
  const theme = useTheme()
  return (
    <View style={styles.retour}>
      <Halo couleur={couleurs.or} style={styles.halo} />
      <View
        style={[
          styles.retourCarte,
          { backgroundColor: theme.heroCarte, borderColor: theme.heroBordure },
        ]}
      >
        <View style={styles.onde}>
          {Array.from({ length: BARRES }, (_, i) => (
            <BarreVoix key={i} rang={i} actif={actif} />
          ))}
        </View>
        <View style={styles.tuiles}>
          <Tuile valeur={String(MESURES_EXEMPLE.debit)} libelle={t('retour.motsParMin')} />
          <Tuile valeur={String(MESURES_EXEMPLE.bequilles)} libelle={t('retour.bequilles')} />
          <Tuile
            valeur={String(MESURES_EXEMPLE.silences)}
            libelle={t('retour.silencesDetail', { tenus: MESURES_EXEMPLE.tenus })}
          />
        </View>
      </View>
    </View>
  )
}

/** A bar of the voice: its own rest height and its own beat, so the row reads as speech. */
function BarreVoix({ rang, actif }: { rang: number; actif: boolean }) {
  const reduites = useAnimationsReduites()
  const silence = SILENCE.includes(rang)
  const repos = silence ? 0.06 : 0.14 + 0.5 * Math.abs(Math.sin(rang * 1.7) * Math.cos(rang * 0.45))
  const niveau = useSharedValue(repos)
  useEffect(() => {
    if (reduites || !actif || silence) {
      cancelAnimation(niveau)
      return
    }
    const duree = 380 + ((rang * 97) % 260)
    niveau.set(
      withDelay(
        (rang * 53) % 300,
        withRepeat(
          withTiming(Math.min(1, repos + 0.4), {
            duration: duree,
            easing: Easing.inOut(Easing.quad),
          }),
          -1,
          true,
        ),
      ),
    )
    return () => cancelAnimation(niveau)
  }, [reduites, actif, silence, niveau, rang, repos])
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: niveau.get() }] }))
  return <Animated.View style={[styles.barre, style]} />
}

function Tuile({ valeur, libelle }: { valeur: string; libelle: string }) {
  return (
    <View style={styles.tuile}>
      <Text style={styles.tuileValeur}>{valeur}</Text>
      <Text style={styles.tuileLibelle} numberOfLines={2}>
        {libelle}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  pages: { flex: 1 },
  page: { alignSelf: 'stretch' },
  visuel: { flex: 1, overflow: 'hidden' },
  // The same room for the words on every screen, so the title does not jump from one to the next.
  mots: {
    minHeight: 184,
    paddingHorizontal: espaces.xl,
    gap: espaces.s,
    marginTop: -espaces.xxl,
  },
  passer: { position: 'absolute', right: espaces.l },
  passerVerre: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: rayons.pilule,
    overflow: 'hidden',
  },
  passerTexte: { fontFamily: polices.bold, fontSize: 14, lineHeight: 18, color: couleurs.blanc },
  actions: { paddingHorizontal: espaces.xl, gap: espaces.l },
  points: { flexDirection: 'row', justifyContent: 'center', gap: espaces.xs },
  point: { height: 8, borderRadius: rayons.pilule },
  retour: { flex: 1, justifyContent: 'center', paddingHorizontal: espaces.xl, paddingTop: 40 },
  halo: { position: 'absolute', top: '-10%', left: '-30%', right: '-30%', bottom: '-10%' },
  retourCarte: {
    padding: espaces.l,
    gap: espaces.l,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
  },
  onde: { height: 104, flexDirection: 'row', alignItems: 'center', gap: 3 },
  barre: { flex: 1, height: '100%', borderRadius: 3, backgroundColor: couleurs.or },
  tuiles: { flexDirection: 'row', gap: 8 },
  tuile: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 13,
    paddingHorizontal: 6,
    borderRadius: rayons.xl,
    backgroundColor: couleurs.blanc,
  },
  tuileValeur: {
    fontFamily: polices.extraBold,
    fontSize: 22,
    lineHeight: 26,
    color: couleurs.bleu,
    fontVariant: ['tabular-nums'],
  },
  tuileLibelle: {
    fontFamily: polices.bold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.6,
    textAlign: 'center',
    textTransform: 'uppercase',
    color: couleurs.encre2,
  },
})
