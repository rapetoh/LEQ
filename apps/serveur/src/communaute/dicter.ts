// Rebecca dictates what she publishes to the community (admin: Annonces, Ateliers, Récompenses).
//
// She says it the way she would to someone beside her: « annonce l'atelier de Lyon, il reste
// quatre places », « un atelier pitch en ligne le jeudi 4 décembre à 19 h, douze places »,
// « une vidéo de quarante minutes sur la voix, à mille points ». The model fills the one form
// the page has, with her words, and nothing she did not say: no date, no place, no price, no link
// of its own. Nothing is saved here. The admin fills its form with the draft; she corrects it and
// saves it herself, through the same checks as a form typed by hand. With `brouillon`, her words
// change the form she is already filling, and the rest is kept.
import {
  BrouillonAnnonceSchema,
  BrouillonAtelierSchema,
  BrouillonRecompenseSchema,
  TYPES_RECOMPENSE,
  type BrouillonAnnonce,
  type BrouillonAtelier,
  type BrouillonRecompense,
} from '@leq/domaine'
import { appelerJson, REGLES_ECRITURE, typographier, type ConfigOpenAI } from '../openai/client.js'
import { MODELE_DICTEE } from '../regles/dicter.js'

/** A workshop to come, as an announcement may name it. */
export interface AtelierConnu {
  titre: string
  date_debut: string
  lieu: string
  en_ligne: boolean
  places: number | null
}

/** A reward already in the shop, so a new one is not a copy and a price reads against the rest. */
export interface RecompenseConnue {
  titre: string
  type: string
  cout_points: number | null
}

const PARIS = 'Europe/Paris'

const quand = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: PARIS,
  }).format(new Date(iso))

/** Today in Paris, written out, with its ISO form: dates said without a year read from here. */
export function aujourdhui(maintenant: Date): string {
  const long = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: PARIS,
  }).format(maintenant)
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: PARIS }).format(maintenant)
  return `${long} (${iso})`
}

const ECRITURE = `Écriture :
${REGLES_ECRITURE}`

const enCours = (brouillon: unknown) =>
  brouillon === null
    ? ''
    : `

Ce qu'elle a déjà, qu'elle corrige maintenant : ${JSON.stringify(brouillon)}
Applique ce qu'elle demande, et garde tel quel tout ce dont elle ne parle pas.`

export function consignesAnnonce(ateliers: readonly AtelierConnu[], brouillon: unknown): string {
  const liste =
    ateliers.length === 0
      ? '(aucun)'
      : ateliers
          .map(
            (a) =>
              `- « ${a.titre} », ${quand(a.date_debut)}, ${a.en_ligne ? 'en ligne' : a.lieu}${a.places === null ? '' : `, ${a.places} places`}`,
          )
          .join('\n')
  return `Rebecca est coach en prise de parole. Elle envoie des annonces aux personnes qui utilisent son application d'entraînement : une notification sur leur téléphone, avec un titre et un message. Elle dit à voix haute ce qu'elle veut annoncer, et tu écris l'annonce.

Le titre : une phrase courte qui dit la nouvelle et tient sur un écran verrouillé, 45 caractères au plus, sans point final (« Rebecca ouvre un atelier à Lyon »).
Le message : une ou deux phrases, 240 caractères au plus, sur le ton d'une invitation, en tutoiement. Il donne ce qu'il faut pour décider : quoi, quand, où, combien de places, quand elle le dit.

N'invente rien : aucune date, aucun lieu, aucun prix, aucun nombre de places qu'elle n'a pas donné ou qui n'est pas dans la liste de ses ateliers ci-dessous. Si elle parle d'un de ces ateliers, reprends ses informations exactes. Reprends ses mots autant que possible.

Ses ateliers à venir :
${liste}${enCours(brouillon)}

${ECRITURE}`
}

