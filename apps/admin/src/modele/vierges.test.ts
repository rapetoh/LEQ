import { describe, expect, it } from 'vitest'

import { saisieExerciceVierge, saisieVierge } from './defis'
import { saisieSujetVierge } from './sujets'
import { saisieTheseVierge } from './theses'

// What Rebecca writes in her space is hers: only the seeded stand-ins are provisional. A new row
// that started provisional carried the badge on every list until she thought to switch it off.
describe('a new row written in the admin', () => {
  it('starts as her own, never provisional', () => {
    expect(saisieSujetVierge(1).provisoire).toBe(false)
    expect(saisieTheseVierge(1).provisoire).toBe(false)
    expect(saisieVierge(1, 1).provisoire).toBe(false)
    expect(saisieExerciceVierge().provisoire).toBe(false)
  })
})
