// Rebecca describes a challenge or a game out loud, and gets a complete draft back to check
// (admin, Défis, « Dicter un défi »).
//
// She says it the way she would to a colleague: « un jeu où on attrape les mots de liaison et on
// laisse tomber les euh, pour l'acte 1 ». The model turns it into one challenge in the bank's
// shape and writes the content she only sketched (the words, the sentences, the pieces), in her
// theme. What it cannot decide without her (the act, whether people speak or play) is left empty,
// and the server turns each gap into a question she answers; her answers come back with the draft
// and the model completes it without touching the rest. Nothing is saved here: the admin shows the
// draft as the app will show it, and creates it only once the regular checks accept it.
import {
  BrouillonDefiSchema,
  JeuSchema,
  MECANIQUES_JEU,
  QUESTIONS_BROUILLON_DEFI,
  type BrouillonDefi,
  type MecaniqueJeu,
} from '@leq/domaine'
import {
  appelerJson,
  redresserApostrophes,
  REGLES_ECRITURE,
  typographier,
  type ConfigOpenAI,
} from '../openai/client.js'
import { MODELE_DICTEE } from '../regles/dicter.js'

/** What the model needs to place a challenge and not repeat one: the bank as it stands. */
export interface ContexteDefi {
  /** The acts in order; `numero` is the number people read, `ordre` the act's identity. */
  actes: Array<{
    ordre: number
    numero: number
    titre: string
    sous_titre: string | null
    defis: Array<{ titre: string; format: string }>
  }>
  competences: string[]
  points_par_defi: number
  seuil_reussite_defaut: number
  mots_bequilles: string[]
}

export interface EntreeDefi {
  texte: string
  /** The draft being completed, when she answers its questions. */
  brouillon: BrouillonDefi | null
}

export interface RedacteurDefi {
  rediger(entree: EntreeDefi, contexte: ContexteDefi): Promise<Record<string, unknown>>
}

/** A recording cap per format when she says nothing about it; a game sets its own length. */
export const DUREE_PAR_FORMAT = { standard: 120, texte: 180, long: 300, jeu: 60 } as const
const PREPARATION_PAR_DEFAUT_S = 120
const LECTURE_PAR_DEFAUT_S = 60

const MECANIQUES: Record<MecaniqueJeu, string> = {
  mots_tombants:
    "« Les mots qui tombent » : des mots tombent à l'écran, la personne touche ceux qu'un bon orateur emploie (connecteurs, verbes précis, ce qui fait avancer une phrase) et laisse tomber les mots béquilles ; un mot béquille touché coûte une vie. Contenu : `bons` (au moins 8 mots ou locutions courtes), `pieges` (au moins 4, pris dans la liste des mots béquilles), `vies` (3), `duree_s` (45), `min_attrapes` (10).",
  phrase_a_trou:
    "« La phrase à trou » : une phrase avec un trou, la personne choisit le mot qui convient. Contenu : `questions` (4 à 6, chacune avec `phrase` contenant ___ à la place du trou, `choix` de 3 mots, `bonne` l'index du bon choix, `explication` une phrase qui dit pourquoi ce mot), `min_bonnes` (le nombre de bonnes réponses pour gagner, environ deux tiers), `secondes_par_question` (15).",
  bon_ordre:
    "« Le bon ordre » : les morceaux d'un court discours mélangés, la personne les remet dans l'ordre. Contenu : `situation` (une ligne : ce qu'est ce discours), `morceaux` (4 ou 5 dans le bon ordre, chacun avec `role`, comme « L'accroche », « L'argument », « L'exemple », « La conclusion », et `texte`, une phrase), `max_erreurs` (2).",
  sans_euh:
    "« Sans euh » : la personne parle sur un sujet tiré au sort, chaque mot béquille entendu par l'analyse coûte une vie. Contenu : `sujets` (3 à 5 sujets courts, formulés comme une question ou un thème), `duree_s` (45), `vies` (3).",
  mots_imposes:
    '« Mots imposés » : un sujet et trois mots tirés au sort, la personne parle en glissant les trois mots. Contenu : `series` (3 séries, chacune avec `sujet` et `mots`, exactement 3 mots), `duree_s` (45).',
}

