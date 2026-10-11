// Rebecca describes exercises out loud, and gets drafts back to correct (admin, /exercices).
//
// She says it the way she would in a session: « pour ceux qui mangent leurs fins de phrase, je
// leur fais lire cinq phrases en appuyant la dernière syllabe ». The model turns each exercise
// she describes into the shape the bank stores, files it under one of her compétences, and
// quotes the words it came from. Nothing is saved here: the admin shows each draft as a form she
// edits, keeps or drops, and only then writes it. What is not an exercise comes back quoted.
import { PropositionExerciceSchema, type PropositionExercice } from '@leq/domaine'
import { appelerJson, redresserApostrophes, type ConfigOpenAI } from '../openai/client.js'
import { MODELE_DICTEE } from '../regles/dicter.js'

/** What the model needs to file an exercise and not repeat one: the bank as it stands. */
export interface ContexteExercices {
  /** Each compétence of the bank, with the titles of the active défis that train it. */
  competences: Array<{ competence: string; defis: string[] }>
  exercices: Array<{ titre: string; consigne: string; competence: string }>
}

export interface PropositionsBrutes {
  propositions: unknown[]
  incompris: unknown[]
}

export interface ProposeurExercices {
  proposer(texte: string, contexte: ContexteExercices): Promise<PropositionsBrutes>
}

export const DUREE_PAR_DEFAUT_S = 30

export function consignesExercices(contexte: ContexteExercices): string {
  const competences = contexte.competences
    .map(
      (c) =>
        `- ${c.competence}${c.defis.length > 0 ? ` : ${c.defis.map((t) => `« ${t} »`).join(', ')}` : ''}`,
    )
    .join('\n')
  const exercices =
    contexte.exercices.length === 0
      ? '(aucun)'
      : contexte.exercices
          .map((e) => `- « ${e.titre} » (${e.competence}) : ${e.consigne}`)
          .join('\n')

  return `Rebecca est coach en prise de parole. Elle décrit à voix haute des exercices courts pour une application d'entraînement. Un exercice est proposé à quelqu'un qui a échoué deux fois au même défi : la personne le fait à voix haute pendant sa durée, puis retente le défi. L'application propose l'exercice dont la compétence est celle du défi.

Ta tâche : transformer ce qu'elle a dit en exercices, sans rien ajouter qu'elle n'ait pas dit.

Un exercice a :
- un titre court, de deux à six mots, qui nomme ce qu'on fait (« Trois phrases lentes », « Compter le silence ») ;
- une consigne : une à trois phrases à l'impératif, en tutoiement, qui disent exactement quoi faire pendant l'exercice. Reprends ses mots autant que possible ; reformule seulement pour t'adresser à la personne qui s'entraîne. Si elle donne l'idée sans les détails (combien de phrases, sur quel sujet), complète avec le plus simple, sans changer son idée ;
- une durée en secondes : celle qu'elle donne, sinon ${DUREE_PAR_DEFAUT_S} ; entre 10 et 300 ;
- une compétence : celle de la liste ci-dessous qui correspond à ce que l'exercice travaille, écrite exactement comme dans la liste. Si elle nomme une compétence absente de la liste, reprends son mot, avec une majuscule ;
- une citation : ses mots exacts, tirés du texte, d'où vient l'exercice.

Les compétences de sa banque, et les défis qui les travaillent :
${competences}

Les exercices qui existent déjà :
${exercices}

Comment faire :
- Un exercice par exercice qu'elle décrit. Si elle en décrit plusieurs, propose-les tous.
- Ne propose pas un exercice qui fait la même chose qu'un exercice existant.
- Si elle dit seulement qu'il faudrait un exercice sur un point, sans dire ce qu'on y fait, n'invente rien : cite la phrase dans « incompris ».
- Tout ce qui n'est pas un exercice va dans « incompris », avec ses mots exacts.
- « citation » et chaque entrée de « incompris » reprennent ses mots exacts, sans les reformuler.

Écriture : français simple, tutoiement. Pas de tiret cadratin ni demi-cadratin, pas de point d'exclamation, pas de phrase qui affirme une chose puis nie son contraire (« X, pas Y »). Typographie française : espace avant « : », guillemets « » avec espaces.`
}

