import type { RetourEcrit } from '@leq/domaine'
import { pino } from 'pino'
import { describe, expect, it } from 'vitest'
import type { Mesures, Transcription } from '../contrat.js'
import type {
  GrillePubliee,
  NouvelleAnalyse,
  NouvelleEvaluation,
  StatutTentative,
  Tentative,
} from '../db.js'
import {
  analyserTentative,
  construireEvaluation,
  type DependancesAnalyse,
  type DepotAnalyse,
  type Juge,
} from './analyserTentative.js'
import { MESURES_PRISE, TRANSCRIPTION_PRISE } from '../retour/fixtures/prise.js'
import type { ContexteRetour, Redacteur } from '../retour/redaction.js'

const ID = '1a1a1a1a-1a1a-4a1a-8a1a-1a1a1a1a1a1a'
const UTILISATEUR = '0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f'
const CHEMIN = `${UTILISATEUR}/${ID}.m4a`
const log = pino({ level: 'silent' })

function tentative(statut: StatutTentative = 'envoyee', chemin: string | null = CHEMIN): Tentative {
  return {
    id: ID,
    utilisateur_id: UTILISATEUR,
    type: 'diagnostic',
    etape_id: null,
    enregistre_le: new Date('2026-09-06T10:00:00Z'),
    fuseau_horaire: 'Europe/Paris',
    decalage_minutes: 120,
    duree_s: 30,
    chemin_audio: chemin,
    statut,
    resultat: null,
    essais_techniques: 0,
    derniere_erreur: null,
    audio_supprime_le: null,
    cree_le: new Date(),
    modifie_le: new Date(),
  }
}

const MESURES = { version: 1, duree_totale_s: 30 } as unknown as Mesures
const TRANSCRIPTION: Transcription = {
  texte: 'bonjour',
  mots: [{ mot: 'bonjour', debut_s: 1, fin_s: 1.4, confiance: 0.9 }],
}

interface Faux {
  deps: DependancesAnalyse
  journal: string[]
  ecrits: { analyse?: NouvelleAnalyse; evaluation?: NouvelleEvaluation }
}

function construireFaux(
  options: {
    tentative?: Tentative | null
    grille?: GrillePubliee | null
    echouerA?: 'telecharger' | 'transcrire' | 'decoder' | 'enregistrer' | 'supprimer'
  } = {},
): Faux {
  const journal: string[] = []
  const ecrits: Faux['ecrits'] = {}
  const echec = (etape: string) => {
    if (options.echouerA === etape) throw new Error(`panne ${etape}`)
  }
  const depot: DepotAnalyse = {
    lireTentative: async () => (options.tentative === undefined ? tentative() : options.tentative),
    mettreAJourStatut: async (_id, statut) => {
      journal.push(`statut:${statut}`)
    },
    mettreAJourDuree: async (_id, dureeS) => {
      journal.push(`duree:${dureeS}`)
    },
    lireGrillePubliee: async () => options.grille ?? null,
    lirePoidsNote: async () => ({ mesure: 0.65, jugement: 0.35, noteMax: 30 }),
    lireMotsBequilles: async () => ['euh'],
    enregistrerAnalyseEtEvaluation: async (analyse, evaluation) => {
      echec('enregistrer')
      ecrits.analyse = analyse
      ecrits.evaluation = evaluation
      journal.push('ecriture')
      return null
    },
    enregistrerCheminPublic: async (_id, chemin) => {
      journal.push(`copie_publique:${chemin}`)
    },
    marquerAudioSupprime: async () => {
      journal.push('statut:audio_supprime')
    },
    marquerEchecTechnique: async (_id, erreur) => {
      journal.push(`echec_technique:${erreur}`)
    },
    marquerAbandonTechnique: async (_id, audioSupprime) => {
      journal.push(`abandon_technique:${audioSupprime}`)
    },
  }
  const deps: DependancesAnalyse = {
    depot,
    notifier: async () => {
      journal.push('notification')
    },
    stockage: {
      telecharger: async () => {
        echec('telecharger')
        journal.push('telechargement')
        return Buffer.from([1, 2, 3, 4])
      },
      copierVersPublic: async (chemin) => {
        journal.push('televersement_public')
        return chemin
      },
      supprimer: async () => {
        echec('supprimer')
        journal.push('suppression_audio')
      },
    },
    transcripteur: {
      nom: 'faux',
      transcrire: async () => {
        echec('transcrire')
        return TRANSCRIPTION
      },
    },
    decoder: async () => {
      echec('decoder')
      return { pcm: new Float32Array(16000), frequenceHz: 16000, dureeS: 1 }
    },
    prosodie: { extraire: async () => ({ pas_s: 0.01, f0_hz: [null], intensite_db: [null] }) },
    mesurer: () => MESURES,
    evaluerRegle: (regle) => ({ score: 7, max: regle.score_max }),
  }
  return { deps, journal, ecrits }
}

