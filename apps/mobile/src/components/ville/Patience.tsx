// Three dots breathing over a 3D view that is not drawn yet, only when it takes longer than a
// glance (a cold start): the wait is shown without a word. The city tab and a scene share it.
import { useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { couleurs } from '@/theme/tokens'

export function Patience({ clair }: { clair: boolean }) {
  return (
    <Animated.View entering={FadeIn.delay(700).duration(300)} style={styles.patience}>
      {[0, 1, 2].map((i) => (
        <Point key={i} delai={i * 180} couleur={clair ? couleurs.blanc : couleurs.bleuNuit} />
      ))}
    </Animated.View>
  )
}

function Point({ delai, couleur }: { delai: number; couleur: string }) {
  const o = useSharedValue(0.25)
  useEffect(() => {
    o.set(
      withDelay(
        delai,
        withRepeat(
          withSequence(withTiming(0.8, { duration: 450 }), withTiming(0.25, { duration: 450 })),
          -1,
        ),
      ),
    )
  }, [delai, o])
  const style = useAnimatedStyle(() => ({ opacity: o.get() }))
  return <Animated.View style={[styles.point, { backgroundColor: couleur }, style]} />
}

const styles = StyleSheet.create({
  patience: { flexDirection: 'row', gap: 8 },
  point: { width: 8, height: 8, borderRadius: 4 },
})
