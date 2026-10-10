import { describe, expect, it } from 'vitest'
import { consignesModele, lirePropositions, roleDuJeton, type DefiDictee } from './dicter.js'

// What comes back from the model is checked against Rebecca's bank and the rule contract before
// she sees it: a suggestion she approves has to be one the database accepts.

const DEFIS: DefiDictee[] = [
  {
    id: '00000000-0000-4000-8000-00000000000a',
    cle: 'respiration_basse',
    ordre_acte: 1,
    titre_acte: 'Poser sa voix',
    titre: 'La respiration basse',
    consigne: 'Respire par le ventre avant de parler.',
    focus: 'ta respiration',
    competence: 'souffle',
    obligatoire: true,
  },
  {
    id: '00000000-0000-4000-8000-00000000000b',
    cle: 'silence_une_seconde',
    ordre_acte: 2,
    titre_acte: 'Tenir sa ligne',
    titre: "Le silence d'une seconde",
    consigne: 'Laisse une seconde de silence après chaque idée.',
    focus: null,
    competence: 'silences',
    obligatoire: false,
  },
]

const regle = (surcharges: Record<string, unknown>) => ({
  type: 'regle',
  defi_cle: 'respiration_basse',
  source: 'reponse',
  question: 'blocage',
  valeur: 'trac',
  mesure: null,
  comparaison: null,
  seuil: null,
  effet: 'avancer',
  citation: 'quelqu’un qui a le trac commence par la respiration',
  ...surcharges,
})

describe('lirePropositions', () => {
  it('turns a valid answer rule into a rule on the défi id, with her words', () => {
    const { propositions } = lirePropositions({ propositions: [regle({})], incompris: [] }, DEFIS)
    expect(propositions).toEqual([
      {
        type: 'regle',
        citation: "quelqu'un qui a le trac commence par la respiration",
        regle: {
          defi_id: '00000000-0000-4000-8000-00000000000a',
          source: 'reponse',
          question: 'blocage',
          valeur: 'trac',
          mesure: null,
          comparaison: null,
          seuil: null,
          effet: 'avancer',
          actif: true,
        },
      },
    ])
  })

  it('keeps a measure rule with its threshold', () => {
    const { propositions } = lirePropositions(
      {
        propositions: [
          regle({
            defi_cle: 'silence_une_seconde',
            source: 'mesure',
            question: null,
            valeur: null,
            mesure: 'debit.mots_par_minute',
            comparaison: 'au_dessus',
            seuil: 170,
            effet: 'inclure',
          }),
        ],
        incompris: [],
      },
      DEFIS,
    )
    expect(propositions[0]?.type === 'regle' && propositions[0].regle.seuil).toBe(170)
  })

  it('drops an unknown défi, an answer that is not one, a measure rule with no threshold, and a duplicate', () => {
    const { propositions } = lirePropositions(
      {
        propositions: [
          regle({ defi_cle: 'inexistant' }),
          regle({ valeur: 'stress' }),
          regle({
            source: 'mesure',
            question: null,
            valeur: null,
            mesure: 'debit.stabilite',
            comparaison: 'au_dessus',
            seuil: null,
          }),
          regle({}),
          regle({}),
        ],
        incompris: [],
      },
      DEFIS,
    )
    expect(propositions).toHaveLength(1)
  })

  it('reserves only a défi that is still for everyone', () => {
    const { propositions } = lirePropositions(
      {
        propositions: [
          { ...regle({}), type: 'reserver' },
          { ...regle({ defi_cle: 'silence_une_seconde' }), type: 'reserver' },
        ],
        incompris: [],
      },
      DEFIS,
    )
    expect(propositions).toEqual([
      {
        type: 'reserver',
        defi_id: '00000000-0000-4000-8000-00000000000a',
        citation: "quelqu'un qui a le trac commence par la respiration",
      },
    ])
  })

  it('quotes back what no rule can say', () => {
    const { incompris } = lirePropositions(
      { propositions: [], incompris: ['  on enlève le quiz du vendredi  ', 3, ''] },
      DEFIS,
    )
    expect(incompris).toEqual(['on enlève le quiz du vendredi'])
  })
})

describe('consignesModele', () => {
  it('gives the model the bank by key, and the answers with what the person read', () => {
    const texte = consignesModele(DEFIS)
    expect(texte).toContain('cle « silence_une_seconde »')
    expect(texte).toContain('réservé aux règles')
    expect(texte).toContain('trac (« Le trac juste avant de commencer »)')
    expect(texte).toContain('debit.mots_par_minute')
  })
})

describe('roleDuJeton', () => {
  const jeton = (charge: object) =>
    `x.${Buffer.from(JSON.stringify(charge)).toString('base64url')}.y`
  it('reads the role the access-token hook writes', () => {
    expect(roleDuJeton(jeton({ app_metadata: { role: 'admin' } }))).toBe('admin')
    expect(roleDuJeton(jeton({ app_metadata: {} }))).toBeNull()
    expect(roleDuJeton('pas un jeton')).toBeNull()
  })
})
