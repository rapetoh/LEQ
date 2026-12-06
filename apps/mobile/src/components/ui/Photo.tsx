import { useIsFocused } from 'expo-router'
import { useEffect, useId, useState } from 'react'
import {
  StyleSheet,
  View,
  type ImageSourcePropType,
  type LayoutChangeEvent,
  type StyleProp,
  type ImageStyle,
} from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'

// The pictures of the city drawn full width: the home's scene of the day, the welcome screens.
// The picture breathes, a slow zoom of a few percent while its screen is in front, so the place
// feels lived in; still with reduced motion. The fade lays a colour over it, by stops, so text
// can sit on the lower part and the picture melts into the screen without a seam.

export function PhotoVivante({
  source,
  amplitude = 0.06,
  style,
}: {
  source: ImageSourcePropType
  /** How far the slow zoom goes: 0.06 is six percent. */
  amplitude?: number
  style?: StyleProp<ImageStyle>
}) {
  const reduites = useAnimationsReduites()
  const focalise = useIsFocused()
  const souffle = useSharedValue(0)
  useEffect(() => {
    if (reduites || !focalise) {
      cancelAnimation(souffle)
      return
    }
    souffle.set(
      withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true),
    )
    return () => cancelAnimation(souffle)
  }, [reduites, focalise, souffle])
  const anime = useAnimatedStyle(() => ({
    transform: [
      { scale: 1 + souffle.get() * amplitude },
      { translateY: souffle.get() * -amplitude * 66 },
    ],
  }))
  return (
    <Animated.Image
      source={source}
      style={[styles.photo, style, anime]}
      resizeMode="cover"
      accessible={false}
    />
  )
}

/** One stop of a fade: where it sits (0 at the top, 1 at the bottom) and how opaque it is. */
export type ArretFondu = readonly [position: number, opacite: number]

/** The home's fade: a touch of shade under the status bar, clear, then opaque from 90 %. */
export const FONDU_BAS: readonly ArretFondu[] = [
  [0, 0.28],
  [0.22, 0],
  [0.5, 0.1],
  [0.72, 0.72],
  [0.9, 1],
  [1, 1],
]

export function Fondu({
  couleur,
  arrets = FONDU_BAS,
}: {
  couleur: string
  arrets?: readonly ArretFondu[]
}) {
  const id = `fondu-${useId().replace(/:/g, '')}`
  const [taille, setTaille] = useState<{ l: number; h: number } | null>(null)
  const surLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    if (!taille || taille.l !== width || taille.h !== height) setTaille({ l: width, h: height })
  }
  return (
    <View style={styles.fondu} onLayout={surLayout} pointerEvents="none">
      {taille ? (
        <Svg width={taille.l} height={taille.h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              {arrets.map(([position, opacite]) => (
                <Stop key={position} offset={position} stopColor={couleur} stopOpacity={opacite} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={taille.l} height={taille.h} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: '100%' },
  // Two points past the bottom: the last row of pixels is the screen's colour, never the photo's.
  fondu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -2 },
})
