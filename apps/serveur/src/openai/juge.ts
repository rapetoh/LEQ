// The two judged axes of the note, and what fell outside the grid.
//
// The model scores against Rebecca's reference and nothing else: each judged axis comes with
// her two worked examples, one that is worth five and one that is worth two, and the model is
// told to place the take between them. That is what keeps the same take scoring the same twice.
//
// It also reads the whole transcript and says what it noticed that no axis covers. That never
// enters the note, it reaches the person, and it is kept so the grid can grow from what the
// application actually hears.
import type { Mesures } from '../contrat.js'
import type { CritereGrille } from '../db.js'
import type { Juge, Jugement } from '../jobs/analyserTentative.js'
import {
  appelerJson,
  contientFormuleInterdite,
  contientVocabulaireInterne,
  REGLES_ECRITURE,
  REGLES_RETOUR,
  typographier,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from './client.js'

const MODELE = MODELE_TEXTE

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
}

export class JugeOpenAI implements Juge {
  readonly nom = `openai:${MODELE}`

  constructor(private readonly config: ConfigOpenAI) {}

  noterPrise(contexte: {
    sujet: string | null
    transcription: { texte: string }
    mesures: Mesures
  }): Promise<number | null> {
    return noterPriseDuel(this.config, contexte)
  }