export function consignesDefi(contexte: ContexteDefi, brouillon: BrouillonDefi | null): string {
  const actes = contexte.actes
    .map(
      (a) =>
        `- acte ${a.numero} : « ${a.titre} »${a.sous_titre ? ` (${a.sous_titre})` : ''}${
          a.defis.length > 0
            ? `\n  défis : ${a.defis.map((d) => `« ${d.titre} » (${d.format})`).join(', ')}`
            : ''
        }`,
    )
    .join('\n')
  const mecaniques = MECANIQUES_JEU.map((m) => `- ${m} : ${MECANIQUES[m]}`).join('\n')
  const suite = brouillon
    ? `\n\nTu complètes un brouillon déjà commencé. Le voici :\n${JSON.stringify(brouillon)}\nSes nouveaux mots répondent aux questions laissées ouvertes ou demandent un changement. Renvoie le brouillon entier mis à jour : garde tel quel tout ce qu'elle ne demande pas de changer.`
    : ''

  return `Rebecca est coach en prise de parole. Elle décrit à voix haute un défi à ajouter au parcours d'une application d'entraînement. Ta tâche : en faire un seul défi complet, dans la forme ci-dessous.

Un défi est de l'un de ces formats :
- standard : la personne lit une consigne, puis parle (2 min par défaut) ;
- texte : la personne lit un texte à voix haute, puis le défend (il faut \`texte_a_lire\`) ;
- long : la personne prépare (\`duree_preparation_s\`), puis parle longtemps (5 min par défaut) ;
- jeu : un mini-jeu, avec l'une de ces mécaniques et son contenu :
${mecaniques}

Les actes du parcours, et les défis qu'ils contiennent :
${actes}

Les compétences de la banque : ${contexte.competences.join(', ')}.
Les mots béquilles : ${contexte.mots_bequilles.join(', ')}.

Comment remplir chaque champ :
- \`format\` : celui qu'elle décrit. Si elle parle d'un jeu, \`jeu\` ; si on ne peut pas savoir si la personne parle ou joue, null.
- \`acte\` : le numéro de l'acte qu'elle nomme, par son numéro ou par son titre. Si elle ne nomme aucun acte, null : c'est à elle de le choisir, même quand le sujet semble aller avec un acte.
- \`titre\` : deux à six mots qui nomment ce qu'on fait, dans le ton des défis existants.
- \`consigne\` : ce que la personne lit avant de commencer, à l'impératif, en tutoiement, une à trois phrases. Reprends ses mots autant que possible. Pour un jeu, une phrase qui invite à jouer, sans répéter la règle.
- \`focus\` : pour un défi où l'on parle, ce que le retour regardera, en quelques mots (« tes silences », « ton débit ») ; null pour un jeu.
- \`texte_a_lire\` et \`duree_lecture_s\` : seulement pour le format texte.
- \`duree_preparation_s\` : seulement pour le format long.
- \`duree_max_s\` : la durée qu'elle donne, en secondes ; sinon null.
- \`points\` et \`seuil_reussite\` : seulement si elle les donne ; sinon null.
- \`competence\` : celle de la liste qui correspond à ce que le défi travaille, écrite exactement comme dans la liste ; si elle en nomme une autre, son mot avec une majuscule.
- \`jeu\` : pour un jeu, la mécanique et tout son contenu, écrit dans le thème qu'elle donne, en français simple ; les champs qui ne servent pas à cette mécanique restent null. Pour un autre format, null.
- \`incompris\` : ses phrases qui ne servent pas à ce défi, avec ses mots exacts.

Le contenu d'un jeu est lu par des personnes qui apprennent à bien parler : il doit être irréprochable.
- Chaque phrase, une fois complétée par la bonne réponse, est du français correct, accords, modes et élisions compris (« bien qu'il pleuve », jamais « bien que il pleuvait »). Si la bonne réponse se termine par « que » ou « de », la suite commence par une consonne.
- Les mauvais choix d'une phrase à trou sont plausibles mais clairement faux dans cette phrase précise ; un seul choix convient.
- Les morceaux du bon ordre forment, dans l'ordre, un discours qui se tient, et un seul ordre est logique.
- Les mots à attraper sont des mots ou locutions qu'un bon orateur emploie vraiment ; aucun n'est un mot béquille.

N'invente ni acte, ni format quand elle ne les donne pas et qu'on ne peut pas les déduire : laisse null, on lui posera la question. Tout le reste, complète-le toi-même avec ce qui sert le mieux son idée.

${REGLES_ECRITURE}${suite}`
}

const N = (type: string) => ({ type: [type, 'null'] })
const NT = { type: ['array', 'null'], items: { type: 'string' } }