describe('analyserTentative', () => {
  it('follows the state diagram: transcription, mesure, evaluation, write, delete audio, retour', async () => {
    const faux = construireFaux()
    const resultat = await analyserTentative(faux.deps, ID, { log, dernierEssai: false })
    expect(resultat).toBe('analysee')
    expect(faux.journal).toEqual([
      'statut:en_transcription',
      'telechargement',
      'statut:en_mesure',
      'duree:1',
      'statut:en_evaluation',
      'ecriture',
      'suppression_audio',
      'statut:audio_supprime',
      'statut:retour_disponible',
      'notification',
    ])
    expect(faux.ecrits.analyse?.fournisseur_transcription).toBe('faux')
    expect(faux.ecrits.evaluation?.note_totale).toBeNull()
    expect(faux.ecrits.evaluation?.sous_notes).toEqual({})
  })

  it('deletes the audio only after the evaluation is committed', async () => {
    const faux = construireFaux({ echouerA: 'enregistrer' })
    await expect(analyserTentative(faux.deps, ID, { log, dernierEssai: false })).rejects.toThrow(
      'panne enregistrer',
    )
    expect(faux.journal).not.toContain('suppression_audio')
    expect(faux.journal.some((l) => l.startsWith('echec_technique:'))).toBe(true)
    expect(faux.journal.some((l) => l.startsWith('abandon_technique'))).toBe(false)
  })

  it('on the last try, deletes the audio and records the abandon', async () => {
    const faux = construireFaux({ echouerA: 'transcrire' })
    await expect(analyserTentative(faux.deps, ID, { log, dernierEssai: true })).rejects.toThrow(
      'panne transcrire',
    )
    expect(faux.journal).toContain('suppression_audio')
    expect(faux.journal).toContain('abandon_technique:true')
  })

  it('leaves the sweep to clean up when deletion itself fails on the last try', async () => {
    const faux = construireFaux({ echouerA: 'supprimer' })
    await expect(analyserTentative(faux.deps, ID, { log, dernierEssai: true })).rejects.toThrow(
      'panne supprimer',
    )
    expect(faux.journal).toContain('ecriture')
    expect(faux.journal).toContain('abandon_technique:false')
  })

  it('finishes a run that died between audio deletion and the final status', async () => {
    const faux = construireFaux({ tentative: tentative('audio_supprime', null) })
    expect(await analyserTentative(faux.deps, ID, { log, dernierEssai: false })).toBe(
      'reprise_apres_suppression',
    )
    expect(faux.journal).toEqual(['statut:retour_disponible'])
  })

  it('ignores a tentative that is gone or already done', async () => {
    expect(
      await analyserTentative(construireFaux({ tentative: null }).deps, ID, {
        log,
        dernierEssai: false,
      }),
    ).toBe('introuvable')
    const faite = construireFaux({ tentative: tentative('retour_disponible', null) })
    expect(await analyserTentative(faite.deps, ID, { log, dernierEssai: false })).toBe(
      'deja_traitee',
    )
    expect(faite.journal).toEqual([])
  })

  it('scores every criterion of a published grid', async () => {
    const grille: GrillePubliee = {
      id: '2b2b2b2b-2b2b-4b2b-8b2b-2b2b2b2b2b2b',
      version: 3,
      publiee_le: new Date(),
      criteres: [
        {
          id: 'a',
          grille_id: 'g',
          cle: 'rythme',
          nom: 'Rythme',
          definition: '',
          ordre: 0,
          source: 'mesure',
          exemple_cinq: null,
          exemple_deux: null,
          regle: { version: 1, score_max: 10, elements: [] },
        },
        {
          id: 'b',
          grille_id: 'g',
          cle: 'silence',
          nom: 'Silence',
          definition: '',
          ordre: 1,
          source: 'mesure',
          exemple_cinq: null,
          exemple_deux: null,
          regle: { version: 1, score_max: 5, elements: [] },
        },
      ],
    }
    const evaluation = construireEvaluation(ID, grille, MESURES, (regle) => ({
      score: regle.score_max / 2,
      max: regle.score_max,
    }))
    expect(evaluation.version_grille).toBe(3)
    expect(evaluation.sous_notes).toEqual({
      rythme: { score: 5, max: 10 },
      silence: { score: 2.5, max: 5 },
    })
    // Both axes are measured here, so the measured half carries the whole note: half of fifteen
    // out of fifteen, brought back onto thirty.
    expect(evaluation.note_mesure).toBe(0.5)
    expect(evaluation.note_jugement).toBeNull()
    expect(evaluation.note_totale).toBe(15)
  })
})