export const SCHEMA_EXERCICES = {
  type: 'object',
  additionalProperties: false,
  required: ['propositions', 'incompris'],
  properties: {
    propositions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['titre', 'consigne', 'duree_s', 'competence', 'citation'],
        properties: {
          titre: { type: 'string' },
          consigne: { type: 'string' },
          duree_s: { type: 'integer' },
          competence: { type: 'string' },
          citation: { type: 'string' },
        },
      },
    },
    incompris: { type: 'array', items: { type: 'string' } },
  },
} as const

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
}

export class ProposeurExercicesOpenAI implements ProposeurExercices {
  constructor(private readonly config: ConfigOpenAI) {}

  async proposer(texte: string, contexte: ContexteExercices): Promise<PropositionsBrutes> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE_DICTEE,
        temperature: 0,
        messages: [
          { role: 'system', content: consignesExercices(contexte) },
          { role: 'user', content: texte },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'exercices', strict: true, schema: SCHEMA_EXERCICES },
        },
      },
      90_000,
    )
    const brut = JSON.parse(
      lu.choices?.[0]?.message?.content ?? '{}',
    ) as Partial<PropositionsBrutes>
    return { propositions: brut.propositions ?? [], incompris: brut.incompris ?? [] }
  }
}

/**
 * The French a person reads, set the way the rest of the app sets it: straight apostrophes, no
 * dash, no exclamation mark, a no-break space before « : » and a narrow one before « ? » and
 * « ; » and inside guillemets. The model is told all of it and forgets some of it.
 */
export function typographier(texte: string): string {
  return redresserApostrophes(texte)
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/[ \u00a0\u202f]*!/g, '.')
    .replace(/[   ]*:/g, ' :')
    .replace(/[   ]*([?;])/g, ' $1')
    .replace(/«[   ]*/g, '« ')
    .replace(/[   ]*»/g, ' »')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

const sansAccents = (texte: string) =>
  texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * The model's answer, made into drafts the bank accepts. A compétence written slightly
 * differently from one of hers (« debit » for « Débit ») is set back to hers, since the match
 * with the défis is on the exact word; a new one keeps her word with a capital.
 */
export function lireExercices(
  brut: PropositionsBrutes,
  contexte: ContexteExercices,
): { propositions: PropositionExercice[]; incompris: string[] } {
  const connues = new Map(
    [
      ...contexte.competences.map((c) => c.competence),
      ...contexte.exercices.map((e) => e.competence),
    ].map((c) => [sansAccents(c), c]),
  )
  const titresPris = new Set(contexte.exercices.map((e) => sansAccents(e.titre)))
  const propositions: PropositionExercice[] = []

  for (const element of brut.propositions) {
    if (typeof element !== 'object' || element === null) continue
    const p = element as Record<string, unknown>
    const brute = typeof p.competence === 'string' ? p.competence.trim() : ''
    const competence =
      connues.get(sansAccents(brute)) ??
      (brute === '' ? '' : brute.charAt(0).toLocaleUpperCase('fr-FR') + brute.slice(1))
    const duree = typeof p.duree_s === 'number' ? Math.round(p.duree_s) : DUREE_PAR_DEFAUT_S
    const lu = PropositionExerciceSchema.safeParse({
      titre: typeof p.titre === 'string' ? typographier(p.titre).replace(/\.$/, '') : '',
      consigne: typeof p.consigne === 'string' ? typographier(p.consigne) : '',
      duree_s: Math.min(300, Math.max(10, duree)),
      competence,
      citation: typeof p.citation === 'string' ? redresserApostrophes(p.citation.trim()) : '',
    })
    if (!lu.success) continue
    const titre = sansAccents(lu.data.titre)
    if (titresPris.has(titre)) continue
    titresPris.add(titre)
    propositions.push(lu.data)
  }

  const incompris = brut.incompris
    .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
    .map((x) => redresserApostrophes(x.trim()))
  return { propositions, incompris }
}
