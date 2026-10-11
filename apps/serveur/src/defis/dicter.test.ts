import { JeuSchema, QUESTIONS_BROUILLON_DEFI } from '@leq/domaine'
import { describe, expect, it } from 'vitest'
import {
  consignesDefi,
  lireBrouillon,
  lireJeu,
  relireBrouillon,
  type ContexteDefi,
  casseAuTrou,
} from './dicter.js'

// What comes back from the model is made into a draft the admin can check: the act read back to
// its identity, the bank's defaults filled in, and one question per decision still missing.

const CONTEXTE: ContexteDefi = {
  actes: [
    { ordre: 1, numero: 1, titre: 'Poser sa voix', sous_titre: null, defis: [] },
    { ordre: 5, numero: 2, titre: 'Tenir sa ligne', sous_titre: 'Les crêtes', defis: [] },
  ],
  competences: ['Débit', 'Mots béquilles'],
  points_par_defi: 25,
  seuil_reussite_defaut: 18,
  mots_bequilles: ['euh', 'du coup', 'en fait'],
}

const vocal = (surcharges: Record<string, unknown>) => ({
  format: 'standard',
  acte: 2,
  titre: 'Le silence qui porte.',
  consigne: 'Laisse une seconde de silence après chaque idée !',
  focus: 'tes silences',
  texte_a_lire: null,
  duree_lecture_s: null,
  duree_preparation_s: null,
  duree_max_s: null,
  points: null,
  competence: 'debit',
  seuil_reussite: null,
  jeu: null,
  incompris: [],
  ...surcharges,
})

describe('lireBrouillon', () => {
  it('reads the act by the number people see, and fills the bank defaults', () => {
    const { brouillon, questions } = lireBrouillon(vocal({}), CONTEXTE)
    expect(brouillon).toMatchObject({
      format: 'standard',
      ordre_acte: 5,
      titre: 'Le silence qui porte',
      consigne: 'Laisse une seconde de silence après chaque idée.',
      duree_max_s: 120,
      points: 25,
      seuil_reussite: 18,
      competence: 'Débit',
      jeu: null,
    })
    expect(questions).toEqual([])
  })

  it('asks for the act and the kind when the model could not tell', () => {
    const { questions } = lireBrouillon(vocal({ format: null, acte: null }), CONTEXTE)
    expect(questions).toEqual([QUESTIONS_BROUILLON_DEFI.format, QUESTIONS_BROUILLON_DEFI.acte])
  })

  it('asks for the text of a reading challenge that has none', () => {
    const { brouillon, questions } = lireBrouillon(vocal({ format: 'texte' }), CONTEXTE)
    expect(brouillon.duree_max_s).toBe(180)
    expect(questions).toEqual([QUESTIONS_BROUILLON_DEFI.texte_a_lire])
  })

  it('drafts a game with its content, and drops the focus of a game', () => {
    const { brouillon, questions } = lireBrouillon(
      vocal({
        format: 'jeu',
        focus: 'tes mots',
        jeu: {
          mecanique: 'mots_tombants',
          bons: ['donc', 'ensuite', 'par exemple', 'enfin', "d'abord", 'parce que', 'ainsi', 'or'],
          pieges: ['euh', 'du coup', 'en fait', 'genre'],
          vies: null,
          duree_s: null,
          min_attrapes: null,
          questions: null,
          min_bonnes: null,
          secondes_par_question: null,
          situation: null,
          morceaux: null,
          max_erreurs: null,
          sujets: null,
          series: null,
        },
      }),
      CONTEXTE,
    )
    expect(brouillon.focus).toBeNull()
    expect(brouillon.duree_max_s).toBe(60)
    expect(JeuSchema.safeParse(brouillon.jeu).success).toBe(true)
    expect(brouillon.jeu).toMatchObject({ vies: 3, duree_s: 45, min_attrapes: 10 })
    expect(questions).toEqual([])
  })

  it('asks which game when it is a game with no mechanic', () => {
    const { questions } = lireBrouillon(vocal({ format: 'jeu', jeu: null }), CONTEXTE)
    expect(questions).toEqual([QUESTIONS_BROUILLON_DEFI.mecanique])
  })

  it('ignores an act that does not exist', () => {
    const { brouillon } = lireBrouillon(vocal({ acte: 9 }), CONTEXTE)
    expect(brouillon.ordre_acte).toBeNull()
  })
})

describe('lireJeu', () => {
  it('keeps the right answer inside the choices and sets the gap marker', () => {
    const jeu = lireJeu({
      mecanique: 'phrase_a_trou',
      questions: [
        { phrase: 'Je pense, _____, que oui.', choix: ['donc', 'euh'], bonne: 5, explication: 'x' },
      ],
      min_bonnes: null,
      secondes_par_question: null,
    })
    expect(jeu).toMatchObject({
      questions: [{ phrase: 'Je pense, ___, que oui.', bonne: 1 }],
      min_bonnes: 1,
      secondes_par_question: 15,
    })
  })

  it('refuses a mechanic that does not exist', () => {
    expect(lireJeu({ mecanique: 'pendu' })).toBeNull()
  })
})

