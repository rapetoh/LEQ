import { describe, expect, it } from 'vitest'

import { consommeUneSession, DebriefSchema, lireRefusDebat, ISSUES_DEBAT } from './debat.js'

describe('consommeUneSession', () => {
  it('does not charge the person for a session we cut ourselves (chapter 10)', () => {
    expect(consommeUneSession('interrompue_par_nous')).toBe(false)
  })

  it('charges a session that went to the end, and one the person walked away from', () => {
    expect(consommeUneSession('terminee')).toBe(true)
    expect(consommeUneSession('abandonnee')).toBe(true)
  })

  it('charges nothing while the session is still running', () => {
    expect(consommeUneSession(null)).toBe(false)
  })

  it('has an answer for every outcome the database can write', () => {
    for (const issue of ISSUES_DEBAT) expect(typeof consommeUneSession(issue)).toBe('boolean')
  })
})

describe('lireRefusDebat', () => {
  it('reads the reason out of a database error message', () => {
    expect(lireRefusDebat('erreur: quota_epuise')).toBe('quota_epuise')
    expect(lireRefusDebat('face_a_face_eteint')).toBe('face_a_face_eteint')
  })

  it('answers nothing for a message that carries no known reason', () => {
    expect(lireRefusDebat('connexion perdue')).toBeNull()
  })
})

describe('DebriefSchema', () => {
  it('still reads a note of the first shape, moments as sentences and an axe', () => {
    const lu = DebriefSchema.parse({
      moments: ['Tu as cité un chiffre.'],
      axe: 'Réponds à la question.',
    })
    expect(lu.moments).toEqual(['Tu as cité un chiffre.'])
    expect(lu.axe).toBe('Réponds à la question.')
    expect(lu.verdict).toBeNull()
    expect(lu.levier).toBeNull()
    expect(lu.bilan).toBe('')
    expect(lu.provisoire).toBe(false)
  })

  it('reads a note of the second shape, with the verdict and quoted moments', () => {
    const lu = DebriefSchema.parse({
      bilan: "Tu as tenu ta position jusqu'au bout.",
      verdict: { vainqueur: 'personne', raison: 'Tu as répondu à ses deux objections.' },
      moments: ['Tu as concédé un point pour en tenir un autre.'],
      moments_cites: [
        {
          genre: 'force',
          titre: 'Tu as gagné du terrain',
          tour: 3,
          citation: "Je ne l'ai jamais vu.",
          explication: 'Tu as concédé un point pour en tenir un autre.',
        },
      ],
      axe: 'Attends la fin de sa phrase.',
      levier: { titre: "Laisser finir l'autre", conseil: 'Attends la fin de sa phrase.' },
      provisoire: false,
    })
    expect(lu.verdict?.vainqueur).toBe('personne')
    expect(lu.moments_cites[0]).toMatchObject({ genre: 'force', tour: 3 })
  })

  it('gives a note of the first shape no quoted moments', () => {
    expect(DebriefSchema.parse({ moments: [], axe: '' }).moments_cites).toEqual([])
  })
})
