import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

class Presence {
  private present = false
  entrer(): void {
    this.present = true
  }
  sortir(): void {
    this.present = false
  }
  devant(): boolean {
    return this.present
  }
}

/**
 * True while this screen is the one in front of the person. An action that ends after a wait (a
 * server answer, a generation) checks it before it moves the person anywhere: someone who went
 * elsewhere meanwhile is not pulled back.
 */
export function useEcranDevant(): () => boolean {
  const [presence] = useState(() => new Presence())
  useFocusEffect(
    useCallback(() => {
      presence.entrer()
      return () => presence.sortir()
    }, [presence]),
  )
  return useCallback(() => presence.devant(), [presence])
}