// The exception of chapter 2: an Arena or duel take stays online for the time of the contest.
// Without the copy, `publier_prise` had nothing to publish and every public take was silent.
describe('la copie publique', () => {
  it("garde une copie d'une prise d'Arène avant de supprimer la privée", async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'arene' } })
    await analyserTentative(faux.deps, ID, { log, dernierEssai: false })
    const i = faux.journal.indexOf('televersement_public')
    const j = faux.journal.indexOf('suppression_audio')
    expect(i).toBeGreaterThan(-1)
    expect(faux.journal).toContain(`copie_publique:${CHEMIN}`)
    expect(i).toBeLessThan(j)
  })

  it('garde une copie pour un duel aussi', async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'duel' } })
    await analyserTentative(faux.deps, ID, { log, dernierEssai: false })
    expect(faux.journal).toContain('televersement_public')
  })

  it('filtre la transcription d une prise publique et range le verdict avec l analyse', async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'arene' } })
    const textes: string[] = []
    await analyserTentative(
      {
        ...faux.deps,
        moderateur: {
          nom: 'faux',
          moderer: async (texte) => {
            textes.push(texte)
            return {
              version: 1,
              signalee: true,
              categories: ['harcelement'],
              fournisseur: 'faux',
              evalue_le: '2026-09-17T10:00:00.000Z',
            }
          },
        },
      },
      ID,
      { log, dernierEssai: false },
    )
    expect(textes).toEqual([TRANSCRIPTION.texte])
    expect(faux.ecrits.analyse?.moderation?.signalee).toBe(true)
    expect(faux.ecrits.analyse?.moderation?.categories).toEqual(['harcelement'])
  })

  it('ne filtre pas une prise privée', async () => {
    const faux = construireFaux()
    let appels = 0
    await analyserTentative(
      {
        ...faux.deps,
        moderateur: {
          nom: 'faux',
          moderer: async () => {
            appels += 1
            throw new Error('ne doit pas etre appele')
          },
        },
      },
      ID,
      { log, dernierEssai: false },
    )
    expect(appels).toBe(0)
    expect(faux.ecrits.analyse?.moderation).toBeNull()
  })

  it('publie sans verdict quand le filtre tombe en panne, et termine l analyse', async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'arene' } })
    const resultat = await analyserTentative(
      {
        ...faux.deps,
        moderateur: {
          nom: 'faux',
          moderer: async () => {
            throw new Error('panne du filtre')
          },
        },
      },
      ID,
      { log, dernierEssai: false },
    )
    expect(resultat).toBe('analysee')
    expect(faux.ecrits.analyse?.moderation).toBeNull()
    expect(faux.journal).toContain('statut:retour_disponible')
  })

  it("n'en garde aucune pour un diagnostic ni pour une étape", async () => {
    for (const type of ['diagnostic', 'etape'] as const) {
      const faux = construireFaux({ tentative: { ...tentative(), type } })
      await analyserTentative(faux.deps, ID, { log, dernierEssai: false })
      expect(faux.journal).not.toContain('televersement_public')
    }
  })
})

