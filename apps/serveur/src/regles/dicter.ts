// Rebecca dictates what she knows, and gets path rules back to approve (admin, /parcours).
//
// She says it the way she would to a colleague: « quelqu'un qui a le trac commence par la
// respiration », « s'il parle à plus de 170 mots par minute, il fait le défi du silence ». The model
// maps each sentence onto the one shape a rule can take, over her own bank of défis, and quotes the
// words it came from. Nothing is saved here: the admin shows the suggestions, she keeps or drops
// each one, and only then are they written, through the same table and checks as a rule built by
// hand. What no rule can express comes back quoted, so she sees what was not used.
import {
  BLOCAGES_ACCUEIL,
  CONTEXTES_ACCUEIL,
  LIBELLES_BLOCAGE,
  LIBELLES_CONTEXTE,
  LIBELLES_OBJECTIF,
  MESURES_REGLE,
  OBJECTIFS_ACCUEIL,
  PropositionRegleSchema,
  type MesureRegle,
  type PropositionRegle,
  type QuestionRegle,
} from '@leq/domaine'
import {
  appelerJson,
  redresserApostrophes,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from '../openai/client.js'

export const MODELE_DICTEE = MODELE_TEXTE

/** A défi of the bank, as the model needs to recognise it from how Rebecca names it. */
export interface DefiDictee {
  id: string
  cle: string
  ordre_acte: number
  titre_acte: string
  titre: string
  consigne: string
  focus: string | null
  competence: string
  obligatoire: boolean
}

/** What the model answers, before anything is checked. */
export interface PropositionsBrutes {
  propositions: unknown[]
  incompris: unknown[]
}

export interface Proposeur {
  proposer(texte: string, defis: readonly DefiDictee[]): Promise<PropositionsBrutes>
}

const VALEURS: Record<QuestionRegle, readonly string[]> = {
  contexte: CONTEXTES_ACCUEIL,
  blocage: BLOCAGES_ACCUEIL,
  objectif: OBJECTIFS_ACCUEIL,
}

const LIBELLES: Record<QuestionRegle, Readonly<Record<string, string>>> = {
  contexte: LIBELLES_CONTEXTE,
  blocage: LIBELLES_BLOCAGE,
  objectif: LIBELLES_OBJECTIF,
}

/** What each measure is, in the unit the rule stores, with the range a first take usually lands in. */
const MESURES: Record<MesureRegle, string> = {
  'debit.mots_par_minute': 'débit de parole, en mots par minute (souvent entre 110 et 190)',
  'debit.stabilite':
    'irrégularité du débit, coefficient de variation (0 = régulier, 0,3 = varie nettement)',
  'mots_bequilles.par_minute': 'mots béquilles (euh, du coup, en fait…) par minute (0 à 12)',
  'silences.tenus': "nombre de silences d'une seconde ou plus dans la prise (0 à 15)",
  'volume.ratio_chutes':
    'part des fins de phrase où la voix retombe, en fraction de 0 à 1 (0,4 = 40 %)',
  'hauteur.plage_demi_tons': 'étendue de la voix en demi-tons (moins de 6 = voix monotone)',
  'repetitions.total': 'nombre de mots répétés à la suite (0 à 10)',
  'phrases.longueur_moyenne_mots': 'longueur moyenne des phrases en mots (8 à 30)',
  temps_avant_demarrage_s: 'secondes avant le premier mot (0 à 10)',
}

export function consignesModele(defis: readonly DefiDictee[]): string {
  const banque = defis
    .map(
      (d) =>
        `- cle « ${d.cle} » · acte ${d.ordre_acte} (${d.titre_acte}) · « ${d.titre} » · ${
          d.obligatoire ? 'pour tout le monde' : 'réservé aux règles'
        }\n  consigne : ${d.consigne}${d.focus ? `\n  regarde : ${d.focus}` : ''}\n  compétence : ${d.competence}`,
    )
    .join('\n')
  const questions = (Object.keys(VALEURS) as QuestionRegle[])
    .map((q) => `- ${q} : ${VALEURS[q].map((v) => `${v} (« ${LIBELLES[q][v] ?? v} »)`).join(', ')}`)
    .join('\n')
  const mesures = MESURES_REGLE.map((m) => `- ${m} : ${MESURES[m]}`).join('\n')

  return `Rebecca est coach en prise de parole. Elle explique à voix haute quels défis donner à quelles personnes dans une application d'entraînement. Ta tâche : transformer ce qu'elle a dit en règles de parcours, exactement dans la forme ci-dessous, sans rien ajouter qu'elle n'ait pas dit.

Une règle a une seule condition et un seul effet :
- condition « reponse » : la réponse que la personne a donnée à l'accueil, à une des trois questions ;
- condition « mesure » : un chiffre mesuré sur son premier enregistrement (le diagnostic), au-dessus ou en dessous d'un seuil ;
- effet « inclure » : le défi entre dans son parcours ;
- effet « avancer » : le défi entre dans son parcours et passe en tête de son acte (quand elle dit « commencer par », « en premier », « en priorité »).

Les questions de l'accueil et leurs réponses possibles (code, puis ce que la personne a lu) :
${questions}

Les mesures du diagnostic :
${mesures}

Les défis de sa banque :
${banque}

Comment faire :
- Une phrase qui vise plusieurs réponses ou plusieurs défis donne plusieurs règles.
- Retrouve le défi d'après son titre, sa consigne ou ce qu'il travaille. Si tu hésites entre deux défis, ou si aucun ne correspond, ne propose rien : cite la phrase dans « incompris ».
- Un seuil qu'elle donne en chiffres est repris tel quel, dans l'unité de la mesure (un pourcentage devient une fraction pour volume.ratio_chutes). Si elle dit « parle trop vite » sans chiffre, choisis un seuil raisonnable d'après les plages indiquées.
- Quand elle dit qu'un défi n'est que pour certaines personnes, propose toujours la ou les règles qui le donnent à ces personnes (une règle par réponse ou par mesure qui les désigne). S'il est aujourd'hui « pour tout le monde », ajoute en plus une proposition de type « reserver » pour ce défi. Une proposition « reserver » ne vient jamais seule : sans règle, plus personne ne recevrait le défi.
- Une règle ne peut ni retirer un défi, ni changer l'ordre des actes, ni changer un seuil de réussite, ni dépendre de deux conditions à la fois. Ce qu'elle dit dans ce sens, et tout ce qui n'est pas une règle, va dans « incompris ».
- « citation » et chaque entrée de « incompris » reprennent ses mots exacts, tirés du texte, sans les reformuler.
- N'invente aucune règle qu'elle n'a pas exprimée.`
}

const NULLABLE = (type: string, valeurs?: readonly string[]) =>
  valeurs ? { type: [type, 'null'], enum: [...valeurs, null] } : { type: [type, 'null'] }

export const SCHEMA_PROPOSITIONS = {
  type: 'object',
  additionalProperties: false,
  required: ['propositions', 'incompris'],
  properties: {
    propositions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'type',
          'defi_cle',
          'source',
          'question',
          'valeur',
          'mesure',
          'comparaison',
          'seuil',
          'effet',
          'citation',
        ],
        properties: {
          type: { type: 'string', enum: ['regle', 'reserver'] },
          defi_cle: { type: 'string' },
          source: NULLABLE('string', ['reponse', 'mesure']),
          question: NULLABLE('string', ['contexte', 'blocage', 'objectif']),
          valeur: NULLABLE('string'),
          mesure: NULLABLE('string', MESURES_REGLE),
          comparaison: NULLABLE('string', ['au_dessus', 'en_dessous']),
          seuil: NULLABLE('number'),
          effet: NULLABLE('string', ['inclure', 'avancer']),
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

export class ProposeurOpenAI implements Proposeur {
  constructor(private readonly config: ConfigOpenAI) {}

  async proposer(texte: string, defis: readonly DefiDictee[]): Promise<PropositionsBrutes> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE_DICTEE,
        temperature: 0,
        messages: [
          { role: 'system', content: consignesModele(defis) },
          { role: 'user', content: texte },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'propositions', strict: true, schema: SCHEMA_PROPOSITIONS },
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
 * The model's answer, checked against the bank and the rule contract. Anything that does not fit
 * is dropped rather than shown: a suggestion Rebecca approves must be one the database accepts.
 */
export function lirePropositions(
  brut: PropositionsBrutes,
  defis: readonly DefiDictee[],
): { propositions: PropositionRegle[]; incompris: string[] } {
  const parCle = new Map(defis.map((d) => [d.cle, d]))
  const vues = new Set<string>()
  const propositions: PropositionRegle[] = []

  for (const element of brut.propositions) {
    if (typeof element !== 'object' || element === null) continue
    const p = element as Record<string, unknown>
    const defi = typeof p.defi_cle === 'string' ? parCle.get(p.defi_cle) : undefined
    if (!defi) continue
    const citation = typeof p.citation === 'string' ? redresserApostrophes(p.citation.trim()) : ''

    let candidat: unknown
    if (p.type === 'reserver') {
      if (!defi.obligatoire) continue
      candidat = { type: 'reserver', defi_id: defi.id, citation }
    } else if (p.source === 'reponse') {
      const question = p.question as QuestionRegle
      if (!(question in VALEURS) || !VALEURS[question].includes(p.valeur as string)) continue
      candidat = {
        type: 'regle',
        citation,
        regle: {
          defi_id: defi.id,
          source: 'reponse',
          question,
          valeur: p.valeur,
          mesure: null,
          comparaison: null,
          seuil: null,
          effet: p.effet,
          actif: true,
        },
      }
    } else if (p.source === 'mesure') {
      candidat = {
        type: 'regle',
        citation,
        regle: {
          defi_id: defi.id,
          source: 'mesure',
          question: null,
          valeur: null,
          mesure: p.mesure,
          comparaison: p.comparaison,
          seuil: p.seuil,
          effet: p.effet,
          actif: true,
        },
      }
    }
    const lu = PropositionRegleSchema.safeParse(candidat)
    if (!lu.success) continue
    const cle = JSON.stringify(
      lu.data.type === 'regle' ? lu.data.regle : { reserver: lu.data.defi_id },
    )
    if (vues.has(cle)) continue
    vues.add(cle)
    propositions.push(lu.data)
  }

  const incompris = brut.incompris
    .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
    .map((x) => redresserApostrophes(x.trim()))
  return { propositions, incompris }
}

/** `app_metadata.role` of a JWT, read without checking it: the caller checks it first. */
export function roleDuJeton(jeton: string): string | null {
  try {
    const charge = JSON.parse(
      Buffer.from(jeton.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ) as {
      app_metadata?: { role?: unknown }
    }
    return typeof charge.app_metadata?.role === 'string' ? charge.app_metadata.role : null
  } catch {
    return null
  }
}
