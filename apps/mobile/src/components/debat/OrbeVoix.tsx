import { useEffect } from 'react'
import { StyleSheet, View, type ImageSourcePropType } from 'react-native'
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg'

import { couleurs } from '@/theme/tokens'

// The face-à-face is a voice (ADR-015), so the screen is a voice too: one living shape in the
// middle, that moves with whoever is speaking. Rétor is cool, blue going white at the heart; the
// person is the app's gold. While he thinks the shape turns slowly on itself; paused or waiting
// for the line, it dims and barely breathes. Nothing here is a chat.
//
// Rétor's face sits at its heart (2026-12-24): a person who debates looks at the one they argue
// with, and a shape alone did not say who that was. The shape is the ring of voice around him,
// blue when he speaks, gold when he listens to the person.
//
// It is drawn on the UI thread: the loudness arrives as a shared value, ten to thirty times a
// second, and the shape follows it with a fast attack and a slower release, the way a level meter
// is read by the eye.

export type ModeOrbe = 'toi' | 'retor' | 'reflexion' | 'repos'

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const AnimatedG = Animated.createAnimatedComponent(G)

/** Points around the outline: smooth enough at any size, cheap enough at sixty frames. */
const POINTS = 40

/** A closed blob: a circle whose radius ripples with three slow waves and the voice's level. */
function contour(c: number, rayon: number, ondulation: number, t: number, graine: number): string {
  'worklet'
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i < POINTS; i += 1) {
    const angle = (i / POINTS) * Math.PI * 2
    const vague =
      Math.sin(3 * angle + t * 1.1 + graine) * 0.5 +
      Math.sin(5 * angle - t * 1.6 + graine * 2.1) * 0.3 +
      Math.sin(2 * angle + t * 0.7 - graine) * 0.2
    const r = rayon * (1 + ondulation * vague)
    xs.push(c + r * Math.cos(angle))
    ys.push(c + r * Math.sin(angle))
  }
  // Catmull-Rom through every point, written as cubic Béziers, closed on itself.
  let d = `M${xs[0]!.toFixed(1)} ${ys[0]!.toFixed(1)}`
  for (let i = 0; i < POINTS; i += 1) {
    const a = (i - 1 + POINTS) % POINTS
    const b = i
    const e = (i + 1) % POINTS
    const f = (i + 2) % POINTS
    const x1 = xs[b]! + (xs[e]! - xs[a]!) / 6
    const y1 = ys[b]! + (ys[e]! - ys[a]!) / 6
    const x2 = xs[e]! - (xs[f]! - xs[b]!) / 6
    const y2 = ys[e]! - (ys[f]! - ys[b]!) / 6
    d += ` C${x1.toFixed(1)} ${y1.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)} ${xs[e]!.toFixed(1)} ${ys[e]!.toFixed(1)}`
  }
  return `${d} Z`
}

type Horloges = {
  temps: SharedValue<number>
  amplitude: SharedValue<number>
  pense: SharedValue<number>
  repos: SharedValue<number>
}

/** One layer of the shape: its outline, recomputed on every frame on the UI thread. */
function useForme(
  { temps, amplitude, pense, repos }: Horloges,
  c: number,
  rayon: number,
  graine: number,
  echelle: number,
  extra: number,
) {
  return useAnimatedProps(() => {
    const a = amplitude.value
    const respiration = Math.sin(temps.value * 1.8) * 0.02
    const base = 0.93 + respiration + a * 0.14 + pense.value * 0.03 - repos.value * 0.06
    const ondulation = 0.025 + extra + a * 0.16 + pense.value * 0.05 - repos.value * 0.015
    return { d: contour(c, rayon * echelle * base, ondulation, temps.value, graine) }
  })
}

type Props = {
  mode: ModeOrbe
  /** The voice being heard, from 0 (silence) to 1 (a strong voice). */
  niveau: SharedValue<number>
  /** The hands-free silence running out, from 0 to 1; 0 when none is running. */
  compte: SharedValue<number>
  /** The diameter of the shape at rest. The drawing leaves room around it for the halo. */
  taille: number
  /** The face at the heart of the shape, round, inside the ring of voice. */
  portrait?: ImageSourcePropType
}

/** The face's diameter against the shape's: the voice keeps a ring around it, wider as it rises. */
const PART_PORTRAIT = 0.8