export const SCHEMA_DEFI = {
  type: 'object',
  additionalProperties: false,
  required: [
    'format',
    'acte',
    'titre',
    'consigne',
    'focus',
    'texte_a_lire',
    'duree_lecture_s',
    'duree_preparation_s',
    'duree_max_s',
    'points',
    'competence',
    'seuil_reussite',
    'jeu',
    'incompris',
  ],
  properties: {
    format: { type: ['string', 'null'], enum: ['standard', 'texte', 'long', 'jeu', null] },
    acte: N('integer'),
    titre: N('string'),
    consigne: N('string'),
    focus: N('string'),
    texte_a_lire: N('string'),
    duree_lecture_s: N('integer'),
    duree_preparation_s: N('integer'),
    duree_max_s: N('integer'),
    points: N('integer'),
    competence: N('string'),
    seuil_reussite: N('number'),
    jeu: {
      type: ['object', 'null'],
      additionalProperties: false,
      required: [
        'mecanique',
        'bons',
        'pieges',
        'vies',
        'duree_s',
        'min_attrapes',
        'questions',
        'min_bonnes',
        'secondes_par_question',
        'situation',
        'morceaux',
        'max_erreurs',
        'sujets',
        'series',
      ],
      properties: {
        mecanique: { type: 'string', enum: [...MECANIQUES_JEU] },
        bons: NT,
        pieges: NT,
        vies: N('integer'),
        duree_s: N('integer'),
        min_attrapes: N('integer'),
        questions: {
          type: ['array', 'null'],
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['phrase', 'choix', 'bonne', 'explication'],
            properties: {
              phrase: { type: 'string' },
              choix: { type: 'array', items: { type: 'string' } },
              bonne: { type: 'integer' },
              explication: { type: 'string' },
            },
          },
        },
        min_bonnes: N('integer'),
        secondes_par_question: N('integer'),
        situation: N('string'),
        morceaux: {
          type: ['array', 'null'],
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['role', 'texte'],
            properties: { role: { type: 'string' }, texte: { type: 'string' } },
          },
        },
        max_erreurs: N('integer'),
        sujets: NT,
        series: {
          type: ['array', 'null'],
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['sujet', 'mots'],
            properties: {
              sujet: { type: 'string' },
              mots: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      },
    },
    incompris: { type: 'array', items: { type: 'string' } },
  },
} as const

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
}

export class RedacteurDefiOpenAI implements RedacteurDefi {
  constructor(private readonly config: ConfigOpenAI) {}

  async rediger(entree: EntreeDefi, contexte: ContexteDefi): Promise<Record<string, unknown>> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE_DICTEE,
        temperature: 0.4,
        messages: [
          { role: 'system', content: consignesDefi(contexte, entree.brouillon) },
          { role: 'user', content: entree.texte },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'defi', strict: true, schema: SCHEMA_DEFI },
        },
      },
      120_000,
    )
    return JSON.parse(lu.choices?.[0]?.message?.content ?? '{}') as Record<string, unknown>
  }
}

const texte = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const propre = typographier(v)
  return propre === '' ? null : propre
}
const entier = (v: unknown, min = 1): number | null =>
  typeof v === 'number' && Number.isFinite(v) && Math.round(v) >= min ? Math.round(v) : null
const liste = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(texte).filter((x): x is string => x !== null) : []

const sansAccents = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * The game for its mechanic, with the domain's defaults where the model left a number out. It may
 * still be incomplete (too few words, a sentence without its gap): the admin says what it lacks.
 */
export function lireJeu(brut: Record<string, unknown>): Record<string, unknown> | null {
  const mecanique = brut.mecanique
  if (typeof mecanique !== 'string' || !(MECANIQUES_JEU as readonly string[]).includes(mecanique))
    return null
  switch (mecanique as MecaniqueJeu) {
    case 'mots_tombants':
      return {
        version: 1,
        mecanique,
        bons: liste(brut.bons),
        pieges: liste(brut.pieges),
        vies: entier(brut.vies) ?? 3,
        duree_s: entier(brut.duree_s, 20) ?? 45,
        min_attrapes: entier(brut.min_attrapes) ?? 10,
      }
    case 'phrase_a_trou': {
      const questions = (Array.isArray(brut.questions) ? brut.questions : []).flatMap((q) => {
        if (typeof q !== 'object' || q === null) return []
        const r = q as Record<string, unknown>
        const choix = liste(r.choix)
        const bonne = typeof r.bonne === 'number' ? Math.round(r.bonne) : 0
        return [
          {
            phrase: (texte(r.phrase) ?? '').replace(/_{3,}/, '___'),
            choix,
            bonne: Math.min(Math.max(bonne, 0), Math.max(choix.length - 1, 0)),
            explication: texte(r.explication) ?? '',
          },
        ]
      })
      return {
        version: 1,
        mecanique,
        questions,
        min_bonnes: entier(brut.min_bonnes) ?? Math.max(1, Math.ceil((questions.length * 2) / 3)),
        secondes_par_question: entier(brut.secondes_par_question, 0) ?? 15,
      }
    }
    case 'bon_ordre':
      return {
        version: 1,
        mecanique,
        situation: texte(brut.situation) ?? '',
        morceaux: (Array.isArray(brut.morceaux) ? brut.morceaux : []).flatMap((m) => {
          if (typeof m !== 'object' || m === null) return []
          const r = m as Record<string, unknown>
          return [{ role: texte(r.role) ?? '', texte: texte(r.texte) ?? '' }]
        }),
        max_erreurs: entier(brut.max_erreurs, 0) ?? 2,
      }
    case 'sans_euh':
      return {
        version: 1,
        mecanique,
        sujets: liste(brut.sujets),
        duree_s: entier(brut.duree_s, 20) ?? 45,
        vies: entier(brut.vies) ?? 3,
      }
    case 'mots_imposes':
      return {
        version: 1,
        mecanique,
        series: (Array.isArray(brut.series) ? brut.series : []).flatMap((s) => {
          if (typeof s !== 'object' || s === null) return []
          const r = s as Record<string, unknown>
          return [{ sujet: texte(r.sujet) ?? '', mots: liste(r.mots).slice(0, 3) }]
        }),
        duree_s: entier(brut.duree_s, 20) ?? 45,
      }
  }
}

