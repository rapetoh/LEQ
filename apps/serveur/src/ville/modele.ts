// La Ville's calls to the model: the judge of phrases (what a finished phrase carries), the
// characters' replies in a conversation or a debate, the debate's verdict. Every answer is JSON
// under a strict schema; every French a person reads is set by the app's typography.
import type { Cible, EtapeDe } from '@leq/domaine'

import {
  appelerJson,
  contientFormuleInterdite,
  contientVocabulaireInterne,
  REGLES_ECRITURE,
  REGLES_RETOUR,
  redresserApostrophes,
  typographier,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from '../openai/client.js'

interface ReponseChat {
  choices?: { message?: { content?: string } }[]
}

const MODELE_JUGE = process.env.VILLE_MODELE_JUGE ?? MODELE_TEXTE
const MODELE_PERSONNAGE = process.env.VILLE_MODELE_PERSONNAGE ?? MODELE_TEXTE

async function json<T>(
  config: ConfigOpenAI,
  modele: string,
  systeme: string,
  utilisateur: string,
  schema: object,
  delaiMs = 20_000,
): Promise<T> {
  const lu = await appelerJson<ReponseChat>(
    config,
    '/v1/chat/completions',
    {
      model: modele,
      temperature: 0.2,
      messages: [
        { role: 'system', content: systeme },
        { role: 'user', content: utilisateur },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'reponse', strict: true, schema },
      },
    },
    delaiMs,
  )
  return JSON.parse(lu.choices?.[0]?.message?.content ?? '{}') as T
}

/**
 * A character's line: the app's typography (straight apostrophes, no-break spaces, no dash), but
 * a character may exclaim, so « ! » stays (docs/STRINGS.md, « Characters speak as characters »).
 */
export function typographierReplique(texte: string): string {
  return redresserApostrophes(texte)
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/[   ]*:/g, ' :')
    .replace(/[   ]*([?!;])/g, ' $1')
    .replace(/«[   ]*/g, '« ')
    .replace(/[   ]*»/g, ' »')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/**
 * The sentence under a result (what worked or what was missing, who carried the debate), set in
 * the app's typography. One that still carries a shape docs/STRINGS.md bans, a word of ours or a
 * « Je » is dropped: the result line stands on its own and an empty detail is not shown.
 */
export function raisonLisible(brut: string): string {
  const texte = typographier(brut)
  return contientFormuleInterdite(texte) || contientVocabulaireInterne(texte) ? '' : texte
}

// ── The judge of phrases ──────────────────────────────────────────────────────────────────

/**
 * Which of the targets the last phrase carries, read with the phrases before it. Measured on
 * 2026-11-01 (docs/VILLE.md): a model reading phrase by phrase found every piece in 30 pleas out
 * of 30, keywords 13.
 */
export async function jugerPhrase(
  config: ConfigOpenAI,
  entree: { cibles: Cible[]; contexte: string[]; phrase: string; situation: string },
): Promise<string[]> {
  if (entree.cibles.length === 0 || entree.phrase.trim() === '') return []
  const liste = entree.cibles.map((c) => `${c.cle} : ${c.description}`).join('\n')
  const systeme = `Tu aides à suivre une prise de parole d'entraînement, phrase par phrase.
Situation : ${entree.situation}
Ce que la personne peut dire (une clé, puis ce que c'est) :
${liste}

Une clé est portée par la dernière phrase quand cette phrase utilise ce fait ou cette idée, dans n'importe quelle formulation : paraphrase, nombre en lettres ou approché, durée au lieu d'une date, y compris pour le contester. Elle ne l'est pas quand des mots ou des nombres semblables parlent d'autre chose. Le texte vient d'une reconnaissance vocale et peut contenir des erreurs. Une phrase qui continue un argument déjà fait sans redire le fait ne porte rien de nouveau.`
  const utilisateur = `Phrases précédentes :\n${entree.contexte.slice(-6).join('\n') || '(aucune)'}\n\nDernière phrase :\n${entree.phrase}`
  const r = await json<{ cites?: unknown }>(config, MODELE_JUGE, systeme, utilisateur, {
    type: 'object',
    additionalProperties: false,
    required: ['cites'],
    properties: {
      cites: { type: 'array', items: { type: 'string', enum: entree.cibles.map((c) => c.cle) } },
    },
  })
  const cles = new Set(entree.cibles.map((c) => c.cle))
  return Array.isArray(r.cites)
    ? [...new Set(r.cites.filter((c): c is string => typeof c === 'string' && cles.has(c)))]
    : []
}

