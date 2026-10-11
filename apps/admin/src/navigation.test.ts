import { describe, expect, it } from 'vitest'
import { chercherPages, GROUPES, PAGES, pageDe } from './navigation'

// One list feeds the menu, the quick search and the path above each page.

describe('the pages of the space', () => {
  it('lists every page once, in groups', () => {
    const chemins = PAGES.map((p) => p.vers)
    expect(new Set(chemins).size).toBe(chemins.length)
    expect(GROUPES.flatMap((g) => g.pages)).toHaveLength(PAGES.length)
  })

  it('finds the page an address belongs to, including a page under it', () => {
    expect(pageDe('/')?.vers).toBe('/')
    expect(pageDe('/defis/12')?.vers).toBe('/defis')
    expect(pageDe('/defis')?.groupe).toBe('Le parcours')
    expect(pageDe('/inconnue')).toBeNull()
  })

  it('searches names and groups, accents and case aside', () => {
    expect(chercherPages('EXER').map((p) => p.vers)).toEqual(['/exercices'])
    expect(chercherPages('theses face').map((p) => p.vers)).toEqual(['/theses'])
    expect(chercherPages('arene').map((p) => p.vers)).toEqual(['/sujets', '/theses', '/moderation'])
    expect(chercherPages('')).toHaveLength(PAGES.length)
  })
})