describe('consignesDefi', () => {
  it('gives the model the acts by the number people read, and the draft being completed', () => {
    const texte = consignesDefi(CONTEXTE, null)
    expect(texte).toContain('- acte 2 : « Tenir sa ligne » (Les crêtes)')
    expect(texte).not.toContain('brouillon déjà commencé')
    const suite = consignesDefi(CONTEXTE, lireBrouillon(vocal({}), CONTEXTE).brouillon)
    expect(suite).toContain('brouillon déjà commencé')
  })
})

describe('relireBrouillon', () => {
  const phrases = (n: number) =>
    Array.from({ length: n }, (_v, i) => ({
      phrase: `Phrase ${i}, ___ la suite.`,
      choix: ['donc', 'mais', 'car'],
      bonne: 0,
      explication: `Pourquoi ${i}.`,
    }))
  const avecJeu = (jeu: Record<string, unknown>) => ({
    brouillon: { ...lireBrouillon(vocal({}), CONTEXTE).brouillon, format: 'jeu' as const, jeu },
  })
  const trou = {
    version: 1,
    mecanique: 'phrase_a_trou',
    questions: phrases(4),
    min_bonnes: 3,
    secondes_par_question: 15,
  }

  it('replaces only the sentence found wrong, and says why', async () => {
    const relu = await relireBrouillon(avecJeu(trou), {
      relire: async () => ({
        questions: [
          {
            index: 1,
            phrase: 'Il pleut, ___ je reste.',
            choix: ['donc', 'mais', 'car'],
            bonne: 0,
            explication: 'La conséquence.',
            raison: 'deux réponses possibles',
          },
        ],
        morceaux: null,
        raison_morceaux: null,
        alertes: [],
      }),
    })
    const questions = (relu.brouillon.jeu as { questions: Array<{ phrase: string }> }).questions
    expect(questions.map((q) => q.phrase)).toEqual([
      'Phrase 0, ___ la suite.',
      'Il pleut, ___ je reste.',
      'Phrase 2, ___ la suite.',
      'Phrase 3, ___ la suite.',
    ])
    expect(relu.corrections).toEqual([{ index: 1, raison: 'deux réponses possibles' }])
  })

  it('ignores a correction the game would refuse, and keeps the alerts', async () => {
    const relu = await relireBrouillon(avecJeu(trou), {
      relire: async () => ({
        questions: [
          { index: 2, phrase: 'Sans trou.', choix: ['x'], bonne: 0, explication: 'y', raison: 'z' },
        ],
        morceaux: null,
        raison_morceaux: null,
        alertes: ['La phrase 4 reste ambiguë !'],
      }),
    })
    expect(relu.brouillon.jeu).toEqual(trou)
    expect(relu.corrections).toEqual([])
    expect(relu.alertes).toEqual(['La phrase 4 reste ambiguë.'])
  })

  it('puts the pieces of a speech back in order when the order was wrong', async () => {
    const morceaux = ['A', 'B', 'C', 'D'].map((x) => ({ role: `Rôle ${x}`, texte: `Texte ${x}.` }))
    const ordre = {
      version: 1,
      mecanique: 'bon_ordre',
      situation: 'Un discours.',
      morceaux,
      max_erreurs: 2,
    }
    const relu = await relireBrouillon(avecJeu(ordre), {
      relire: async () => ({
        questions: [],
        morceaux: [morceaux[1], morceaux[0], morceaux[2], morceaux[3]],
        raison_morceaux: "l'accroche venait en second",
        alertes: [],
      }),
    })
    expect((relu.brouillon.jeu as { morceaux: Array<{ role: string }> }).morceaux[0]?.role).toBe(
      'Rôle B',
    )
    expect(relu.corrections).toEqual([{ index: null, raison: "l'accroche venait en second" }])
  })

  it('leaves the draft as it was when the reading fails, and skips the other games', async () => {
    const echec = { relire: async () => Promise.reject(new Error('panne')) }
    expect((await relireBrouillon(avecJeu(trou), echec)).brouillon.jeu).toEqual(trou)
    const lu = await relireBrouillon(lireBrouillon(vocal({}), CONTEXTE), echec)
    expect(lu.corrections).toEqual([])
  })
})

describe('lireJeu, words to catch', () => {
  it('never keeps a filler among the words to catch', () => {
    const jeu = lireJeu(
      { mecanique: 'mots_tombants', bons: ['donc', 'Du coup', 'ainsi'], pieges: ['euh'] },
      ['du coup', 'euh'],
    )
    expect(jeu?.bons).toEqual(['donc', 'ainsi'])
  })
})

describe('casseAuTrou', () => {
  it('capitalises an answer only where the gap opens a sentence', () => {
    expect(casseAuTrou('Pourtant', 'Il a réussi, ___ personne ne croyait en lui.')).toBe('pourtant')
    expect(casseAuTrou('bien que', '___ il pleuve, je viens.')).toBe('Bien que')
    expect(casseAuTrou('donc', 'Il pleut. ___ je reste.')).toBe('Donc')
  })
})