// Chapter 5 as rewritten on 12 September 2026: four axes measured, two judged against Rebecca's
// reference, and the balance between them a setting rather than an accident of the axis counts.
describe('la note à deux mains', () => {
  const grilleMixte: GrillePubliee = {
    id: '2b2b2b2b-2b2b-4b2b-8b2b-2b2b2b2b2b2b',
    version: 4,
    publiee_le: new Date(),
    criteres: [
      critere('debit', 'mesure', 0),
      critere('bequilles', 'mesure', 1),
      critere('structure', 'jugement', 2),
      critere('conviction', 'jugement', 3),
    ],
  }

  function critere(cle: string, source: 'mesure' | 'jugement', ordre: number) {
    return {
      id: cle,
      grille_id: 'g',
      cle,
      nom: cle,
      definition: '',
      ordre,
      source,
      exemple_cinq: source === 'jugement' ? 'ce qui vaut cinq' : null,
      exemple_deux: source === 'jugement' ? 'ce qui vaut deux' : null,
      regle: { version: 1 as const, score_max: 5, elements: [] },
    }
  }

  it('pèse les mesures et le jugement selon le réglage', () => {
    const evaluation = construireEvaluation(
      ID,
      grilleMixte,
      MESURES,
      (regle) => ({ score: regle.score_max, max: regle.score_max }),
      {
        sous_notes: { structure: { score: 0, max: 5 }, conviction: { score: 0, max: 5 } },
        hors_grille: [],
      },
      { mesure: 0.65, jugement: 0.35, noteMax: 30 },
    )
    expect(evaluation.note_mesure).toBe(1)
    expect(evaluation.note_jugement).toBe(0)
    expect(evaluation.note_totale).toBe(19.5)
  })

  // Zero says the person did badly. A judged axis nobody answered on was not measured at all.
  it('laisse de côté un axe jugé sans réponse, au lieu de le noter zéro', () => {
    const evaluation = construireEvaluation(
      ID,
      grilleMixte,
      MESURES,
      (regle) => ({ score: regle.score_max, max: regle.score_max }),
      { sous_notes: {}, hors_grille: [] },
    )
    expect(Object.keys(evaluation.sous_notes)).toEqual(['debit', 'bequilles'])
    expect(evaluation.note_jugement).toBeNull()
    expect(evaluation.note_totale).toBe(30)
    // Out of 30, never out of the ten points left in sous_notes: « 30 sur 10 » otherwise.
    expect(evaluation.note_max).toBe(30)
  })

  it('écrit le maximum de la note avec elle, et aucun sans grille', () => {
    const noter = (regle: { score_max: number }) => ({ score: 0, max: regle.score_max })
    const avec = construireEvaluation(ID, grilleMixte, MESURES, noter, null, {
      mesure: 0.65,
      jugement: 0.35,
      noteMax: 20,
    })
    expect(avec.note_max).toBe(20)
    expect(construireEvaluation(ID, null, MESURES, noter).note_max).toBeNull()
  })

  // Someone who says « euh » two hundred times is told, even when no criterion mentions it.
  it('garde ce que le modèle a remarqué hors de la grille, sans le compter', () => {
    const evaluation = construireEvaluation(
      ID,
      grilleMixte,
      MESURES,
      (regle) => ({ score: regle.score_max / 2, max: regle.score_max }),
      {
        sous_notes: { structure: { score: 5, max: 5 }, conviction: { score: 5, max: 5 } },
        hors_grille: [{ sujet: 'mots_bequilles', remarque: 'Tu dis « euh » très souvent.' }],
      },
    )
    expect(evaluation.hors_grille).toEqual([
      { sujet: 'mots_bequilles', remarque: 'Tu dis « euh » très souvent.' },
    ])
    expect(evaluation.note_totale).toBe(0.65 * 0.5 * 30 + 0.35 * 1 * 30)
  })
})

