import { describe, expect, it } from 'vitest'

import type { LigneSujetPrise } from '../db.js'
import { MESURES_PRISE, REPONSE_MODELE, TRANSCRIPTION_PRISE } from './fixtures/prise.js'
import {
  aReecrire,
  assemblerRetour,
  assezDeMotsPourRetour,
  decrireSujet,
  phrase,
  resumerMesures,
  retrouverCitation,
  sujetDepuisLigne,
  transcriptionHorodatee,
  type RetourBrut,
} from './redaction.js'

const PROVENANCE = { modele: 'gpt-4.1', genereLe: new Date('2026-11-12T10:00:00.000Z') }
const CONTEXTE = { transcription: TRANSCRIPTION_PRISE, focusAttendu: true }

function moment(champs: Record<string, unknown> = {}) {
  return {
    titre: 'Tu as tout posé dès la première phrase',
    citation: "je m'appelle Camille",
    t: 2,
    explication: 'On sait tout de suite qui parle.',
    ...champs,
  }
}

const LEVIER = {
  titre: 'Finir ta phrase avant de reprendre',
  conseil: 'Tais-toi une seconde à la place du « euh ».',
}

describe('retrouverCitation', () => {
  it('finds the words and answers them as the transcript writes them, with the second they start', () => {
    expect(retrouverCitation('bonjour je m appelle camille', TRANSCRIPTION_PRISE, null)).toEqual({
      texte: "Bonjour, je m'appelle Camille",
      t: 1.8,
    })
  })

  it('reads through the apostrophes, accents and capitals the model changes', () => {
    const trouvee = retrouverCitation(
      '« Quelqu\u2019un revient et me raconte son voyage. »',
      TRANSCRIPTION_PRISE,
      null,
    )
    expect(trouvee?.texte).toBe("quelqu'un revient et me raconte son voyage.")
    expect(trouvee?.t).toBeGreaterThan(14.6)
  })

  it('answers null for words nobody said', () => {
    expect(
      retrouverCitation('je voudrais apprendre à respirer', TRANSCRIPTION_PRISE, 22),
    ).toBeNull()
  })

  it('accepts a quote cut with an ellipsis, as long as every piece was said in that order', () => {
    expect(
      retrouverCitation(
        'ce que j\u2019aime dans mon métier… me raconte son voyage',
        TRANSCRIPTION_PRISE,
        9,
      )?.texte,
    ).toBe("ce que j'aime dans mon métier … me raconte son voyage.")
    expect(
      retrouverCitation('me raconte son voyage… ce que j\u2019aime', TRANSCRIPTION_PRISE, 9),
    ).toBeNull()
  })

  it('keeps the moment nearest the second the model named when the words come twice', () => {
    const premier = retrouverCitation("c'est", TRANSCRIPTION_PRISE, 10)
    const dernier = retrouverCitation("c'est", TRANSCRIPTION_PRISE, 21)
    expect(premier?.t).toBeLessThan(13)
    expect(dernier?.t).toBeGreaterThan(19)
  })

  it('refuses a quote that is a paragraph', () => {
    expect(retrouverCitation(TRANSCRIPTION_PRISE.texte, TRANSCRIPTION_PRISE, null)).toBeNull()
  })
})

