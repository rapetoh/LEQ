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

import { couleurs, polices } from '@/theme/tokens'
import { useTheme } from '@/theme/ThemeProvider'

// Under the clock, a bar of frosted glass fades in as soon as the page moves, so the cards never
// slide under the time and the battery: the home and every tab, the way the system's own apps do.
// The screen's scroll view takes `surDefilement` (it must be an Animated.ScrollView), and the bar
// is laid over the screen, last in its container, before any floating button.
//
// A page that opens on a picture with a floating back button passes its `titre` and the `seuil`
// at which its large title reaches the bar: the glass then also covers the button's row, stays
// clear over the picture, and shows the title small once the large one has gone under it.

/** Height of the row a floating back button sits in, under the clock. */
export const RANGEE_RETOUR = 52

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

export function VerreStatut({
  defilement,
  titre,
  seuil = 0,
  nuit = false,
  rangee = false,
}: {
  defilement: SharedValue<number>
  titre?: string | undefined
  seuil?: number
  nuit?: boolean
  /** Covers the floating back button's row too, on a page with no picture and no small title. */
  rangee?: boolean
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const sombre = nuit || theme.sombre
  const avecTitre = titre !== undefined
  const verre = useAnimatedStyle(() => ({
    opacity: avecTitre
      ? interpolate(defilement.get(), [seuil - 48, seuil - 12], [0, 1], Extrapolation.CLAMP)
      : interpolate(defilement.get(), [0, 28], [0, 1], Extrapolation.CLAMP),
  }))
  const petitTitre = useAnimatedStyle(() => {
    const p = interpolate(defilement.get(), [seuil - 8, seuil + 14], [0, 1], Extrapolation.CLAMP)
    return { opacity: p, transform: [{ translateY: (1 - p) * 8 }] }
  })
  return (
    <View
      pointerEvents="none"
      style={[styles.barre, { height: insets.top + (avecTitre || rangee ? RANGEE_RETOUR : 0) }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, verre]}>
        <BlurView
          intensity={90}
          tint={sombre ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.filet,
            { backgroundColor: nuit ? couleurs.voileClair : theme.barreOngletsBordure },
          ]}
        />
      </Animated.View>
      {avecTitre ? (
        <Animated.Text
          numberOfLines={1}
          style={[
            styles.titre,
            { top: insets.top, color: nuit ? couleurs.blanc : theme.texte },
            petitTitre,
          ]}
        >
          {titre}
        </Animated.Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  barre: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  filet: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  titre: {
    position: 'absolute',
    left: 64,
    right: 64,
    height: RANGEE_RETOUR,
    lineHeight: RANGEE_RETOUR,
    textAlign: 'center',
    fontFamily: polices.bold,
    fontSize: 16,
  },
})
