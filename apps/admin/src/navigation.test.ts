import { describe, expect, it } from 'vitest'
import { chercherPages, GROUPES, groupesVisibles, PAGES, pageDe } from './navigation'

// One list feeds the menu, the quick search and the path above each page.

describe('the pages of the space', () => {
  it('lists every page once, in groups', () => {
    const chemins = PAGES.map((p) => p.vers)
    expect(new Set(chemins).size).toBe(chemins.length)
    // The grid is listed twice, once for each state of the La Ville switch.
    expect(GROUPES.flatMap((g) => g.pages)).toHaveLength(PAGES.length + 1)
  })

  it('finds the page an address belongs to, including a page under it', () => {
    expect(pageDe('/')?.vers).toBe('/')
    expect(pageDe('/defis/12')?.vers).toBe('/defis')
    expect(pageDe('/defis')?.groupe).toBe('Le parcours')
    expect(pageDe('/inconnue')).toBeNull()
  })

  it('takes the défis out of the menu with La Ville and puts the grid beside the Arène', () => {
    const avecVille = groupesVisibles({ ville: true })
    const chemins = avecVille.flatMap((g) => g.pages.map((p) => p.vers))
    expect(chemins).not.toContain('/defis')
    expect(chemins).not.toContain('/exercices')
    expect(chemins).not.toContain('/parcours')
    expect(avecVille.map((g) => g.cle)).not.toContain('parcours')
    expect(avecVille.find((g) => g.cle === 'arene')?.pages[0]?.vers).toBe('/grille')
    expect(new Set(chemins).size).toBe(chemins.length)
    expect(pageDe('/grille', { ville: true })?.groupe).toBe("L'Arène et le face-à-face")
    // A hidden page opened by its address still has its name above it.
    expect(pageDe('/defis/12', { ville: true })?.vers).toBe('/defis')
    expect(chercherPages('defis', { ville: true })).toEqual([])
  })

  it('keeps the reports beside the people, whatever the switches say', () => {
    for (const drapeaux of [{}, { ville: true }, { ville: true, quartier: false }]) {
      const personnes = groupesVisibles(drapeaux).find((g) => g.cle === 'personnes')
      expect(personnes?.pages.map((p) => p.vers)).toContain('/signalements')
    }
    expect(pageDe('/signalements')?.libelle).toBe('Signalements')
  })

  it('searches names and groups, accents and case aside', () => {
    expect(chercherPages('EXER').map((p) => p.vers)).toEqual(['/exercices'])
    expect(chercherPages('theses face').map((p) => p.vers)).toEqual(['/theses'])
    expect(chercherPages('arene').map((p) => p.vers)).toEqual(['/sujets', '/theses', '/moderation'])
    expect(chercherPages('')).toHaveLength(PAGES.length)
  })
})