// The written feedback (2026-11-12): what worked, what to take again and one thing to try,
// quoted from the take. It rides with the evaluation and never holds a take back.
describe('le retour écrit', () => {
  const RETOUR: RetourEcrit = {
    version: 1,
    bilan: 'Tu as dit qui tu es en trois phrases claires.',
    forces: [
      {
        titre: 'Tu as tout posé dès la première phrase',
        citation: "Bonjour, je m'appelle Camille",
        t: 1.8,
        explication: 'On sait tout de suite qui parle.',
      },
    ],
    a_reprendre: [],
    levier: { titre: 'Finir ta phrase avant de reprendre', conseil: 'Tais-toi une seconde.' },
    modele: 'gpt-4.1',
    genere_le: '2026-11-12T10:00:00.000Z',
  }

  function avecPrise(faux: Faux, redacteur: Redacteur, delaiRetourEcritMs?: number) {
    const contextes: ContexteRetour[] = []
    const deps: DependancesAnalyse = {
      ...faux.deps,
      depot: {
        ...faux.deps.depot,
        lireSujet: async () => ({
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
        }),
      },
      transcripteur: { nom: 'faux', transcrire: async () => TRANSCRIPTION_PRISE },
      mesurer: () => MESURES_PRISE,
      redacteur: {
        nom: redacteur.nom,
        rediger: async (contexte) => {
          contextes.push(contexte)
          return redacteur.rediger(contexte)
        },
      },
      ...(delaiRetourEcritMs ? { delaiRetourEcritMs } : {}),
    }
    return { deps, contextes }
  }

  it("l'écrit avec l'évaluation, avant que le retour soit disponible", async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'etape' } })
    const { deps, contextes } = avecPrise(faux, { nom: 'faux', rediger: async () => RETOUR })
    expect(await analyserTentative(deps, ID, { log, dernierEssai: false })).toBe('analysee')
    expect(faux.ecrits.evaluation?.redaction).toEqual(RETOUR)
    expect(faux.journal.indexOf('ecriture')).toBeLessThan(
      faux.journal.indexOf('statut:retour_disponible'),
    )
    expect(contextes[0]?.sujet?.focus).toBe('ton débit')
    expect(contextes[0]?.type).toBe('etape')
  })

  it('termine la prise sans retour écrit quand le modèle tombe en panne', async () => {
    const faux = construireFaux()
    const { deps } = avecPrise(faux, {
      nom: 'faux',
      rediger: async () => {
        throw new Error('HTTP 500')
      },
    })
    expect(await analyserTentative(deps, ID, { log, dernierEssai: false })).toBe('analysee')
    expect(faux.ecrits.evaluation?.redaction).toBeNull()
    expect(faux.journal).toContain('statut:retour_disponible')
    expect(faux.journal).toContain('notification')
  })

  it("n'attend pas un modèle qui ne répond pas", async () => {
    const faux = construireFaux()
    const { deps } = avecPrise(
      faux,
      { nom: 'faux', rediger: () => new Promise<RetourEcrit | null>(() => undefined) },
      20,
    )
    expect(await analyserTentative(deps, ID, { log, dernierEssai: false })).toBe('analysee')
    expect(faux.ecrits.evaluation?.redaction).toBeNull()
    expect(faux.journal).toContain('statut:retour_disponible')
  })

  it("n'appelle personne pour une prise de quelques mots", async () => {
    const faux = construireFaux()
    const { deps, contextes } = avecPrise(faux, { nom: 'faux', rediger: async () => RETOUR })
    await analyserTentative(
      { ...deps, transcripteur: { nom: 'faux', transcrire: async () => TRANSCRIPTION } },
      ID,
      { log, dernierEssai: false },
    )
    expect(contextes).toHaveLength(0)
    expect(faux.ecrits.evaluation?.redaction).toBeNull()
  })

  it("n'écrit rien sans rédacteur, comme avant", async () => {
    const faux = construireFaux()
    await analyserTentative(faux.deps, ID, { log, dernierEssai: false })
    expect(faux.ecrits.evaluation?.redaction).toBeNull()
  })
})

