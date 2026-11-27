import { useEffect, useState } from 'react'

/**
 * The timers of a component, which die with it. A countdown started by a button, a pause in the
 * middle of an async sequence, a delay before a sound: on a screen that was left, none of them
 * fires. This is the only way components and screens start timers (eslint.config.js refuses the
 * raw ones there), so nothing a person started on a screen keeps acting once they are elsewhere.
 */
export interface Minuteries {
  /** Runs `action` once after `ms`, unless the component is gone. Answers its cancellation. */
  apres(ms: number, action: () => void): () => void
  /** Runs `action` every `ms` until cancelled or the component is gone. */
  chaque(ms: number, action: () => void): () => void
  /**
   * Waits `ms`. Once the component is gone the promise never settles, so an async sequence
   * waiting on it simply stops there.
   */
  attendre(ms: number): Promise<void>
  /** False once the component is gone: an async sequence checks it after any other await. */
  vivant(): boolean
}

/** Timers bound to a life: `mourir` cancels them all and refuses new ones. */
export class Horloge implements Minuteries {
  private enVie = true
  private readonly actives = new Set<() => void>()

  private garder(annuler: () => void): () => void {
    this.actives.add(annuler)
    return () => {
      if (this.actives.delete(annuler)) annuler()
    }
  }

  apres(ms: number, action: () => void): () => void {
    if (!this.enVie) return () => undefined
    // eslint-disable-next-line no-restricted-globals
    const id = setTimeout(() => {
      this.actives.delete(annuler)
      if (this.enVie) action()
    }, ms)
    const annuler = () => clearTimeout(id)
    return this.garder(annuler)
  }

  chaque(ms: number, action: () => void): () => void {
    if (!this.enVie) return () => undefined
    // eslint-disable-next-line no-restricted-globals
    const id = setInterval(() => {
      if (this.enVie) action()
    }, ms)
    return this.garder(() => clearInterval(id))
  }

  attendre(ms: number): Promise<void> {
    return new Promise<void>((resoudre) => {
      this.apres(ms, resoudre)
    })
  }

  vivant(): boolean {
    return this.enVie
  }

  vivre(): void {
    this.enVie = true
  }

  mourir(): void {
    this.enVie = false
    for (const annuler of this.actives) annuler()
    this.actives.clear()
  }
}

export function useMinuteries(): Minuteries {
  const [horloge] = useState(() => new Horloge())
  useEffect(() => {
    // Strict mode mounts twice: the second mount is alive again.
    horloge.vivre()
    return () => horloge.mourir()
  }, [horloge])
  return horloge
}
