import { describe, expect, it } from 'vitest'

import {
  evaluerJeuTactile,
  evaluerJeuVocal,
  JeuSchema,
  motDit,
  type Ecoute,
  type Jeu,
} from './jeux.js'

const tombants = JeuSchema.parse({
  version: 1,
  mecanique: 'mots_tombants',
  bons: ['donc', 'parce que', 'imagine', 'précisément', 'retenez', 'enfin'],
  pieges: ['euh', 'du coup', 'genre'],
  min_attrapes: 5,
})

const trous = JeuSchema.parse({
  version: 1,
  mecanique: 'phrase_a_trou',
  questions: [0, 1, 2, 3].map(() => ({
    phrase: 'Je vais vous parler de trois choses. ___, la plus simple.',
    choix: ["D'abord", 'Du coup'],
    bonne: 0,
    explication: "« D'abord » annonce le premier point.",
  })),
  min_bonnes: 2,
})

const ordre = JeuSchema.parse({
  version: 1,
  mecanique: 'bon_ordre',
  situation: 'Une minute pour présenter ton projet.',
  morceaux: [
    { texte: 'Vous avez déjà raté un train ?', role: "L'accroche" },
    { texte: 'Chaque jour, mille personnes le ratent ici.', role: 'Le problème' },
    { texte: 'Notre appli prévient dix minutes avant.', role: 'La solution' },
    { texte: 'Essayez-la demain matin.', role: "L'appel" },
  ],
  max_erreurs: 2,
})

const sansEuh = JeuSchema.parse({
  version: 1,
  mecanique: 'sans_euh',
  sujets: ['Ton meilleur souvenir de vacances'],
  duree_s: 40,
})

const imposes = JeuSchema.parse({
  version: 1,
  mecanique: 'mots_imposes',
  series: [{ sujet: 'Le travail de demain', mots: ['liberté', 'robot', 'café'] }],
  duree_s: 40,
})

function ecoute(champs: Partial<Ecoute>): Ecoute {
  return { duree_parole_s: 40, bequilles: [], mots_bequilles_par_minute: 0, mots: [], ...champs }
}

describe('JeuSchema', () => {
  it('fills the defaults a game needs', () => {
    expect(tombants).toMatchObject({ vies: 3, duree_s: 45 })
  })

  it('refuses a right answer that is not among the choices', () => {
    const casse = {
      version: 1,
      mecanique: 'phrase_a_trou',
      questions: [0, 1, 2].map(() => ({
        phrase: 'A ___ B',
        choix: ['x', 'y'],
        bonne: 4,
        explication: 'z',
      })),
      min_bonnes: 1,
    }
    expect(JeuSchema.safeParse(casse).success).toBe(false)
  })

  it('refuses a sentence without its gap', () => {
    const casse = {
      version: 1,
      mecanique: 'phrase_a_trou',
      questions: [0, 1, 2].map(() => ({
        phrase: 'Sans trou',
        choix: ['x', 'y'],
        bonne: 0,
        explication: 'z',
      })),
      min_bonnes: 1,
    }
    expect(JeuSchema.safeParse(casse).success).toBe(false)
  })
})

describe('mots_tombants', () => {
  it('wins with lives left and enough words caught, a star per life', () => {
    const r = evaluerJeuTactile(tombants, {
      mecanique: 'mots_tombants',
      attrapes: 8,
      pieges_touches: 1,
      manques: 2,
    })
    expect(r).toMatchObject({ reussi: true, etoiles: 2, vies_restantes: 2, score: 8, max: 10 })
  })

  it('loses when every life went on a filler, however many words were caught', () => {
    const r = evaluerJeuTactile(tombants, {
      mecanique: 'mots_tombants',
      attrapes: 20,
      pieges_touches: 3,
      manques: 0,
    })
    expect(r).toMatchObject({ reussi: false, etoiles: 0, vies_restantes: 0 })
  })
})

