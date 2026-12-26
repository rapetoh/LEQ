// The written feedback of a recorded take: what worked, what to take again, one thing to try.
//
// Written by the model that writes the face-à-face debrief, from the same kind of input: the text
// of what was said, never the audio. Here the text is timed and comes with the measures, so the
// feedback can point at a moment (« à 0:42 ») and say what happened there (a held pause in the
// middle of a sentence, three fillers in ten seconds) instead of describing the take in general.
//
// One call per take, two at most: each has a deadline, and the second is either a retry when the
// first failed or a rewrite when the first wrote a banned shape. Whatever happens, the pipeline
// never waits on it for long and never fails a take because of it.
import type { RetourEcrit } from '@leq/domaine'
import { lireUsageChat } from '../debat/consommation.js'
import {
  aReecrire,
  assemblerRetour,
  decrireSujet,
  resumerMesures,
  transcriptionHorodatee,
  type ContexteRetour,
  type Redacteur,
  type RetourBrut,
} from '../retour/redaction.js'
import {
  appelerJson,
  ErreurOpenAI,
  REGLES_ECRITURE,
  REGLES_RETOUR,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from './client.js'

/** The debrief's model: it reads a transcript and judges it far better than the mini one. */
export const MODELE_RETOUR = MODELE_TEXTE

/** One call's deadline. A feedback of this size comes back in five to fifteen seconds. */
export const DELAI_APPEL_RETOUR_MS = 35_000

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
  usage?: unknown
}

/** How the request leaves. The real one is `fetch` with the key; tests pass their own. */
export type TransportRetour = (corps: Record<string, unknown>, delaiMs: number) => Promise<unknown>

export class RedacteurOpenAI implements Redacteur {
  readonly nom = `openai:${MODELE_RETOUR}`
  private readonly transport: TransportRetour
  private readonly delaiMs: number

  constructor(
    config: ConfigOpenAI,
    options: { transport?: TransportRetour; delaiMs?: number } = {},
  ) {
    this.transport =
      options.transport ??
      ((corps, delaiMs) => appelerJson(config, '/v1/chat/completions', corps, delaiMs))
    this.delaiMs = options.delaiMs ?? DELAI_APPEL_RETOUR_MS
  }

  async rediger(contexte: ContexteRetour): Promise<RetourEcrit | null> {
    const focus = contexte.type === 'etape' ? (contexte.sujet?.focus ?? null) : null
    const messages = [
      { role: 'system', content: consigneRetour(focus) },
      { role: 'user', content: entreeRetour(contexte) },
    ]
    const appeler = async (suite: Array<{ role: string; content: string }>) => {
      const lu = (await this.transport(
        {
          model: MODELE_RETOUR,
          temperature: 0.3,
          messages: suite,
          response_format: { type: 'json_schema', json_schema: schemaRetour(focus !== null) },
        },
        this.delaiMs,
      )) as ReponseChat
      contexte.surConsommation?.(lireUsageChat(lu.usage))
      const brut = lu.choices?.[0]?.message?.content ?? ''
      // A cut or empty answer is a failure like a timeout: it is worth the one retry.
      return { brut, lu: JSON.parse(brut) as RetourBrut }
    }

    let reponse: { brut: string; lu: RetourBrut }
    let reessaye = false
    try {
      reponse = await appeler(messages)
    } catch (erreur) {
      if (!rejouable(erreur)) throw erreur
      reessaye = true
      reponse = await appeler(messages)
    }
    // The prompt bans the shapes of docs/STRINGS.md and the model writes them anyway, often
    // enough to matter. One rewrite of the whole feedback when the budget of two calls allows
    // it; what still carries one is then dropped sentence by sentence in `assemblerRetour`.
    if (!reessaye && aReecrire(reponse.lu)) {
      try {
        reponse = await appeler([
          ...messages,
          { role: 'assistant', content: reponse.brut },
          { role: 'user', content: CORRECTION_RETOUR },
        ])
      } catch {
        // The first answer stands; its banned sentences are dropped below.
      }
    }
    return assemblerRetour(
      reponse.lu,
      { transcription: contexte.transcription, focusAttendu: focus !== null },
      { modele: MODELE_RETOUR, genereLe: new Date() },
    )
  }
}

/**
 * A refusal that will be refused again is not retried: a malformed request, a key that does
 * not open, a model that does not exist. A timeout, an overload, a cut answer are.
 */
export function rejouable(erreur: unknown): boolean {
  if (erreur instanceof ErreurOpenAI) return ![400, 401, 403, 404].includes(erreur.statut)
  return true
}

