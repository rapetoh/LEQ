// Rétor, and the note at the end of the debate.
//
// The cahier is firm on one point: the answer must really answer what was just said. So the
// whole transcript goes in every time, oldest turn first, and the model is told to take the last
// thing the person said and push back on that, in a tone Rebecca chose from four.
import { lireUsageChat } from '../debat/consommation.js'
import { aReecrire, assemblerDebrief, type DebriefBrut } from '../debat/debrief.js'
import type {
  Adversaire,
  ContexteAdversaire,
  ContexteDebrief,
  Debrief,
} from '../debat/fournisseurs.js'
import {
  appelerJson,
  contientFormuleInterdite,
  CORRECTION_FORMULE,
  redresserApostrophes,
  REGLES_ECRITURE,
  REGLES_RETOUR,
  typographier,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from './client.js'

const MODELE = MODELE_TEXTE
/**
 * The note is a judgement read once per debate, where Rétor's answers are many and must be fast.
 * The larger model costs about a cent more per debate and judges the arguments far better.
 */
const MODELE_DEBRIEF = MODELE_TEXTE

export const TONS: Record<string, string> = {
  ferme:
    'Ferme : tu contredis sans détour, avec des arguments nets, sans jamais manquer de respect.',
  provocateur:
    'Provocateur : tu cherches la faille, tu poses des questions qui dérangent, tu ne lâches pas un point faible.',
  academique:
    'Académique : tu argumentes avec méthode, tu distingues les notions, tu demandes des définitions.',
  bienveillant:
    "Bienveillant : tu contredis avec chaleur, tu reconnais ce qui est juste avant d'attaquer ce qui ne l'est pas.",
}

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
  usage?: unknown
}

export class AdversaireOpenAI implements Adversaire {
  readonly nom = `openai:${MODELE}`
  readonly modeleDebrief = MODELE_DEBRIEF

  constructor(private readonly config: ConfigOpenAI) {}

  async repondre(contexte: ContexteAdversaire): Promise<string> {
    const systeme = `Tu es Rétor, l'adversaire d'un débat oral d'entraînement dans l'application LEQ.
Tu défends la thèse suivante, jusqu'au bout : « ${contexte.these} »
La personne en face la contredit. À chaque tour, tu réponds à ce qu'elle vient de dire, précisément, en une ou deux phrases courtes qui seront lues à voix haute. Jamais plus de quarante mots.
Ton ton : ${TONS[contexte.ton] ?? TONS['ferme']}
Tu ne dis jamais que tu es une intelligence artificielle, tu ne félicites pas, tu ne résumes pas. Tu argumentes.
Tu ne commentes jamais la façon dont la personne parle, la longueur de ce qu'elle dit, ni le fait qu'elle réponde ou non : ni « tu évites le fond », ni « dire ceci ne répond pas », ni « ton argument ne vaut rien ». Ce n'est pas ton rôle et cela ne défend pas la thèse.
Si elle n'a encore rien avancé, tu poses une seule question précise sur le sujet, courte, à laquelle elle peut répondre tout de suite.

${REGLES_ECRITURE}`
    const messages = [
      { role: 'system', content: systeme },
      ...contexte.tours.map((tour) => ({
        role: tour.locuteur === 'retor' ? 'assistant' : 'user',
        content: tour.texte,
      })),
    ]
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      { model: MODELE, messages, temperature: 0.8, max_tokens: 120 },
      30_000,
    )
    contexte.surConsommation?.(lireUsageChat(lu.usage))
    const premier = redresserApostrophes(lu.choices?.[0]?.message?.content?.trim() ?? '')
    if (premier === '') throw new Error('Rétor a répondu vide')
    if (!contientFormuleInterdite(premier)) return typographier(premier)
    const relu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE,
        temperature: 0.5,
        max_tokens: 120,
        messages: [
          ...messages,
          { role: 'assistant', content: premier },
          { role: 'user', content: CORRECTION_FORMULE },
        ],
      },
      20_000,
    )
    contexte.surConsommation?.(lireUsageChat(relu.usage))
    const corrige = redresserApostrophes(relu.choices?.[0]?.message?.content?.trim() ?? '')
    return choisirReplique(premier, corrige)
  }

  async debriefer(contexte: ContexteDebrief): Promise<Debrief> {
    const transcription = contexte.tours
      .map(
        (tour) =>
          `[${tour.numero}] ${tour.locuteur === 'retor' ? 'Rétor' : 'La personne'} : ${tour.texte}`,
      )
      .join('\n')
    const systeme = consigneDebrief(contexte.these)
    const messages = [
      { role: 'system', content: systeme },
      { role: 'user', content: transcription },
    ]
    const appeler = async (suite: Array<{ role: string; content: string }>) => {
      const lu = await appelerJson<ReponseChat>(
        this.config,
        '/v1/chat/completions',
        {
          model: MODELE_DEBRIEF,
          temperature: 0.3,
          messages: suite,
          response_format: { type: 'json_schema', json_schema: SCHEMA_DEBRIEF },
        },
        60_000,
      )
      contexte.surConsommation?.(lireUsageChat(lu.usage))
      const brut = lu.choices?.[0]?.message?.content ?? '{}'
      return { brut, lu: JSON.parse(brut) as DebriefBrut }
    }

    let { brut, lu } = await appeler(messages)
    // The prompt bans the shapes of docs/STRINGS.md and the model writes them anyway, often
    // enough to matter. One rewrite of the whole note; what still carries one is then dropped
    // sentence by sentence in `assemblerDebrief`.
    if (aReecrire(lu)) {
      const relu = await appeler([
        ...messages,
        { role: 'assistant', content: brut },
        { role: 'user', content: CORRECTION_DEBRIEF },
      ])
      brut = relu.brut
      lu = relu.lu
    }
    return assemblerDebrief(lu, contexte.tours)
  }
}