describe("la note de l'analyse, pour un duel", () => {
  function avecJuge(faux: Faux, noterPrise: NonNullable<Juge['noterPrise']>, delai?: number) {
    const contextes: Parameters<NonNullable<Juge['noterPrise']>>[0][] = []
    const deps: DependancesAnalyse = {
      ...faux.deps,
      depot: {
        ...faux.deps.depot,
        lireSujet: async () => ({
          titre: null,
          consigne: null,
          focus: null,
          format: null,
          texte_a_lire: null,
          jeu: null,
          reponses: null,
          sujet_duel: "Faut-il toujours dire ce qu'on pense ?",
          sujet_arene: null,
          consigne_arene: null,
        }),
      },
      juge: {
        nom: 'faux',
        juger: async () => ({ sous_notes: {}, hors_grille: [] }),
        noterPrise: async (contexte) => {
          contextes.push(contexte)
          return noterPrise(contexte)
        },
      },
      ...(delai ? { delaiNoteAnalyseMs: delai } : {}),
    }
    return { deps, contextes }
  }

  it("écrit la note d'une prise de duel avec son évaluation, sur le sujet du duel", async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'duel' } })
    const { deps, contextes } = avecJuge(faux, async () => 72)
    expect(await analyserTentative(deps, ID, { log, dernierEssai: false })).toBe('analysee')
    expect(faux.ecrits.evaluation?.note_modele).toBe(72)
    expect(faux.ecrits.evaluation?.note_totale).toBeNull()
    expect(contextes[0]?.sujet).toBe("Faut-il toujours dire ce qu'on pense ?")
    expect(contextes[0]?.transcription.texte).toBe('bonjour')
  })

  it("n'en donne pas à une prise qui n'est pas un duel", async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'etape' } })
    const { deps, contextes } = avecJuge(faux, async () => 72)
    await analyserTentative(deps, ID, { log, dernierEssai: false })
    expect(contextes).toHaveLength(0)
    expect(faux.ecrits.evaluation?.note_modele).toBeNull()
  })

  it('termine la prise sans note quand le modèle tombe en panne', async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'duel' } })
    const { deps } = avecJuge(faux, async () => {
      throw new Error('HTTP 500')
    })
    expect(await analyserTentative(deps, ID, { log, dernierEssai: false })).toBe('analysee')
    expect(faux.ecrits.evaluation?.note_modele).toBeNull()
    expect(faux.journal).toContain('statut:retour_disponible')
  })

  it("n'attend pas un modèle qui ne répond pas", async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'duel' } })
    const { deps } = avecJuge(faux, () => new Promise<number | null>(() => undefined), 20)
    expect(await analyserTentative(deps, ID, { log, dernierEssai: false })).toBe('analysee')
    expect(faux.ecrits.evaluation?.note_modele).toBeNull()
  })

  it('ne demande rien sans juge, comme avant', async () => {
    const faux = construireFaux({ tentative: { ...tentative(), type: 'duel' } })
    await analyserTentative(faux.deps, ID, { log, dernierEssai: false })
    expect(faux.ecrits.evaluation?.note_modele).toBeNull()
  })
})
