import { BlurView } from 'expo-blur'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTheme } from '@/theme/ThemeProvider'

// Under the clock, a bar of frosted glass fades in as soon as the page moves, so the cards never
// slide under the time and the battery: the home and every tab, the way the system's own apps do.
// The screen's scroll view takes `surDefilement` (it must be an Animated.ScrollView), and the bar
// is laid over the screen, last in its container.

export function useDefilement(): {
  defilement: SharedValue<number>
  surDefilement: ReturnType<typeof useAnimatedScrollHandler>
} {
  const defilement = useSharedValue(0)
  const surDefilement = useAnimatedScrollHandler((e) => {
    defilement.set(e.contentOffset.y)
  })
  return { defilement, surDefilement }
}

export function VerreStatut({ defilement }: { defilement: SharedValue<number> }) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const verre = useAnimatedStyle(() => ({
    opacity: interpolate(defilement.get(), [0, 28], [0, 1], Extrapolation.CLAMP),
  }))
  return (
    <Animated.View pointerEvents="none" style={[styles.verre, { height: insets.top }, verre]}>
      <BlurView
        intensity={90}
        tint={theme.sombre ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.filet, { backgroundColor: theme.barreOngletsBordure }]} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  verre: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  filet: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
})