export function OrbeVoix({ mode, niveau, compte, taille, portrait }: Props) {
  const cote = Math.round(taille * 1.5)
  const c = cote / 2
  const rayon = taille / 2
  const anneau = rayon * 1.22
  const circonference = 2 * Math.PI * anneau

  const temps = useSharedValue(0)
  const amplitude = useSharedValue(0)
  /** 1 when Rétor's colours are showing, 0 for the person's. */
  const teinte = useSharedValue(mode === 'retor' || mode === 'reflexion' ? 1 : 0)
  /** 1 at rest (paused, connecting), 0 when the exchange is live. */
  const repos = useSharedValue(mode === 'repos' ? 1 : 0)
  /** 1 while Rétor thinks: the shape turns instead of answering a voice. */
  const pense = useSharedValue(mode === 'reflexion' ? 1 : 0)

  useEffect(() => {
    // At rest the shape keeps whoever had it: a pause on the person's turn stays gold, dimmed.
    if (mode !== 'repos') teinte.value = withTiming(mode === 'toi' ? 0 : 1, { duration: 450 })
    repos.value = withTiming(mode === 'repos' ? 1 : 0, { duration: 450 })
    pense.value = withTiming(mode === 'reflexion' ? 1 : 0, { duration: 450 })
  }, [mode, teinte, repos, pense])

  useFrameCallback((frame) => {
    const dt = Math.min(0.05, (frame.timeSincePreviousFrame ?? 16) / 1000)
    // Thinking turns faster; resting almost stops.
    temps.value += dt * (1 + pense.value * 1.4 - repos.value * 0.7)
    const cible = niveau.value * (1 - repos.value)
    const vitesse = cible > amplitude.value ? 0.35 : 0.1
    amplitude.value += (cible - amplitude.value) * vitesse
  })

  // Two layers drift against each other, which is what makes the shape read as alive.
  const exterieur = useForme({ temps, amplitude, pense, repos }, c, rayon, 0.4, 1, 0.01)
  const interieur = useForme({ temps, amplitude, pense, repos }, c, rayon, 2.3, 0.78, 0)

  const halo = useAnimatedProps(() => ({
    r: rayon * (1.05 + amplitude.value * 0.32),
    opacity: 0.55 + amplitude.value * 0.45 - repos.value * 0.45,
  }))
  const calqueRetor = useAnimatedProps(() => ({ opacity: teinte.value }))
  const calqueToi = useAnimatedProps(() => ({ opacity: 1 - teinte.value }))
  // At rest the colour stays clean: the light at the heart goes out and the whole shape steps
  // back a little. Dimming it harder lets the night show through and turns the gold to mud.
  const ensemble = useAnimatedProps(() => ({ opacity: 1 - repos.value * 0.1 }))
  const coeur = useAnimatedProps(() => ({ opacity: 1 - repos.value * 0.75 }))
  // He leans into his own voice a little and steps back with the shape when the debate rests.
  const visage = useAnimatedStyle(() => ({
    opacity: 1 - repos.value * 0.3,
    transform: [{ scale: 1 + amplitude.value * teinte.value * 0.04 - repos.value * 0.03 }],
  }))
  const decompte = useAnimatedProps(() => ({
    strokeDashoffset: circonference * (1 - compte.value),
    opacity: compte.value > 0 ? 1 : 0,
  }))

  return (
    <View
      style={[styles.cadre, { width: cote, height: cote }]}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={cote} height={cote}>
        <Defs>
          <RadialGradient id="haloRetor" cx="50%" cy="50%" r="50%">
            <Stop offset="0.45" stopColor={couleurs.voixRetor} stopOpacity={0.4} />
            <Stop offset="1" stopColor={couleurs.voixRetor} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="haloToi" cx="50%" cy="50%" r="50%">
            <Stop offset="0.45" stopColor={couleurs.or} stopOpacity={0.36} />
            <Stop offset="1" stopColor={couleurs.or} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="corpsRetor" cx="42%" cy="38%" r="70%">
            <Stop offset="0" stopColor={couleurs.voixRetorBlanc} />
            <Stop offset="0.45" stopColor={couleurs.voixRetorClair} />
            <Stop offset="1" stopColor={couleurs.bleu} />
          </RadialGradient>
          <RadialGradient id="coeurRetor" cx="45%" cy="40%" r="60%">
            <Stop offset="0" stopColor={couleurs.blanc} stopOpacity={0.95} />
            <Stop offset="1" stopColor={couleurs.voixRetorPale} stopOpacity={0.1} />
          </RadialGradient>
          <RadialGradient id="corpsToi" cx="42%" cy="38%" r="70%">
            <Stop offset="0" stopColor={couleurs.voixToiPale} />
            <Stop offset="0.5" stopColor={couleurs.or} />
            <Stop offset="1" stopColor={couleurs.orangeSombre} />
          </RadialGradient>
          <RadialGradient id="coeurToi" cx="45%" cy="40%" r="60%">
            <Stop offset="0" stopColor={couleurs.blanc} stopOpacity={0.9} />
            <Stop offset="1" stopColor={couleurs.voixToiVoile} stopOpacity={0.1} />
          </RadialGradient>
        </Defs>
        <AnimatedG animatedProps={ensemble}>
          <AnimatedG animatedProps={calqueRetor}>
            <AnimatedCircle cx={c} cy={c} fill="url(#haloRetor)" animatedProps={halo} />
            <AnimatedPath fill="url(#corpsRetor)" opacity={0.92} animatedProps={exterieur} />
            <AnimatedG animatedProps={coeur}>
              <AnimatedPath fill="url(#coeurRetor)" animatedProps={interieur} />
            </AnimatedG>
          </AnimatedG>
          <AnimatedG animatedProps={calqueToi}>
            <AnimatedCircle cx={c} cy={c} fill="url(#haloToi)" animatedProps={halo} />
            <AnimatedPath fill="url(#corpsToi)" opacity={0.92} animatedProps={exterieur} />
            <AnimatedG animatedProps={coeur}>
              <AnimatedPath fill="url(#coeurToi)" animatedProps={interieur} />
            </AnimatedG>
          </AnimatedG>
        </AnimatedG>
        {/* The hands-free silence, filling the ring as the floor is about to pass. */}
        <AnimatedCircle
          cx={c}
          cy={c}
          r={anneau}
          stroke={couleurs.or}
          strokeWidth={3}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circonference} ${circonference}`}
          transform={`rotate(-90 ${c} ${c})`}
          animatedProps={decompte}
        />
      </Svg>
      {portrait ? (
        <Animated.Image
          source={portrait}
          accessibilityIgnoresInvertColors
          style={[
            styles.portrait,
            {
              width: taille * PART_PORTRAIT,
              height: taille * PART_PORTRAIT,
              borderRadius: (taille * PART_PORTRAIT) / 2,
            },
            visage,
          ]}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  cadre: { alignItems: 'center', justifyContent: 'center' },
  portrait: { position: 'absolute', overflow: 'hidden' },
})