describe('assemblerRetour', () => {
  it('ships what is true and drops what is not, on what gpt-4.1 answers', () => {
    const retour = assemblerRetour(REPONSE_MODELE, CONTEXTE, PROVENANCE)
    expect(retour).not.toBeNull()
    // The dash and the exclamation mark are set right rather than costing the sentence.
    expect(retour?.bilan).toBe(
      "Tu as dit qui tu es en trois phrases claires, du prénom jusqu'à la raison de ta venue, sans te perdre en route.",
    )
    expect(retour?.forces.map((f) => f.citation)).toEqual([
      "Bonjour, je m'appelle Camille, j'ai trente-deux ans",
      "quelqu'un revient et me raconte son voyage.",
    ])
    // The contrastive pair is dropped, and so is the quote nobody said.
    expect(retour?.a_reprendre).toEqual([])
    expect(retour?.levier?.titre).toBe('Finir ta phrase avant de reprendre')
    expect(retour?.focus).toContain('114\u00a0mots par minute')
    expect(retour?.modele).toBe('gpt-4.1')
    expect(retour?.genere_le).toBe('2026-11-12T10:00:00.000Z')
  })

  it('writes no focus when the défi announced none', () => {
    const retour = assemblerRetour(REPONSE_MODELE, { ...CONTEXTE, focusAttendu: false }, PROVENANCE)
    expect(retour?.focus).toBeUndefined()
  })

  it('never quotes the same words twice, and keeps two moments of each kind at most', () => {
    const brut: RetourBrut = {
      bilan: 'Tu as parlé trente secondes.',
      forces: [moment(), moment({ titre: 'Tu as dit ton prénom' }), moment({ citation: 'à Lyon' })],
      a_reprendre: [
        moment({ citation: 'Euh, du coup', t: 9.3 }),
        moment({ citation: 'de, de parler', t: 26 }),
        moment({ citation: 'trop vite', t: 29 }),
      ],
      levier: LEVIER,
    }
    const retour = assemblerRetour(brut, CONTEXTE, PROVENANCE)
    expect(retour?.forces.map((f) => f.citation)).toEqual(["je m'appelle Camille", 'à Lyon.'])
    expect(retour?.a_reprendre).toHaveLength(2)
    expect(retour?.a_reprendre[0]).toMatchObject({ citation: 'Euh, du coup', t: 9.34 })
  })

  it('drops a sentence written about us, and a title in a banned shape', () => {
    const retour = assemblerRetour(
      {
        bilan: "J'ai remarqué que tu parlais vite.",
        forces: [
          moment({ explication: 'La transcription montre une phrase nette.' }),
          moment({ titre: 'Voici ta meilleure phrase', citation: 'à Lyon' }),
        ],
        a_reprendre: [],
        levier: LEVIER,
      },
      CONTEXTE,
      PROVENANCE,
    )
    expect(retour?.bilan).toBe('')
    expect(retour?.forces).toEqual([])
    expect(retour?.levier).not.toBeNull()
  })

  it('answers null when nothing survives', () => {
    expect(
      assemblerRetour(
        { bilan: '', forces: [moment({ citation: 'rien de tout ça' })], levier: null },
        CONTEXTE,
        PROVENANCE,
      ),
    ).toBeNull()
  })
})

describe('aReecrire', () => {
  it('asks for a rewrite on a contrastive pair or on our own vocabulary', () => {
    expect(aReecrire(REPONSE_MODELE)).toBe(true)
    expect(aReecrire({ bilan: 'La transcription est claire.' })).toBe(true)
  })

  it('leaves to typography what typography fixes', () => {
    expect(aReecrire({ bilan: 'Tu as parlé \u2014 vite !', forces: [moment()] })).toBe(false)
  })
})

describe('phrase', () => {
  it('sets French typography and keeps a number with its unit', () => {
    expect(phrase('Tu as tenu 12 s: bien!')).toBe('Tu as tenu 12\u00a0s\u00a0: bien.')
  })
})

