import { useMemo } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg'

import { couleurs } from '@/theme/tokens'

// The set of « En direct »: a late show at night. The sky, the moon, a skyline with its lit
// windows, a spotlight that brightens with the voice, and the host behind the desk. The host's
// mouth opens on each syllable the person says (`bouche`), and the host leans in with the voice
// (`rebond`): the person is the one who makes the character speak.

const HOTE = require('../../../assets/jeux/en-direct/hote.webp')
const HOTE_PARLE = require('../../../assets/jeux/en-direct/hote-parle.webp')
/** The host images are 900 × 1350. */
const RAPPORT_HOTE = 1.5

type Batiment = {
  x: number
  largeur: number
  hauteur: number
  fenetres: { x: number; y: number; o: number }[]
}

function ville(largeur: number, graine: number, hauteurMax: number): Batiment[] {
  let s = graine
  const alea = () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
  const batiments: Batiment[] = []
  let x = -10
  while (x < largeur + 10) {
    const l = 26 + alea() * 46
    const h = hauteurMax * (0.35 + alea() * 0.65)
    const fenetres: Batiment['fenetres'] = []
    for (let fy = 10; fy < h - 8; fy += 12) {
      for (let fx = 6; fx < l - 6; fx += 10) {
        const r = alea()
        if (r > 0.62) fenetres.push({ x: fx, y: fy, o: 0.35 + (r - 0.62) * 1.5 })
      }
    }
    batiments.push({ x, largeur: l, hauteur: h, fenetres })
    x += l + 2 + alea() * 6
  }
  return batiments
}

/** A few stars above the city, the same at every launch. */
function ciel(largeur: number, hauteur: number): { x: number; y: number; r: number; o: number }[] {
  let s = 20261024
  const alea = () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
  return Array.from({ length: Math.round(largeur / 9) }, () => ({
    x: alea() * largeur,
    y: alea() * hauteur,
    r: 0.6 + alea() * 1.1,
    o: 0.25 + alea() * 0.6,
  }))
}

export type PositionHote = 'scene' | 'haut' | 'resultat'

type Props = {
  /** 0 closed, 1 open: drawn from the syllables. */
  bouche: SharedValue<number>
  /** 0 to 1, how loud the voice is right now. */
  niveau: SharedValue<number>
  /** A small push on each syllable, decaying. */
  rebond: SharedValue<number>
  position: PositionHote
  /** Drawn to this size inside a card; the whole window otherwise. */
  taille?: { largeur: number; hauteur: number }
  /** Where the host stands in a card: its width and the height of the desk above the bottom. */
  cadrage?: { largeurHote: number; basHote: number }
}