export function consignesAtelier(jour: string, brouillon: unknown): string {
  return `Rebecca est coach en prise de parole. Elle décrit à voix haute un atelier qu'elle anime, et tu remplis la fiche de l'atelier que les personnes verront dans son application.

Aujourd'hui : ${jour}. Une date qu'elle donne sans année est la prochaine à venir.

Les champs :
- titre : le nom de l'atelier, de deux à huit mots, sans point final ;
- date : AAAA-MM-JJ, ou vide si elle ne la donne pas ;
- heure : HH:MM, sur 24 heures, ou vide si elle ne la donne pas ;
- en_ligne : vrai si l'atelier se fait en ligne ou en visio, faux s'il se fait en salle ;
- lieu : la ville, comme elle la nomme (« Lyon »), vide si l'atelier est en ligne ou si elle ne la donne pas ;
- places : le nombre de places si elle le donne, sinon null ;
- description : deux phrases en tutoiement, adressées à la personne qui lit la fiche : le format, et ce qu'elle en retire. Avec ses mots, rien qu'elle n'a pas dit ; vide si elle n'en dit rien ;
- lien : l'adresse de réservation si elle la donne en entier, sinon null.

N'invente aucune information : un champ qu'elle ne donne pas reste vide.${enCours(brouillon)}

${ECRITURE}`
}

export function consignesRecompense(
  recompenses: readonly RecompenseConnue[],
  brouillon: unknown,
): string {
  const liste =
    recompenses.length === 0
      ? '(aucune)'
      : recompenses
          .map(
            (r) =>
              `- « ${r.titre} » (${r.type}${r.cout_points === null ? '' : `, ${r.cout_points} points`})`,
          )
          .join('\n')
  return `Rebecca est coach en prise de parole. Dans son application, les personnes gagnent des points en s'entraînant et les échangent contre des récompenses, dans une boutique. Elle décrit à voix haute une récompense, et tu remplis sa fiche.

Les champs :
- titre : le nom de la récompense, court, sans point final (« Une heure avec Rebecca ») ;
- type : « contenu » pour une vidéo, un document ou un cours à suivre ; « reduction » pour une remise sur ce qu'elle vend ; « atelier » pour une place dans un de ses ateliers ; « distinction » pour une récompense qu'elle remet elle-même et qui ne s'échange pas contre des points ;
- sous_titre : une ligne qui précise ce que c'est (« Vidéo de Rebecca, 40 min »), ou vide ;
- description : une phrase de plus si elle en dit davantage, ou vide ;
- cout_points : le nombre de points qu'elle donne, sinon null. Ne propose jamais un prix qu'elle n'a pas dit. Une distinction n'a pas de prix ;
- plafond_par_mois : combien de fois par mois elle peut la donner, si elle le dit, sinon null.

N'invente rien qu'elle n'a pas dit. Reprends ses mots autant que possible.

Les récompenses qui sont déjà dans la boutique :
${liste}${enCours(brouillon)}

${ECRITURE}`
}

const NOMBRE_OU_NUL = { type: ['integer', 'null'] } as const
const TEXTE_OU_NUL = { type: ['string', 'null'] } as const

export const SCHEMA_ANNONCE = {
  type: 'object',
  additionalProperties: false,
  required: ['titre', 'corps'],
  properties: { titre: { type: 'string' }, corps: { type: 'string' } },
} as const

export const SCHEMA_ATELIER = {
  type: 'object',
  additionalProperties: false,
  required: ['titre', 'date', 'heure', 'en_ligne', 'lieu', 'places', 'description', 'lien'],
  properties: {
    titre: { type: 'string' },
    date: { type: 'string' },
    heure: { type: 'string' },
    en_ligne: { type: 'boolean' },
    lieu: { type: 'string' },
    places: NOMBRE_OU_NUL,
    description: { type: 'string' },
    lien: TEXTE_OU_NUL,
  },
} as const