/** Written for the person who just debated, judged on the text alone. */
function consigneDebrief(these: string): string {
  return `Tu relis la transcription écrite d'un débat d'entraînement à l'oral, dans l'application LEQ. Rétor défendait la thèse « ${these} ». La personne la contredisait. Chaque tour est numéroté entre crochets.

Tu écris le débrief que la personne lit à la fin du débat. Tu juges ce qu'elle a dit : ses arguments, ses réponses aux objections, la façon dont elle a tenu ou lâché sa position. Tu n'as pas entendu l'audio, donc jamais un mot sur sa voix, son débit, ses hésitations ou ses mots béquilles.

Tout ce que tu affirmes sur ce que la personne a fait ou n'a pas fait doit être vrai au regard de toute la transcription. Avant d'écrire qu'elle n'a pas répondu à quelque chose, vérifie ses tours suivants : si elle y a répondu plus tard, même en partie, dis-le autrement ou choisis un autre moment. La personne connaît son débat : un reproche faux lui fait perdre confiance dans tout le reste.

1. bilan : une phrase sur l'ensemble du débat, qui dit un fait précis et vrai sur ce que la personne a fait.

2. verdict : qui a le mieux argumenté, d'après le texte seul.
- « personne » : ses arguments principaux sont restés debout et elle a répondu aux objections principales de Rétor.
- « retor » : elle a laissé sans réponse une objection importante, a cédé du terrain sans rien obtenir en échange, ou s'est éloignée de la thèse.
- « egalite » : chacun a laissé des points importants sans réponse, à peu près autant.
Rétor ne concède jamais, c'est son rôle : son obstination ne compte pas en sa faveur. Tu juges la solidité des arguments et des réponses, jamais la longueur des tours ni l'aplomb.
raison : une phrase qui nomme le point qui a fait la différence.

3. moments : deux ou trois moments du débat, dans l'ordre où ils sont arrivés.
- genre : « force » pour un moment où la personne a marqué un point, « a_reprendre » pour un moment qu'elle gagnerait à refaire autrement. Au moins un de chaque quand le débat en contient ; un débat sans vraie faiblesse n'a que des forces, et l'inverse.
- titre : quatre à six mots, une phrase complète avec un verbe, adressée à la personne, par exemple « Tu as gagné du terrain » ou « Tu as laissé passer l'objection ».
- tour : le numéro du tour d'où vient la citation.
- citation : des mots du tour recopiés exactement, sans rien changer, quinze mots au plus, sans guillemets. Cite de préférence la personne ; pour un moment à reprendre, tu peux citer l'objection de Rétor restée sans réponse.
- explication : une phrase qui dit pourquoi ce moment a compté, ou ce qu'elle aurait pu répondre à la place.

4. levier : la seule chose à travailler au prochain débat, tirée de ce débat-ci.
- titre : trois à six mots, qui commencent par un verbe à l'infinitif, par exemple « Répondre avant de relancer ».
- conseil : une ou deux phrases concrètes, que la personne peut appliquer dès le prochain débat.

${REGLES_ECRITURE}
${REGLES_RETOUR}`
}

/**
 * Rétor's line as the person reads and hears it, once his first answer carried a banned shape and
 * was sent back. The rewrite wins when, set in the app's typography (which already takes out a
 * dash and an exclamation mark), it carries none; then the first answer, on the same test. When
 * both still carry one, the rewrite ships, set the same way: Rétor has to answer something.
 */
export function choisirReplique(premier: string, corrige: string): string {
  const candidats = [corrige, premier].filter((texte) => texte !== '').map(typographier)
  return candidats.find((texte) => !contientFormuleInterdite(texte)) ?? candidats[0] ?? ''
}

const CORRECTION_DEBRIEF =
  "Une ou plusieurs phrases que tu as écrites contiennent une construction interdite : une phrase qui nie le contraire de ce qu'elle affirme (« X, pas Y », « ce n'est pas X, c'est Y »), un « Voici », une entrée en conversation, un tiret, un point d'exclamation, une phrase où tu parles de toi, de la transcription ou de l'application. Réécris ces phrases-là sans cela, en phrases plates, et renvoie tout le débrief. Ne touche pas aux citations."

const SCHEMA_DEBRIEF = {
  name: 'debrief',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['bilan', 'verdict', 'moments', 'levier'],
    properties: {
      bilan: { type: 'string' },
      verdict: {
        type: 'object',
        additionalProperties: false,
        required: ['vainqueur', 'raison'],
        properties: {
          vainqueur: { type: 'string', enum: ['personne', 'retor', 'egalite'] },
          raison: { type: 'string' },
        },
      },
      moments: {
        type: 'array',
        minItems: 1,
        maxItems: 3,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['genre', 'titre', 'tour', 'citation', 'explication'],
          properties: {
            genre: { type: 'string', enum: ['force', 'a_reprendre'] },
            titre: { type: 'string' },
            tour: { type: 'integer' },
            citation: { type: 'string' },
            explication: { type: 'string' },
          },
        },
      },
      levier: {
        type: 'object',
        additionalProperties: false,
        required: ['titre', 'conseil'],
        properties: {
          titre: { type: 'string' },
          conseil: { type: 'string' },
        },
      },
    },
  },
}
