import { describe, expect, it } from 'vitest'

import {
  axesDisparus,
  consignesGrille,
  calibrer,
  problemesBandes,
  problemesCalibrage,
  proposerGrille,
  verifierGrille,
  type CritereExistant,
  type GrilleBrute,
  type Redacteur,
} from './proposer.js'

const BANDES_DEBIT = [
  { min: null, max: 100, score: 1 },
  { min: 100, max: 120, score: 3 },
  { min: 120, max: 160, score: 5 },
  { min: 160, max: 190, score: 3 },
  { min: 190, max: null, score: 1 },
]

const EXEMPLE = 'Je vais te dire pourquoi lire chaque jour change tout. '.repeat(12)

function axeMesure(cle: string, mesure: string, bandes: unknown[], nom = cle) {
  return {
    cle,
    nom,
    definition: 'Ce que regarde l’axe.',
    source: 'mesure',
    score_max: 5,
    elements: [{ mesure, poids: 1, bandes }],
    exemple_cinq: null,
    exemple_deux: null,
    pourquoi: 'Entre 120 et 160 mots par minute, la note est pleine.',
  }
}

function axeJuge(cle: string) {
  return {
    cle,
    nom: cle,
    definition: 'Une entrée, un développement, une sortie.',
    source: 'jugement',
    score_max: 5,
    elements: [],
    exemple_cinq: EXEMPLE,
    exemple_deux: EXEMPLE,
    pourquoi: 'Vérifie les deux exemples.',
  }
}

/** A grid that orders the three profiles as it should: four measured axes, two judged. */
function grilleSaine(): GrilleBrute {
  return {
    criteres: [
      axeMesure('debit', 'debit.mots_par_minute', BANDES_DEBIT),
      axeMesure('bequilles', 'mots_bequilles.par_minute', [
        { min: null, max: 1, score: 5 },
        { min: 1, max: 2, score: 4 },
        { min: 2, max: 4, score: 3 },
        { min: 4, max: 8, score: 2 },
        { min: 8, max: null, score: 1 },
      ]),
      axeMesure('hesitations', 'silences.hesitations_par_minute', [
        { min: null, max: 1, score: 5 },
        { min: 1, max: 2, score: 3 },
        { min: 2, max: 4, score: 1 },
        { min: 4, max: null, score: 0 },
      ]),
      axeMesure('chutes', 'volume.ratio_chutes', [
        { min: null, max: 0.2, score: 5 },
        { min: 0.2, max: 0.5, score: 3 },
        { min: 0.5, max: null, score: 1 },
      ]),
      axeJuge('structure'),
      axeJuge('conviction'),
    ],
    questions: ['Un débit rapide mais régulier doit-il perdre des points ?'],
  }
}

describe('problemesBandes', () => {
  it('accepts bands that cover every value once and reach the maximum', () => {
    expect(problemesBandes('Débit', BANDES_DEBIT, 5)).toEqual([])
  })

  it('names a gap between two bands', () => {
    const trou = [
      { min: null, max: 100, score: 1 },
      { min: 110, max: null, score: 5 },
    ]
    expect(problemesBandes('Débit', trou, 5).join(' ')).toMatch(/se toucher/)
  })

  it('wants both ends open', () => {
    const ferme = [
      { min: 0, max: 100, score: 1 },
      { min: 100, max: 200, score: 5 },
    ]
    const problemes = problemesBandes('Débit', ferme, 5).join(' ')
    expect(problemes).toMatch(/première bande/)
    expect(problemes).toMatch(/dernière bande/)
  })

  it('wants the best band to reach the axis maximum', () => {
    const plafond = [
      { min: null, max: 100, score: 1 },
      { min: 100, max: null, score: 4 },
    ]
    expect(problemesBandes('Débit', plafond, 5).join(' ')).toMatch(/valoir 5/)
  })
})