describe('phrase_a_trou', () => {
  it('gives three stars to a clean sheet', () => {
    expect(
      evaluerJeuTactile(trous, { mecanique: 'phrase_a_trou', choix: [0, 0, 0, 0] }),
    ).toMatchObject({ reussi: true, etoiles: 3, score: 4 })
  })

  it('counts a question the clock ran out on as wrong', () => {
    const r = evaluerJeuTactile(trous, { mecanique: 'phrase_a_trou', choix: [0, null, 1, 0] })
    expect(r).toMatchObject({ reussi: true, score: 2, etoiles: 1 })
  })

  it('loses below the bar', () => {
    expect(
      evaluerJeuTactile(trous, { mecanique: 'phrase_a_trou', choix: [1, 1, 1, 0] }).reussi,
    ).toBe(false)
  })
})

describe('bon_ordre', () => {
  it('replays the taps and counts the wrong ones', () => {
    const r = evaluerJeuTactile(ordre, { mecanique: 'bon_ordre', touches: [0, 2, 1, 2, 3] })
    expect(r).toMatchObject({ reussi: true, etoiles: 2, details: { erreurs: 1 } })
  })

  it('needs the speech rebuilt to the end', () => {
    expect(evaluerJeuTactile(ordre, { mecanique: 'bon_ordre', touches: [0, 1] }).reussi).toBe(false)
  })

  it('loses past the mistakes allowed', () => {
    const r = evaluerJeuTactile(ordre, { mecanique: 'bon_ordre', touches: [3, 2, 1, 0, 1, 2, 3] })
    expect(r).toMatchObject({ reussi: false, details: { erreurs: 3 } })
  })
})

describe('sans_euh', () => {
  it('takes a life for each filler heard', () => {
    const r = evaluerJeuVocal(
      sansEuh,
      { mecanique: 'sans_euh', sujet: 0 },
      ecoute({ bequilles: [{ mot: 'euh', debut_s: 3 }] }),
    )
    expect(r).toMatchObject({ reussi: true, etoiles: 2, vies_restantes: 2 })
    expect(r.details['bequilles']).toEqual(['euh'])
  })

  it('does not let silence win: a take too short loses', () => {
    const r = evaluerJeuVocal(
      sansEuh,
      { mecanique: 'sans_euh', sujet: 0 },
      ecoute({ duree_parole_s: 10 }),
    )
    expect(r).toMatchObject({ reussi: false, details: { trop_court: true } })
  })
})

describe('mots_imposes', () => {
  const mots = 'Demain la liberté viendra peut-être des robots et du café partagé'.split(' ')

  it('wins when the three words were said', () => {
    const r = evaluerJeuVocal(imposes, { mecanique: 'mots_imposes', serie: 0 }, ecoute({ mots }))
    expect(r).toMatchObject({ reussi: true, etoiles: 3, score: 3 })
  })

  it('says which word was missing', () => {
    const r = evaluerJeuVocal(
      imposes,
      { mecanique: 'mots_imposes', serie: 0 },
      ecoute({ mots: ['la', 'liberté', 'et', 'le', 'robot'] }),
    )
    expect(r).toMatchObject({ reussi: false, score: 2, details: { utilises: [true, true, false] } })
  })
})

describe('motDit', () => {
  it('reads through accents, case, punctuation and plurals', () => {
    expect(motDit('liberté', ['Liberté,'])).toBe(true)
    expect(motDit('robot', ['robots'])).toBe(true)
    expect(motDit('cheval', ['chevaux'])).toBe(false)
  })

  it('wants a phrase of several words said in a row', () => {
    expect(motDit('parce que', ['parce', 'que'])).toBe(true)
    expect(motDit('parce que', ['parce', 'ce', 'que'])).toBe(false)
  })
})

describe('evaluerJeuTactile', () => {
  it('refuses answers that belong to another game', () => {
    expect(() => evaluerJeuTactile(trous as Jeu, { mecanique: 'bon_ordre', touches: [] })).toThrow()
  })
})
