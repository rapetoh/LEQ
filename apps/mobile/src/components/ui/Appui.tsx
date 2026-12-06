import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { vibrerLeger } from '@/services/vibrations'

// A card or a button that gives under the finger: it sinks a little on touch and springs back,
// the way the system's own cards do, with a light tap of the phone for the actions that start
// something. With reduced motion it dims instead of moving.

const RESSORT = { damping: 18, stiffness: 420, mass: 0.6 }

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  /** How far it sinks: 0.97 for a card, 0.95 for a small button. */
  echelle?: number
  /** A light tap of the phone on press, for what starts a scene or a duel. */
  vibre?: boolean
}

export function Appui({
  children,
  style,
  echelle = 0.97,
  vibre = false,
  onPress,
  ...props
}: Props) {
  const reduites = useAnimationsReduites()
  const taille = useSharedValue(1)
  const opacite = useSharedValue(1)
  const anime = useAnimatedStyle(() => ({
    transform: [{ scale: taille.value }],
    opacity: opacite.value,
  }))
  return (
    <Pressable
      {...props}
      onPressIn={(e) => {
        if (reduites) opacite.set(0.8)
        else taille.set(withSpring(echelle, RESSORT))
        props.onPressIn?.(e)
      }}
      onPressOut={(e) => {
        opacite.set(1)
        taille.set(withSpring(1, RESSORT))
        props.onPressOut?.(e)
      }}
      onPress={(e) => {
        if (vibre) vibrerLeger()
        onPress?.(e)
      }}
    >
      <Animated.View style={[style, anime]}>{children}</Animated.View>
    </Pressable>
  )
}
