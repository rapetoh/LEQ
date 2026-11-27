import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'

import { PorteMicro } from '@/services/gardeMicro'

/**
 * Lets this screen use the microphone while it is in front of the person (services/gardeMicro.ts):
 * leaving it stops what it records, covering it with another screen pauses or stops it. Call it
 * before any effect of the screen that opens the microphone.
 */
export function usePorteMicro(): void {
  const [porte] = useState(() => new PorteMicro())
  useEffect(() => {
    porte.ouvrir()
    return () => porte.fermer()
  }, [porte])
  useFocusEffect(
    useCallback(() => {
      porte.devant()
      return () => porte.derriere()
    }, [porte]),
  )
}