export function Plateau({ bouche, niveau, rebond, position, taille, cadrage }: Props) {
  const fenetre = useWindowDimensions()
  const width = taille?.largeur ?? fenetre.width
  const height = taille?.hauteur ?? fenetre.height
  // In a card, the host stands in the upper part and the card's text sits below the desk.
  const largeurHote =
    cadrage?.largeurHote ??
    (taille ? Math.min(width * 0.64, (height * 0.62) / RAPPORT_HOTE) : Math.min(width * 0.94, 400))
  const basHote = cadrage?.basHote ?? (taille ? height * 0.37 : -8)
  // Below the status bar whatever the height of the set.
  // On the full screen, lower than the audience counter of the top bar.
  const yLune = taille ? Math.max(height * 0.11, 78) : height * 0.2
  const hauteurHote = largeurHote * RAPPORT_HOTE
  const horizon = height * 0.62
  const loin = useMemo(() => ville(width, 7, height * 0.2), [width, height])
  const pres = useMemo(() => ville(width, 31, height * 0.14), [width, height])
  const etoiles = useMemo(() => ciel(width, horizon * 0.8), [width, horizon])

  // In the brief, the host sits higher so the run sheet below leaves the face visible.
  // The result sheet is taller than the brief: the host rises further to keep her face in view.
  const decalage =
    position === 'haut' ? -height * 0.3 : position === 'resultat' ? -height * 0.43 : 0
  const styleHote = useAnimatedStyle(() => ({
    transform: [
      { translateY: withSpring(decalage, { damping: 18, stiffness: 120 }) },
      { scale: 1 + rebond.value * 0.018 },
    ],
  }))
  const styleBouche = useAnimatedStyle(() => ({ opacity: bouche.value }))
  const styleProjecteur = useAnimatedStyle(() => ({
    opacity: withTiming(0.35 + niveau.value * 0.65, { duration: 120 }),
    transform: [{ scale: 0.92 + niveau.value * 0.16 }],
  }))

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="ciel" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#020817" />
            <Stop offset="0.55" stopColor={couleurs.bleuNuit} />
            <Stop offset="1" stopColor="#0B2A5C" />
          </LinearGradient>
          <RadialGradient id="lune" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={couleurs.or} stopOpacity="0.45" />
            <Stop offset="1" stopColor={couleurs.or} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#ciel)" />
        {etoiles.map((e, i) => (
          <Circle key={`e${i}`} cx={e.x} cy={e.y} r={e.r} fill={couleurs.blanc} opacity={e.o} />
        ))}
        <Circle cx={width * 0.82} cy={yLune} r={64} fill="url(#lune)" />
        <Circle cx={width * 0.82} cy={yLune} r={17} fill="#FFE9C2" />
        <Circle cx={width * 0.82 - 5} cy={yLune + 4} r={3.5} fill="#F2D49A" opacity={0.7} />
        <Circle cx={width * 0.82 + 6} cy={yLune - 6} r={2.5} fill="#F2D49A" opacity={0.6} />
        <G y={horizon - height * 0.2}>
          {loin.map((b, i) => (
            <G key={`l${i}`} x={b.x} y={height * 0.2 - b.hauteur}>
              <Rect width={b.largeur} height={b.hauteur + height} fill="#0A1E45" />
              {b.fenetres.map((f, k) => (
                <Rect
                  key={k}
                  x={f.x}
                  y={f.y}
                  width={4}
                  height={5}
                  fill={couleurs.or}
                  opacity={f.o * 0.6}
                />
              ))}
            </G>
          ))}
        </G>
        <G y={horizon - height * 0.14 + 30}>
          {pres.map((b, i) => (
            <G key={`p${i}`} x={b.x} y={height * 0.14 - b.hauteur}>
              <Rect width={b.largeur} height={b.hauteur + height} fill="#061633" />
              {b.fenetres.map((f, k) => (
                <Rect
                  key={k}
                  x={f.x}
                  y={f.y}
                  width={4}
                  height={5}
                  fill="#FFD48A"
                  opacity={f.o * 0.8}
                />
              ))}
            </G>
          ))}
        </G>
      </Svg>

      <Animated.View
        style={[
          styles.projecteur,
          {
            width: largeurHote * 1.3,
            height: largeurHote * 1.3,
            left: (width - largeurHote * 1.3) / 2,
            bottom: hauteurHote * 0.35,
          },
          styleProjecteur,
        ]}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="projecteur" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={couleurs.or} stopOpacity="0.55" />
              <Stop offset="0.6" stopColor={couleurs.orange} stopOpacity="0.12" />
              <Stop offset="1" stopColor={couleurs.orange} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill="url(#projecteur)" />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          styles.hote,
          {
            width: largeurHote,
            height: hauteurHote,
            left: (width - largeurHote) / 2,
            bottom: basHote,
          },
          styleHote,
        ]}
      >
        <Animated.Image source={HOTE} style={styles.image} resizeMode="contain" />
        <Animated.Image
          source={HOTE_PARLE}
          style={[styles.image, styleBouche]}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  projecteur: { position: 'absolute' },
  hote: { position: 'absolute' },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
})
