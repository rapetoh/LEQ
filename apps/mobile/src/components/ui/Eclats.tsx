import { useEffect, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { couleurs } from '@/theme/tokens'

// A win bursts: a fan of confetti thrown up from the verdict, falling as they fade. Once, for two
// seconds, never with reduced motion. Laid at the point it bursts from (a box of no
// size), above what it covers.

const TEINTES = [
  couleurs.or,
  couleurs.orange,
  couleurs.vertSurNuit,
  couleurs.blanc,
  couleurs.roseSurNuit,
] as const

/** A number from 0 to 1 for a piece, the same on every render. */
function hasard(i: number, sel: number): number {
  const x = Math.sin(i * 12.9898 + sel * 78.233) * 43758.5453
  return x - Math.floor(x)
}

type Piece = {
  angle: number
  distance: number
  tour: number
  couleur: string
  rond: boolean
  taille: number
}

export function Eclats({
  nombre = 40,
  portee = 250,
  delai = 200,
}: {
  nombre?: number
  /** How far the farthest piece flies, in points. */
  portee?: number
  delai?: number
}) {
  const reduites = useAnimationsReduites()
  const avance = useSharedValue(0)
  useEffect(() => {
    if (reduites) return
    avance.set(withDelay(delai, withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) })))
  }, [avance, delai, reduites])
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: nombre }, (_, i) => ({
        // Mostly upward, in a wide fan.
        angle: -Math.PI / 2 + (hasard(i, 1) - 0.5) * Math.PI * 1.15,
        distance: portee * (0.35 + hasard(i, 2) * 0.65),
        tour: (hasard(i, 3) - 0.5) * 900,
        couleur: TEINTES[i % TEINTES.length] ?? couleurs.or,
        rond: hasard(i, 4) > 0.65,
        taille: 6 + hasard(i, 5) * 5,
      })),
    [nombre, portee],
  )
  if (reduites) return null
  return (
    <View pointerEvents="none" style={styles.origine}>
      {pieces.map((piece, i) => (
        <Eclat key={i} piece={piece} avance={avance} />
      ))}
    </View>
  )
}

function Eclat({ piece, avance }: { piece: Piece; avance: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = avance.get()
    return {
      opacity: p === 0 ? 0 : p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25,
      transform: [
        { translateX: Math.cos(piece.angle) * piece.distance * p },
        { translateY: Math.sin(piece.angle) * piece.distance * p + 220 * p * p },
        { rotate: `${piece.tour * p}deg` },
      ],
    }
  })
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: piece.rond ? piece.taille : piece.taille * 0.6,
          height: piece.taille,
          borderRadius: piece.rond ? piece.taille / 2 : 1.5,
          backgroundColor: piece.couleur,
        },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  origine: { width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute' },
})