export const SCHEMA_RECOMPENSE = {
  type: 'object',
  additionalProperties: false,
  required: ['titre', 'type', 'sous_titre', 'description', 'cout_points', 'plafond_par_mois'],
  properties: {
    titre: { type: 'string' },
    type: { type: 'string', enum: [...TYPES_RECOMPENSE] },
    sous_titre: { type: 'string' },
    description: { type: 'string' },
    cout_points: NOMBRE_OU_NUL,
    plafond_par_mois: NOMBRE_OU_NUL,
  },
} as const

/** One call, one form: the model answers the fields of `schema` from what she said. */
export interface Redacteur {
  rediger(systeme: string, texte: string, nom: string, schema: object): Promise<unknown>
}

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
}

export class RedacteurCommunauteOpenAI implements Redacteur {
  constructor(private readonly config: ConfigOpenAI) {}

  async rediger(systeme: string, texte: string, nom: string, schema: object): Promise<unknown> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE_DICTEE,
        temperature: 0,
        messages: [
          { role: 'system', content: systeme },
          { role: 'user', content: texte === '' ? '(rien)' : texte },
        ],
        response_format: { type: 'json_schema', json_schema: { name: nom, strict: true, schema } },
      },
      90_000,
    )
    return JSON.parse(lu.choices?.[0]?.message?.content ?? '{}') as unknown
  }
}

const champ = (brut: Record<string, unknown>, cle: string) =>
  typeof brut[cle] === 'string' ? typographier(brut[cle]) : ''

const sansPointFinal = (texte: string) => texte.replace(/[.\s]+$/, '')

const coupe = (texte: string, max: number) =>
  texte.length <= max ? texte : `${texte.slice(0, max - 1).replace(/\s+\S*$/, '')}…`

const entierPositif = (valeur: unknown) =>
  typeof valeur === 'number' && Number.isInteger(valeur) && valeur > 0 ? valeur : null

const objet = (brut: unknown): Record<string, unknown> =>
  typeof brut === 'object' && brut !== null && !Array.isArray(brut)
    ? (brut as Record<string, unknown>)
    : {}

/** The model's announcement, set in French typography and held to what a lock screen takes. */
export function lireAnnonce(brut: unknown): BrouillonAnnonce {
  const b = objet(brut)
  return BrouillonAnnonceSchema.parse({
    titre: coupe(sansPointFinal(champ(b, 'titre')), 80),
    corps: coupe(champ(b, 'corps'), 240),
  })
}

/** The model's workshop: a malformed date or hour is dropped for her to fill, never guessed. */
export function lireAtelier(brut: unknown): BrouillonAtelier {
  const b = objet(brut)
  const date = typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : ''
  const heure = typeof b.heure === 'string' && /^\d{2}:\d{2}$/.test(b.heure) ? b.heure : ''
  const enLigne = b.en_ligne === true
  const lien =
    typeof b.lien === 'string' && /^https?:\/\/\S+$/.test(b.lien.trim()) ? b.lien.trim() : null
  return BrouillonAtelierSchema.parse({
    titre: sansPointFinal(champ(b, 'titre')),
    date,
    heure,
    en_ligne: enLigne,
    lieu: enLigne ? '' : sansPointFinal(champ(b, 'lieu')),
    places: entierPositif(b.places),
    description: champ(b, 'description'),
    lien,
  })
}

/** The model's reward: a distinction has neither cost nor cap, whatever came back. */
export function lireRecompense(brut: unknown): BrouillonRecompense {
  const b = objet(brut)
  const type = (TYPES_RECOMPENSE as readonly unknown[]).includes(b.type)
    ? (b.type as BrouillonRecompense['type'])
    : 'contenu'
  const distinction = type === 'distinction'
  return BrouillonRecompenseSchema.parse({
    titre: sansPointFinal(champ(b, 'titre')),
    type,
    sous_titre: sansPointFinal(champ(b, 'sous_titre')),
    description: champ(b, 'description'),
    cout_points: distinction ? null : entierPositif(b.cout_points),
    plafond_par_mois: distinction ? null : entierPositif(b.plafond_par_mois),
  })
}