  async juger(contexte: {
    transcription: { texte: string }
    mesures: Mesures
    criteres: readonly CritereGrille[]
    criteresCouverts: readonly string[]
  }): Promise<Jugement> {
    if (contexte.transcription.texte.trim() === '') {
      return { sous_notes: {}, hors_grille: [] }
    }
    const axes = contexte.criteres
      .map(
        (c) => `Axe « ${c.cle} » (${c.nom}), noté de 0 à ${scoreMax(c)} :
${c.definition}
Ce qui vaut ${scoreMax(c)} : ${c.exemple_cinq ?? '(aucun exemple)'}
Ce qui vaut ${Math.round(scoreMax(c) * 0.4)} : ${c.exemple_deux ?? '(aucun exemple)'}`,
      )
      .join('\n\n')

    const systeme = `Tu notes une prise de parole d'entraînement à l'oral, à partir de sa transcription écrite uniquement. Tu n'as pas entendu la voix : tout ce qui concerne le débit, les silences, les mots béquilles, l'énergie de la voix est mesuré ailleurs et n'est pas ton travail.

Tu notes ces axes, chacun contre les deux exemples de référence donnés, en plaçant la prise entre eux. Tu ne notes pas contre ta propre idée d'un bon orateur.

${axes}

Ensuite tu relèves, en une phrase chacune et au plus trois, les choses que tu as remarquées dans le texte et qu'aucun de ces axes ne couvre : ${contexte.criteresCouverts.join(', ')}. Chaque remarque est adressée à la personne, en tutoiement, et dit un fait précis tiré du texte. Si tu n'as rien remarqué, la liste est vide.

${REGLES_ECRITURE}
${REGLES_RETOUR}`

    const proprietes: Record<string, unknown> = {}
    for (const c of contexte.criteres) {
      proprietes[c.cle] = { type: 'number', minimum: 0, maximum: scoreMax(c) }
    }

    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systeme },
          { role: 'user', content: contexte.transcription.texte },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'jugement',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['notes', 'hors_grille'],
              properties: {
                notes: {
                  type: 'object',
                  additionalProperties: false,
                  required: Object.keys(proprietes),
                  properties: proprietes,
                },
                hors_grille: {
                  type: 'array',
                  maxItems: 3,
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['sujet', 'remarque'],
                    properties: {
                      sujet: { type: 'string' },
                      remarque: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      60_000,
    )
    const brut = lu.choices?.[0]?.message?.content ?? '{}'
    const reponse = JSON.parse(brut) as {
      notes?: Record<string, unknown>
      hors_grille?: Array<{ sujet?: unknown; remarque?: unknown }>
    }
    const sous_notes: Jugement['sous_notes'] = {}
    for (const c of contexte.criteres) {
      const valeur = reponse.notes?.[c.cle]
      if (typeof valeur !== 'number' || !Number.isFinite(valeur)) continue
      sous_notes[c.cle] = {
        score: Math.min(scoreMax(c), Math.max(0, Math.round(valeur * 2) / 2)),
        max: scoreMax(c),
      }
    }
    const hors_grille = (reponse.hors_grille ?? [])
      .filter(
        (o): o is { sujet: string; remarque: string } =>
          typeof o.sujet === 'string' && typeof o.remarque === 'string' && o.remarque.trim() !== '',
      )
      .map((o) => ({
        sujet: normaliserSujet(o.sujet),
        remarque: typographier(o.remarque.trim()),
      }))
      // These sentences reach the feedback screen in Bulle's own card, set in the app's
      // typography. One that still carries a shape docs/STRINGS.md bans, a word of ours or a
      // « Je » is dropped rather than shown: the list is optional, at most three.
      .filter(
        (o) => !contientFormuleInterdite(o.remarque) && !contientVocabulaireInterne(o.remarque),
      )
    return { sous_notes, hors_grille }
  }
}

/**
 * What the analysis reads of the delivery, for its own score of a duel take: the measures the
 * machine heard, never a guess from the text. A value the take did not produce is left out.
 */
export function lignesMesures(m: Mesures): string {
  const ligne = (libelle: string, valeur: number | null | undefined, unite: string) =>
    typeof valeur === 'number' && Number.isFinite(valeur)
      ? `- ${libelle} : ${Math.round(valeur * 10) / 10} ${unite}`
      : null
  return [
    ligne('Durée de parole', m.duree_parole_s, 's'),
    ligne('Débit', m.debit?.mots_par_minute, 'mots par minute'),
    ligne('Mots béquilles', m.mots_bequilles?.par_minute, 'par minute'),
    ligne('Silences tenus', m.silences?.tenus_par_minute, 'par minute'),
    ligne('Hésitations', m.silences?.hesitations_par_minute, 'par minute'),
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * The analysis' own score of a duel take, out of 100, without Rebecca's grid (2026-12-27). Two
 * people answer the same subject, each take is scored on its own with the same reading, and the
 * higher score wins the duel while the grid cannot decide (`cloturer_duel`). The reading is the
 * one a coach gives an answer to a question: does it answer, does it argue, is it built, is it
 * said well. Temperature 0, so the same take scores the same twice.
 */
export async function noterPriseDuel(
  config: ConfigOpenAI,
  contexte: { sujet: string | null; transcription: { texte: string }; mesures: Mesures },
): Promise<number | null> {
  const texte = contexte.transcription.texte.trim()
  if (texte === '') return 0
  const systeme = `Tu notes une réponse orale à un duel d'entraînement à la prise de parole. Deux personnes répondent chacune de leur côté au même sujet ; chaque réponse est notée seule, de la même façon, et la meilleure note gagne. Tu reçois le sujet, la transcription écrite de la réponse et ce que la machine a mesuré de la voix.

Donne une note entière de 0 à 100, selon ces quatre points :
- Répondre au sujet (30 points) : une position claire sur la question posée, tenue jusqu'au bout.
- Argumenter (30 points) : des raisons, au moins un exemple concret ou vécu, une idée développée plutôt qu'énumérée.
- Construire (20 points) : une entrée en matière, un développement, une fin qui conclut.
- Dire (20 points) : des phrases complètes et précises, un débit posé, peu de mots béquilles, des silences tenus plutôt que des hésitations, d'après les mesures.

Repères : 90 et plus, une réponse qu'un coach citerait en exemple ; autour de 65, une réponse correcte et claire, sans relief ; autour de 40, une réponse qui effleure le sujet ou ne s'appuie sur rien ; 15 et moins, presque rien de dit, ou rien sur le sujet. Une réponse courte mais juste vaut plus qu'une réponse longue qui tourne autour.

Tu notes ce qui a été dit, jamais la personne. Tu ne notes pas l'orthographe : c'est une transcription de l'oral.`
  const utilisateur = `Sujet du duel : ${contexte.sujet ?? '(non précisé)'}

Mesures de la voix :
${lignesMesures(contexte.mesures) || '(aucune)'}

Transcription de la réponse :
${texte}`
  const lu = await appelerJson<ReponseChat>(
    config,
    '/v1/chat/completions',
    {
      model: MODELE,
      temperature: 0,
      messages: [
        { role: 'system', content: systeme },
        { role: 'user', content: utilisateur },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'note_duel',
          strict: true,
          schema: {
            type: 'object',
            additionalProperties: false,
            required: ['note'],
            properties: { note: { type: 'integer', minimum: 0, maximum: 100 } },
          },
        },
      },
    },
    40_000,
  )
  return lireNoteDuel(lu.choices?.[0]?.message?.content)
}

/** The score out of the model's answer, held between 0 and 100; null when there is none. */
export function lireNoteDuel(brut: string | null | undefined): number | null {
  try {
    const valeur = (JSON.parse(brut ?? '{}') as { note?: unknown }).note
    if (typeof valeur !== 'number' || !Number.isFinite(valeur)) return null
    return Math.min(100, Math.max(0, Math.round(valeur)))
  } catch {
    return null
  }
}

function scoreMax(c: CritereGrille): number {
  return c.regle.score_max > 0 ? c.regle.score_max : 5
}

/** The same remark under the same handle across takes, so the gaps in the grid can be counted. */
function normaliserSujet(sujet: string): string {
  return sujet
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
}
