import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useId } from 'react'

// A warm light on the night screens: the gold of the voice at the centre, fading out to nothing,
// behind Bulle or a card. It fills its parent unless a style places it.

export function Halo({
  couleur,
  intensite = 0.24,
  style,
}: {
  couleur: string
  /** The opacity at the centre. */
  intensite?: number
  style?: StyleProp<ViewStyle>
}) {
  const id = `halo-${useId().replace(/:/g, '')}`
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={couleur} stopOpacity={intensite} />
            <Stop offset="0.55" stopColor={couleur} stopOpacity={intensite * 0.3} />
            <Stop offset="1" stopColor={couleur} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
}
