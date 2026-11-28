// A character's look as the 3D page reads it, apart from the scene's audio so a screen that only
// draws the city (a neighbour's house) does not load the voices.
import type { ApparenceVille } from '@leq/domaine'
import type { Apparence } from '@leq/ville/protocole'

/** A look as the page reads it: the fields left out are absent, never undefined. */
export function versApparence(a: ApparenceVille): Apparence {
  return Object.fromEntries(
    Object.entries(a).filter(([, v]) => v !== undefined),
  ) as unknown as Apparence
}