// ── A character in a conversation ─────────────────────────────────────────────────────────

export const EXPRESSIONS = ['neutre', 'joie', 'doute', 'ennui', 'colere'] as const

export interface Tour {
  qui: 'personne' | 'personnage'
  texte: string
}

export interface Replique {
  texte: string
  expression: (typeof EXPRESSIONS)[number]
  atteint: boolean
  /** 0 to 100: how close the person is to the goal, as the character feels it. */
  avancee: number
  /** For the result, addressed to the person: why it worked or did not. */
  raison: string
}

export async function repliquer(
  config: ConfigOpenAI,
  entree: {
    etape: EtapeDe<'dialoguer'>
    situation: string
    personnage: { nom: string; caractere: string }
    historique: Tour[]
    phrase: string
    dernierTour: boolean
  },
): Promise<Replique> {
  const { etape, personnage } = entree
  const systeme = `Tu joues ${personnage.nom} dans une scène d'entraînement à l'oral. ${personnage.caractere}
La scène : ${entree.situation}
Ce que tu sais, veux et ressens ici (secret, ne le récite jamais) : ${etape.coulisses}
La personne en face cherche à : ${etape.objectif}
L'objectif est atteint quand : ${etape.reussite}

Tu réponds comme ce personnage parle, à l'oral : une ou deux phrases, quarante mots au plus, sans didascalie, sans émoji, sans jamais parler de jeu, d'exercice, de note ou d'entraînement. Tu réagis à ce que la personne vient de dire, précisément. Tu ne cèdes que si ce qu'elle dit remplit les conditions de ton secret ; tu te fermes si elle est agressive, vague ou flatteuse. Pas de tiret cadratin ni demi-cadratin.
${entree.dernierTour ? "C'est ton dernier tour : conclus la conversation, dans un sens ou dans l'autre." : ''}

Après ta réplique, tu dis si l'objectif est atteint, ton expression (neutre, joie, doute, ennui, colere), où en est la personne de 0 à 100, et en une phrase adressée à la personne en tutoiement, ce qui a marché ou manqué jusqu'ici.
${REGLES_ECRITURE}
Exception : ce qui précède vaut pour ce que la personne lit ; une réplique de personnage garde la voix du personnage, vouvoiement et exclamation compris. Seuls les tirets restent interdits.
Dans « raison », tu ne parles jamais à la première personne et tu dis « on » pour parler de ceux qui écoutent.`
  const fil = entree.historique
    .map((t) => `${t.qui === 'personne' ? 'La personne' : personnage.nom} : ${t.texte}`)
    .join('\n')
  const r = await json<Partial<Replique>>(
    config,
    MODELE_PERSONNAGE,
    systeme,
    `${fil}\nLa personne : ${entree.phrase}`,
    {
      type: 'object',
      additionalProperties: false,
      required: ['texte', 'expression', 'atteint', 'avancee', 'raison'],
      properties: {
        texte: { type: 'string' },
        expression: { type: 'string', enum: [...EXPRESSIONS] },
        atteint: { type: 'boolean' },
        avancee: { type: 'integer', minimum: 0, maximum: 100 },
        raison: { type: 'string' },
      },
    },
  )
  return {
    texte: typographierReplique(String(r.texte ?? '')),
    expression: EXPRESSIONS.includes(r.expression as never)
      ? (r.expression as Replique['expression'])
      : 'neutre',
    atteint: r.atteint === true,
    avancee: Math.max(0, Math.min(100, Math.round(Number(r.avancee ?? 0)))),
    raison: raisonLisible(String(r.raison ?? '')),
  }
}

// ── A debate ──────────────────────────────────────────────────────────────────────────────

