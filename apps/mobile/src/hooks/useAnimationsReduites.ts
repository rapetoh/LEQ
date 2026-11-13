import { useReducedMotion } from 'react-native-reanimated'

import { useContexteTheme } from '@/theme/ThemeProvider'

/** True when the person asked for less motion, in Réglages or in the phone's own settings. */
export function useAnimationsReduites(): boolean {
  const { animationsReduites } = useContexteTheme()
  const systeme = useReducedMotion()
  return animationsReduites || systeme
}