describe('verifierGrille', () => {
  it('passes a sound grid and keeps its questions', () => {
    const { proposition, problemes } = verifierGrille(grilleSaine())
    expect(problemes).toEqual([])
    expect(proposition.criteres).toHaveLength(6)
    expect(proposition.criteres[4]?.regle.elements).toEqual([])
    expect(proposition.questions).toHaveLength(1)
    expect(proposition.calibrage.max).toBe(30)
  })

  it('refuses a measure the engine does not compute, and a raw count', () => {
    const brut = grilleSaine()
    brut.criteres![0] = axeMesure('debit', 'silences.tenus', BANDES_DEBIT)
    expect(verifierGrille(brut).problemes.join(' ')).toMatch(/silences\.tenus/)
  })

  it('refuses a judged axis whose examples are too short to hold the note in place', () => {
    const brut = grilleSaine()
    brut.criteres![4] = { ...axeJuge('structure'), exemple_deux: 'Trop court.' }
    expect(verifierGrille(brut).problemes.join(' ')).toMatch(/exemple_deux fait 2 mots/)
  })

  it('refuses two axes with the same key', () => {
    const brut = grilleSaine()
    brut.criteres![1] = { ...(brut.criteres![1] as object), cle: 'debit' }
    expect(verifierGrille(brut).problemes.join(' ')).toMatch(/déjà prise/)
  })

  it('refuses a name or a definition that carries a banned shape', () => {
    const brut = grilleSaine()
    brut.criteres![0] = { ...(brut.criteres![0] as object), definition: 'La vitesse, pas le ton.' }
    expect(verifierGrille(brut).problemes.join(' ')).toMatch(/construction interdite/)
  })
})

describe('calibrer', () => {
  it('puts the beginner below the trained speaker on a sound grid', () => {
    const { proposition } = verifierGrille(grilleSaine())
    const c = calibrer(proposition.criteres)
    expect(c.debutant).toBeLessThan(c.correct)
    expect(c.correct).toBeLessThan(c.entraine)
    expect(problemesCalibrage(c)).toEqual([])
  })

  it('gives the total the app gives, whatever the number of axes', () => {
    const brut = grilleSaine()
    brut.criteres!.push(axeJuge('usage_je'), axeJuge('exemples'))
    const { proposition } = verifierGrille(brut)
    const c = calibrer(proposition.criteres)
    expect(c.max).toBe(30)
    expect(c.entraine).toBeLessThanOrEqual(30)
    expect(calibrer(proposition.criteres, { mesure: 0.65, jugement: 0.35, noteMax: 20 }).max).toBe(
      20,
    )
  })

  it('tells the model the note is out of the setting, halves weighted', () => {
    const consigne = consignesGrille({
      consignes: '',
      actuelle: null,
      defis: [],
      motsBequilles: ['euh'],
      reperes: {},
      poids: { mesure: 0.65, jugement: 0.35, noteMax: 30 },
    })
    expect(consigne).toContain("La note est sur 30, quel que soit le nombre d'axes")
    expect(consigne).toContain('Les axes mesurés en font 65 %, les axes jugés 35 %')
    expect(consigne).not.toContain('somme des axes')
  })

  it('says so when a grid lets a beginner through', () => {
    const tout = [
      { min: null, max: 1000, score: 5 },
      { min: 1000, max: null, score: 0 },
    ]
    const brut: GrilleBrute = {
      criteres: [
        axeMesure('debit', 'debit.mots_par_minute', tout),
        axeMesure('bequilles', 'mots_bequilles.par_minute', tout),
        axeJuge('structure'),
      ],
      questions: [],
    }
    const { problemes } = verifierGrille(brut)
    expect(problemes.join(' ')).toMatch(/Un débutant typique obtiendrait/)
  })
})