/** What the model reads first: who it writes for, what to write, and how. */
export function consigneRetour(focus: string | null): string {
  const partieFocus = focus
    ? `
5. focus : le défi lui annonçait que le retour regarderait « ${focus} ». Une phrase qui répond à ça, avec un fait précis tiré des mesures ou de la transcription.
`
    : ''
  return `Tu relis une prise de parole enregistrée par une personne qui s'entraîne à parler en public. Tu as ce qu'on lui demandait, ce que l'analyse a mesuré sur sa prise, et la transcription de ce qu'elle a dit, avec l'instant en secondes au début de chaque ligne.

Tu écris le retour qu'elle lit juste après avoir parlé. Un bon retour cite ses propres mots, dit à quel moment, explique ce que ce moment produit quand on l'écoute, et lui donne une seule chose concrète à essayer à sa prochaine prise. Une phrase qui pourrait s'appliquer à n'importe quelle prise ne sert à rien : supprime-la.

Tout ce que tu affirmes doit être vrai au regard de toute la transcription et des mesures. Les seuls chiffres que tu peux citer sont ceux des mesures. Tu ne donnes jamais de note ni de score, tu ne dis jamais si le défi est réussi, et tu ne juges jamais la voix elle-même, son timbre ou son accent : tu parles de ce qu'elle a fait, ses mots, l'ordre de ses idées, son rythme, ses silences, ses mots béquilles.
Un silence n'existe que là où une ligne « [silence de … s] » l'indique ; un retour à la ligne n'en est pas un. Un silence entre deux phrases est une force : on a le temps de recevoir l'idée, et tu ne conseilles jamais de le raccourcir. Un silence n'est à reprendre que s'il tombe au milieu d'une phrase.
La transcription est automatique : la ponctuation et quelques mots peuvent être faux. Ne relève jamais une faute d'orthographe, une ponctuation ou un mot qui semble mal entendu.

Elle voit déjà, à côté de ton retour, son débit moyen, son nombre de mots béquilles et son nombre de silences : ne répète pas ces trois chiffres tels quels, appuie-toi sur ce qui se passe à un moment précis. Une même idée n'apparaît qu'une fois dans tout le retour.

1. bilan : une phrase sur l'ensemble de la prise, qui dit un fait précis et vrai sur ce qu'elle a fait, sans reprendre un des moments ci-dessous.

2. forces : un ou deux moments où elle a fait quelque chose qui marche.
- titre : quatre à huit mots, une phrase avec un verbe, adressée à elle, par exemple « Tu as annoncé ton idée dès la première phrase ».
- citation : ses mots, recopiés exactement depuis la transcription, vingt mots au plus, sans guillemets et sans les repères entre crochets.
- t : l'instant où commence la citation, en secondes, lu sur le repère de sa ligne.
- explication : une ou deux phrases qui disent pourquoi ce moment marche quand on l'écoute.

3. a_reprendre : un ou deux moments qu'elle gagnerait à refaire autrement, sous la même forme. L'explication dit ce qui s'est passé à cet endroit et ce que ça produit quand on l'écoute. Appuie-toi sur les mesures quand elles montrent quelque chose à cet endroit : un silence au milieu d'une phrase, des mots béquilles rapprochés, un débit qui s'emballe, un mot répété. Choisis ce qui gêne le plus quand on l'écoute.

4. levier : la seule chose à essayer à la prochaine prise, tirée de celle-ci. Quand il y a un moment à reprendre, le levier dit comment corriger le premier.
- titre : trois à six mots qui commencent par un verbe à l'infinitif, par exemple « Finir tes phrases avant de respirer ».
- conseil : une ou deux phrases concrètes qui disent comment s'y prendre, qu'elle peut appliquer dès sa prochaine prise.
${partieFocus}
Tu ne parles jamais de toi, de la transcription ni de l'application. Tu n'écris aucun instant ni minutage dans tes phrases : l'instant de chaque citation est donné à part.

${REGLES_ECRITURE}
${REGLES_RETOUR}`
}

/** What the model reads second: the take itself. */
export function entreeRetour(contexte: ContexteRetour): string {
  return `${decrireSujet(contexte.type, contexte.sujet)}

Mesures :
${resumerMesures(contexte.mesures)}

Transcription :
${transcriptionHorodatee(contexte.transcription, contexte.mesures)}`
}

const CORRECTION_RETOUR =
  "Une ou plusieurs phrases que tu as écrites contiennent une construction interdite : une phrase qui nie le contraire de ce qu'elle affirme (« X, pas Y », « ce n'est pas X, c'est Y »), un « Voici », une entrée en conversation, une phrase où tu parles de toi, de la transcription ou de l'application. Réécris ces phrases-là sans cela, en phrases plates, et renvoie tout le retour. Ne touche pas aux citations."

const MOMENT = {
  type: 'object',
  additionalProperties: false,
  required: ['titre', 'citation', 't', 'explication'],
  properties: {
    titre: { type: 'string' },
    citation: { type: 'string' },
    t: { type: 'number' },
    explication: { type: 'string' },
  },
}

export function schemaRetour(avecFocus: boolean) {
  const proprietes: Record<string, unknown> = {
    bilan: { type: 'string' },
    forces: { type: 'array', minItems: 1, maxItems: 2, items: MOMENT },
    a_reprendre: { type: 'array', minItems: 1, maxItems: 2, items: MOMENT },
    levier: {
      type: 'object',
      additionalProperties: false,
      required: ['titre', 'conseil'],
      properties: { titre: { type: 'string' }, conseil: { type: 'string' } },
    },
    ...(avecFocus ? { focus: { type: 'string' } } : {}),
  }
  return {
    name: 'retour',
    strict: true,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: Object.keys(proprietes),
      properties: proprietes,
    },
  }
}