describe('ce que le modèle lit', () => {
  it('times every line of the transcript and puts the held pauses between them', () => {
    const lignes = transcriptionHorodatee(TRANSCRIPTION_PRISE, MESURES_PRISE).split('\n')
    expect(lignes[0]).toMatch(/^\[1\.8\] Bonjour, je m'appelle Camille/)
    expect(lignes[1]).toBe('[silence de 1,3 s]')
    expect(lignes[2]).toMatch(/^\[9\.3\] Euh, du coup/)
    expect(lignes).toContain('[silence de 1,6 s]')
  })

  it('never cuts a line in the middle of a sentence the model could read as a pause', () => {
    // The take of 2026-11-14: a 27-word sentence was cut before its last word.
    const phrase =
      'Du coup, euh, ma proposition est simple, on envoie les chiffres le vendredi, et le lundi, on ne parle que des trois problèmes qui bloquent.'
    const enMots = (texte: string, depart: number) =>
      texte.split(' ').map((mot, i) => ({
        mot,
        debut_s: depart + i * 0.3,
        fin_s: depart + i * 0.3 + 0.25,
        confiance: 0.9,
      }))
    const sansSilence = { ...MESURES_PRISE, silences: { ...MESURES_PRISE.silences, positions: [] } }
    const lignes = transcriptionHorodatee(
      { texte: phrase, mots: enMots(phrase, 21.5) },
      sansSilence,
    ).split('\n')
    expect(lignes).toEqual([`[21.5] ${phrase}`])

    // A take with no punctuation at all is still cut, and the line that carries on says so.
    const fleuve = Array.from({ length: 70 }, (_, i) => `mot${i}`).join(' ')
    const coupees = transcriptionHorodatee(
      { texte: fleuve, mots: enMots(fleuve, 0) },
      sansSilence,
    ).split('\n')
    expect(coupees).toHaveLength(2)
    expect(coupees[1]).toMatch(/^\[18\.0\] … mot60 /)
  })

  it('says the measures with their times', () => {
    const resume = resumerMesures(MESURES_PRISE)
    expect(resume).toContain('Silence avant le premier mot : 1,8 s.')
    expect(resume).toContain('« euh » 2 fois')
    expect(resume).toContain('9,3 s ; 9,7 s ; 14,6 s')
    expect(resume).toContain('1,3 s à 8 s, entre deux phrases')
    expect(resume).toContain("1,6 s à 13 s, au milieu d'une phrase")
    expect(resume).toContain('« de de » à 26,6 s')
  })

  it('needs fifteen words before writing anything', () => {
    expect(assezDeMotsPourRetour(TRANSCRIPTION_PRISE)).toBe(true)
    expect(
      assezDeMotsPourRetour({ texte: 'Bonjour.', mots: TRANSCRIPTION_PRISE.mots.slice(0, 1) }),
    ).toBe(false)
  })
})

describe('sujetDepuisLigne', () => {
  const ligne: LigneSujetPrise = {
    titre: 'Se présenter sans se presser',
    consigne: 'Présente-toi en une minute.',
    focus: 'ton débit',
    format: 'standard',
    texte_a_lire: null,
    jeu: null,
    reponses: null,
    sujet_duel: null,
    sujet_arene: null,
    consigne_arene: null,
  }

  it('reads the défi, its focus and the text read aloud', () => {
    expect(sujetDepuisLigne('etape', ligne)).toEqual({
      titre: 'Se présenter sans se presser',
      consigne: 'Présente-toi en une minute.',
      focus: 'ton débit',
      texteLu: null,
      jeu: null,
    })
    expect(
      sujetDepuisLigne('etape', { ...ligne, format: 'texte', texte_a_lire: 'On ne convainc…' })
        ?.texteLu,
    ).toBe('On ne convainc…')
  })

  it('says the rule of a game played out loud with the subject drawn', () => {
    const sujet = sujetDepuisLigne('etape', {
      ...ligne,
      format: 'jeu',
      jeu: {
        version: 1,
        mecanique: 'mots_imposes',
        series: [
          { sujet: 'Ton dernier voyage', mots: ['valise', 'retard', 'soleil'] },
          { sujet: 'Ton plat préféré', mots: ['four', 'dimanche', 'sel'] },
        ],
        duree_s: 45,
      },
      reponses: { mecanique: 'mots_imposes', serie: 1 },
    })
    expect(sujet?.jeu).toBe(
      "C'est un jeu : parler sur « Ton plat préféré » en plaçant les trois mots « four », « dimanche » et « sel ».",
    )
  })

  it('reads the subject of a duel and of the week, and nothing for the first take', () => {
    expect(sujetDepuisLigne('duel', { ...ligne, sujet_duel: 'Le télétravail' })?.titre).toBe(
      'Le télétravail',
    )
    expect(
      sujetDepuisLigne('arene', {
        ...ligne,
        sujet_arene: 'Une idée',
        consigne_arene: 'Un exemple',
      }),
    ).toMatchObject({ titre: 'Une idée', consigne: 'Un exemple', focus: null })
    expect(sujetDepuisLigne('diagnostic', ligne)).toBeNull()
    expect(sujetDepuisLigne('etape', null)).toBeNull()
  })

  it('tells the model what the défi announced', () => {
    const texte = decrireSujet('etape', sujetDepuisLigne('etape', ligne))
    expect(texte).toContain('Défi du jour : « Se présenter sans se presser ».')
    expect(texte).toContain('Le défi lui annonçait que le retour regarderait : ton débit.')
  })
})
