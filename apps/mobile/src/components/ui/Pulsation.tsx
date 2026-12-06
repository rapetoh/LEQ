import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'

// Rings that leave a point in turn and fade, the way a voice carries: around Bulle when it
// listens, around the stop button while a take records. Centred in its parent, which it fills;
// with reduced motion the rings stand still.

export function Pulsation({
  diametre,
  couleur,
  actif = true,
  portee = 1.8,
}: {
  /** The diameter of a ring as it leaves: the size of what it surrounds. */
  diametre: number
  couleur: string
  actif?: boolean
  /** How far a ring grows before it is gone, as a multiple of `diametre`. */
  portee?: number
}) {
  return (
    <View style={styles.cadre} pointerEvents="none">
      {[0, 1, 2].map((rang) => (
        <Anneau
          key={rang}
          rang={rang}
          diametre={diametre}
          couleur={couleur}
          actif={actif}
          portee={portee}
        />
      ))}
    </View>
  )
}

function Anneau({
  rang,
  diametre,
  couleur,
  actif,
  portee,
}: {
  rang: number
  diametre: number
  couleur: string
  actif: boolean
  portee: number
}) {
  const reduites = useAnimationsReduites()
  const p = useSharedValue(0)
  useEffect(() => {
    if (reduites || !actif) {
      cancelAnimation(p)
      p.set(reduites && actif ? 0.25 + rang * 0.25 : 1)
      return
    }
    p.set(0)
    p.set(
      withDelay(
        rang * 900,
        withRepeat(withTiming(1, { duration: 2700, easing: Easing.out(Easing.quad) }), -1, false),
      ),
    )
    return () => cancelAnimation(p)
  }, [reduites, actif, p, rang])
  const style = useAnimatedStyle(() => ({
    opacity: (1 - p.get()) * 0.7,
    transform: [{ scale: 1 + p.get() * (portee - 1) }],
  }))
  return (
    <Animated.View
      style={[
        styles.anneau,
        { width: diametre, height: diametre, borderRadius: diametre / 2, borderColor: couleur },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  cadre: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anneau: { position: 'absolute', borderWidth: 1.5 },
})
