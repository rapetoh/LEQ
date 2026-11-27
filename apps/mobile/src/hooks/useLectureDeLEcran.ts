import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'

import { lecteur } from '@/services/lecture'

/**
 * A take played on this screen stops when the person leaves it, or opens another screen over it:
 * a voice never goes on under a screen that does not show its control.
 */
export function useLectureDeLEcran(): void {
  useFocusEffect(useCallback(() => () => lecteur.arreter(), []))
}