describe('proposerGrille', () => {
  it('sends the problems back and returns the corrected grid', async () => {
    const casse = grilleSaine()
    casse.criteres![0] = axeMesure('debit', 'debit.mots_par_minute', BANDES_DEBIT.slice(1))
    const reponses = [JSON.stringify(casse), JSON.stringify(grilleSaine())]
    const envoyes: string[] = []
    const redacteur: Redacteur = {
      rediger: async (messages) => {
        envoyes.push(messages[messages.length - 1]?.content ?? '')
        return reponses.shift() ?? '{}'
      },
    }
    const { proposition, problemes } = await proposerGrille(redacteur, {
      consignes: '',
      actuelle: null,
      defis: [],
      motsBequilles: ['euh'],
      reperes: {},
    })
    expect(problemes).toEqual([])
    expect(proposition?.criteres).toHaveLength(6)
    expect(envoyes[1]).toMatch(/première bande doit avoir min null/)
  })

  it('writes for the Arena and the duels once La Ville has taken the défis out', () => {
    const consigne = consignesGrille({
      consignes: '',
      actuelle: null,
      defis: [],
      ville: true,
      sujets: ['Faut-il interdire les téléphones à table ?'],
      motsBequilles: ['euh'],
      reperes: {},
    })
    expect(consigne).toContain("c'est sa note qui départage un duel")
    expect(consigne).toContain('« Faut-il interdire les téléphones à table ? »')
    expect(consigne).toContain("en réponse à un même sujet de l'Arène")
    expect(consigne).not.toMatch(/(^|\P{L})défis?(\P{L}|$)|étape|parcours/u)
  })

  it('returns nothing rather than a grid the editor would refuse', async () => {
    const redacteur: Redacteur = { rediger: async () => JSON.stringify({ criteres: [] }) }
    const { proposition, problemes } = await proposerGrille(redacteur, {
      consignes: 'Je veux trois axes.',
      actuelle: null,
      defis: [],
      motsBequilles: [],
      reperes: {},
    })
    expect(proposition).toBeNull()
    expect(problemes.length).toBeGreaterThan(0)
  })

  describe('correcting a version', () => {
    /** Her version: the six axes of a sound grid and a seventh she added. */
    function versionASept(): CritereExistant[] {
      const brut = grilleSaine()
      brut.criteres!.push(axeJuge('usage_je'))
      return verifierGrille(brut).proposition.criteres
    }
    const contexte = (actuelle: CritereExistant[]) => ({
      consignes: 'Ajoute un axe sur le regard.',
      actuelle,
      defis: [],
      motsBequilles: ['euh'],
      reperes: {},
    })
    function redacteurDe(reponses: GrilleBrute[], envoyes: string[]): Redacteur {
      return {
        rediger: async (messages) => {
          envoyes.push(messages[messages.length - 1]?.content ?? '')
          return JSON.stringify(reponses.shift() ?? {})
        },
      }
    }

    it('tells the model her version outranks the six axes of September', () => {
      const consigne = consignesGrille(contexte(versionASept()))
      expect(consigne).toContain('Un axe ne disparaît que si elle demande de le retirer')
      expect(consigne).toContain('garde ce que dit sa version')
      expect(consigne).not.toContain('Ce qui est déjà décidé avec Rebecca')
    })

    it('sends a vanished axis back once and keeps it when the model restores it', async () => {
      const avecJe = grilleSaine()
      avecJe.criteres!.push(axeJuge('usage_je'))
      const envoyes: string[] = []
      const { proposition, problemes } = await proposerGrille(
        redacteurDe([grilleSaine(), avecJe], envoyes),
        contexte(versionASept()),
      )
      expect(problemes).toEqual([])
      expect(proposition?.criteres.map((c) => c.cle)).toContain('usage_je')
      expect(envoyes[1]).toContain('« usage_je »')
    })

    it('takes the second answer when the model drops the axis again', async () => {
      const envoyes: string[] = []
      const { proposition } = await proposerGrille(
        redacteurDe([grilleSaine(), grilleSaine()], envoyes),
        contexte(versionASept()),
      )
      expect(envoyes).toHaveLength(2)
      expect(proposition?.criteres).toHaveLength(6)
    })

    it('asks nothing more when every axis of the version is still there', async () => {
      const envoyes: string[] = []
      await proposerGrille(
        redacteurDe([grilleSaine()], envoyes),
        contexte(verifierGrille(grilleSaine()).proposition.criteres),
      )
      expect(envoyes).toHaveLength(1)
    })

    it('matches an axis by name when its key changed', () => {
      expect(
        axesDisparus([{ cle: 'je', nom: 'Usage' }], [{ cle: 'usage_je', nom: 'Usage' }]),
      ).toEqual([])
    })
  })
})