export interface TourDebat {
  texte: string
  /** Whether the person's last turn answered the opponent's previous point. */
  aRepondu: boolean
  /** The point the person must answer next, in a dozen words, for their screen. */
  point: string
}

export async function tourDebat(
  config: ConfigOpenAI,
  entree: {
    etape: EtapeDe<'debattre'>
    adversaire: { nom: string; caractere: string }
    historique: Tour[]
    phrase: string
  },
): Promise<TourDebat> {
  const { etape } = entree
  const campAdverse = etape.camp === 'pour' ? 'contre' : 'pour'
  const systeme = `Tu es ${entree.adversaire.nom} dans un débat local. ${entree.adversaire.caractere}
La thèse : ${etape.these}. La personne est ${etape.camp}, tu es ${campAdverse}.
Tu réponds à l'oral, deux ou trois phrases, soixante mots au plus : tu attaques précisément le dernier argument de la personne, puis tu avances un point à toi. Pas de didascalie, pas de tiret cadratin.
Ensuite tu dis si le dernier tour de la personne répondait à ton point précédent (vrai au premier tour), et tu résumes ton nouveau point dans « point ». La personne le lit pendant qu'elle répond : une phrase affirmative de douze mots au plus, sans guillemets, sans point d'exclamation, qui énonce ton argument (« Fermer la rue coûtera des clients aux commerçants »).
${REGLES_ECRITURE}
Exception : ce qui précède vaut pour ce que la personne lit ; ta réplique garde la voix de ton personnage, vouvoiement et exclamation compris. Seuls les tirets restent interdits.`
  const fil = entree.historique
    .map((t) => `${t.qui === 'personne' ? 'La personne' : entree.adversaire.nom} : ${t.texte}`)
    .join('\n')
  const r = await json<{ texte?: string; a_repondu?: boolean; point?: string }>(
    config,
    MODELE_PERSONNAGE,
    systeme,
    `${fil}\nLa personne : ${entree.phrase}`,
    {
      type: 'object',
      additionalProperties: false,
      required: ['texte', 'a_repondu', 'point'],
      properties: {
        texte: { type: 'string' },
        a_repondu: { type: 'boolean' },
        point: { type: 'string' },
      },
    },
  )
  return {
    texte: typographierReplique(String(r.texte ?? '')),
    aRepondu: r.a_repondu !== false,
    point: typographier(String(r.point ?? '')),
  }
}

export interface VerdictDebat {
  vainqueur: 'personne' | 'adversaire' | 'egalite'
  raison: string
}

/** Who carried the debate, d'après l'analyse, from the transcript alone. */
export async function verdictDebat(
  config: ConfigOpenAI,
  entree: { etape: EtapeDe<'debattre'>; adversaire: string; historique: Tour[] },
): Promise<VerdictDebat> {
  const fil = entree.historique
    .map((t) => `${t.qui === 'personne' ? 'La personne' : entree.adversaire} : ${t.texte}`)
    .join('\n')
  const systeme = `Tu arbitres un débat d'entraînement sur la thèse « ${entree.etape.these} » (la personne est ${entree.etape.camp}). Tu juges sur le texte seul : qui a répondu aux arguments de l'autre, qui a appuyé ses affirmations sur des faits, qui a tenu son fil. Tu donnes le vainqueur et, en une phrase adressée à la personne en tutoiement, la raison principale.
${REGLES_ECRITURE}
${REGLES_RETOUR}`
  const r = await json<{ vainqueur?: string; raison?: string }>(
    config,
    MODELE_PERSONNAGE,
    systeme,
    fil,
    {
      type: 'object',
      additionalProperties: false,
      required: ['vainqueur', 'raison'],
      properties: {
        vainqueur: { type: 'string', enum: ['personne', 'adversaire', 'egalite'] },
        raison: { type: 'string' },
      },
    },
  )
  const v = r.vainqueur === 'personne' || r.vainqueur === 'adversaire' ? r.vainqueur : 'egalite'
  return { vainqueur: v, raison: raisonLisible(String(r.raison ?? '')) }
}
