/**
 * Going to a tab goes back to the tabs that exist, it never stacks a second copy of them.
 *
 * On 2026-11-27 Roch dragged the city's map and landed on the Arena: a screen above the tabs had
 * sent him to a tab with `router.replace('/(onglets)/…')`, which put a new copy of the five tabs
 * on top of the first, and iOS 26 lets a drag anywhere on the screen go back to the screen
 * below, the old copy. Every « go to a tab » of the app passes here (the lint rule of
 * eslint.config.js refuses a `/(onglets)/` path anywhere else): when the tabs exist, it closes
 * every screen above them and shows the tab, keeping each tab as it was (the city stays built);
 * when they do not exist yet (the end of the welcome), it opens them.
 */
import { router, type Href } from 'expo-router'

export type Onglet = 'aujourdhui' | 'arene' | 'defis' | 'jeux' | 'ville' | 'progres' | 'moi'

/** Where a button or a notification leads: a tab, or a screen. */
export type Destination = { onglet: Onglet } | Href

interface PileRacine {
  dispatch(action: { type: string; payload: object }): void
}

/** The root stack, as the tabs see it while they are mounted. */
let pile: PileRacine | null = null

/** Called by the tabs' layout: answers the function that forgets it. */
export function tenirPileRacine(navigation: PileRacine): () => void {
  pile = navigation
  return () => {
    if (pile === navigation) pile = null
  }
}

/** Shows that tab, closing every screen above the tabs. */
export function allerAOnglet(onglet: Onglet): void {
  if (pile) {
    pile.dispatch({
      type: 'NAVIGATE',
      payload: { name: '(onglets)', params: { screen: onglet }, pop: true },
    })
    return
  }
  // eslint-disable-next-line no-restricted-syntax -- no tabs yet: this opens the first and only copy.
  router.replace(`/(onglets)/${onglet}`)
}

/** Goes to a destination: a tab through `allerAOnglet`, a screen with `push` or `replace`. */
export function allerVers(destination: Destination, mode: 'push' | 'replace' = 'push'): void {
  if (typeof destination === 'object' && 'onglet' in destination) {
    allerAOnglet(destination.onglet)
    return
  }
  if (mode === 'push') router.push(destination)
  else router.replace(destination)
}