/**
 * The model's answer, made into a draft the admin can check: the act read back to its identity,
 * the bank's defaults where she gave no number, the compétence set back to one of hers when it is
 * one of them written differently. Then one question per decision still missing.
 */
export function lireBrouillon(
  brut: Record<string, unknown>,
  contexte: ContexteDefi,
): { brouillon: BrouillonDefi; questions: string[]; incompris: string[] } {
  const format =
    brut.format === 'standard' ||
    brut.format === 'texte' ||
    brut.format === 'long' ||
    brut.format === 'jeu'
      ? brut.format
      : null
  const numero = entier(brut.acte)
  const acte = contexte.actes.find((a) => a.numero === numero) ?? null
  const connues = new Map(contexte.competences.map((c) => [sansAccents(c), c]))
  const competenceBrute = texte(brut.competence)
  const competence = competenceBrute
    ? (connues.get(sansAccents(competenceBrute)) ??
      competenceBrute.charAt(0).toLocaleUpperCase('fr-FR') + competenceBrute.slice(1))
    : null
  const jeu =
    format === 'jeu' && typeof brut.jeu === 'object' && brut.jeu !== null
      ? lireJeu(brut.jeu as Record<string, unknown>)
      : null
  const seuil =
    typeof brut.seuil_reussite === 'number' && brut.seuil_reussite >= 0
      ? brut.seuil_reussite
      : contexte.seuil_reussite_defaut

  const brouillon = BrouillonDefiSchema.parse({
    format,
    ordre_acte: acte?.ordre ?? null,
    titre: texte(brut.titre)?.replace(/\.$/, '') ?? null,
    consigne: texte(brut.consigne),
    focus: format === 'jeu' ? null : texte(brut.focus),
    texte_a_lire: format === 'texte' ? texte(brut.texte_a_lire) : null,
    duree_lecture_s:
      format === 'texte' ? (entier(brut.duree_lecture_s) ?? LECTURE_PAR_DEFAUT_S) : null,
    duree_preparation_s:
      format === 'long' ? (entier(brut.duree_preparation_s) ?? PREPARATION_PAR_DEFAUT_S) : null,
    duree_max_s: entier(brut.duree_max_s) ?? (format ? DUREE_PAR_FORMAT[format] : null),
    points: entier(brut.points, 0) ?? contexte.points_par_defi,
    competence,
    seuil_reussite: seuil,
    jeu,
  })

  const questions: string[] = []
  if (!format) questions.push(QUESTIONS_BROUILLON_DEFI.format)
  if (format === 'jeu' && !jeu) questions.push(QUESTIONS_BROUILLON_DEFI.mecanique)
  if (brouillon.ordre_acte === null) questions.push(QUESTIONS_BROUILLON_DEFI.acte)
  if (format === 'texte' && !brouillon.texte_a_lire)
    questions.push(QUESTIONS_BROUILLON_DEFI.texte_a_lire)
  if (!brouillon.titre) questions.push(QUESTIONS_BROUILLON_DEFI.titre)
  if (!brouillon.consigne) questions.push(QUESTIONS_BROUILLON_DEFI.consigne)
  if (!brouillon.competence) questions.push(QUESTIONS_BROUILLON_DEFI.competence)

  const incompris = (Array.isArray(brut.incompris) ? brut.incompris : [])
    .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
    .map((x) => redresserApostrophes(x.trim()))
  return { brouillon, questions, incompris }
}

/** True when the game parses as the app will read it: what « complete » means for a game. */
export function jeuJouable(jeu: Record<string, unknown> | null): boolean {
  return jeu !== null && JeuSchema.safeParse(jeu).success
}
