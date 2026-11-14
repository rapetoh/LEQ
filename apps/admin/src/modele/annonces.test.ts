import { describe, expect, it } from 'vitest'
import { lireAnnonce } from './annonces'

describe('lireAnnonce', () => {
  it('accepts a title and a message, for everyone', () => {
    const lu = lireAnnonce({
      titre: 'Rebecca ouvre un atelier',
      corps: 'Le 12, à Lyon.',
      image: null,
    })
    expect(lu.success).toBe(true)
    if (lu.success) expect(lu.data).toMatchObject({ regions: [], atelier_id: null })
  })

  it('refuses an empty title on the title, nowhere else', () => {
    const lu = lireAnnonce({ titre: '  ', corps: 'Le 12, à Lyon.', image: null })
    expect(lu.success).toBe(false)
    if (!lu.success) expect(lu.error.issues.map((i) => i.path[0])).toEqual(['titre'])
  })
})
