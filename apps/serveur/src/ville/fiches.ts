// Rebecca corrects a place, a character or a game of La Ville by voice (admin, « Lieux »,
// « Personnages », « Jeux »). She says what to change, « ouvre le marché après trois victoires »,
// « rends Mamadou plus bourru », and the record comes back whole with that change made and
// everything else as it was. A new game comes from nothing: « un jeu au marché où on négocie le
// prix d'un tapis ». The dialog shows it in its fields; she checks it and saves it herself.
// Nothing is written here. What she said that the record cannot take comes back quoted.
import {
  COMPETENCES_VILLE,
  CompetenceVilleSchema,
  FicheActiviteSchema,
  FicheLieuSchema,
  FichePersonnageSchema,
  LONGUEURS_ACTIVITE,
  MECANIQUES,
  MecaniqueSchema,
  OuvertureSchema,
  typographieVille,
  type CompetenceVille,
  type FicheActivite,
  type FicheLieu,
  type FichePersonnage,
  type Mecanique,
  type Ouverture,
} from '@leq/domaine'

import type { Executeur } from '../db.js'
import type { OperationAssistant } from '../http.js'
import {
  appelerJson,
  redresserApostrophes,
  REGLES_ECRITURE,
  type ConfigOpenAI,
} from '../openai/client.js'
import { MODELE_DICTEE } from '../regles/dicter.js'
import { MECANIQUES_SCENE } from './creer.js'

/** One model call that answers in the JSON schema it is given. */
export interface RedacteurFiche {
  rediger(systeme: string, texte: string, schema: SchemaJson): Promise<unknown>
}

type SchemaJson = { nom: string; schema: Record<string, unknown> }

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
}

export class RedacteurFicheOpenAI implements RedacteurFiche {
  constructor(private readonly config: ConfigOpenAI) {}

  async rediger(systeme: string, texte: string, schema: SchemaJson): Promise<unknown> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE_DICTEE,
        temperature: 0,
        messages: [
          { role: 'system', content: systeme },
          { role: 'user', content: texte },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: schema.nom, strict: true, schema: schema.schema },
        },
      },
      60_000,
    )
    return JSON.parse(lu.choices?.[0]?.message?.content ?? '{}') as unknown
  }
}

const CONTEXTE_VILLE =
  "Rebecca est coach en prise de parole. Elle tient « La Ville », un entraînement à l'oral sur téléphone : la personne se promène dans une petite ville en 3D, et chaque lieu est une situation réelle où bien parler décide de l'issue. Les personnages de la ville sont ceux que la personne rencontre dans ces scènes."

const CONSIGNES_COMMUNES = `Comment faire :
- Ne change que ce qu'elle demande. Recopie tout le reste mot pour mot.
- Si elle dicte un texte entier pour un champ, reprends ses mots ; corrige seulement l'orthographe et la ponctuation.
- Tout ce qu'elle dit qui ne concerne pas cette fiche, ou que la fiche ne peut pas contenir, va dans « incompris », avec ses mots exacts.

${REGLES_ECRITURE}`

// ── A place ───────────────────────────────────────────────────────────────────────────────

export type CarriereFiche = { cle: string; nom: string; rangs: string[] }

const SCHEMA_LIEU: SchemaJson = {
  nom: 'lieu',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['nom', 'description', 'ouverture', 'incompris'],
    properties: {
      nom: { type: 'string' },
      description: { type: 'string' },
      ouverture: {
        type: 'object',
        additionalProperties: false,
        required: ['genre', 'n', 'carriere', 'rang'],
        properties: {
          genre: { type: 'string', enum: ['toujours', 'victoires', 'rang'] },
          n: { type: ['integer', 'null'] },
          carriere: { type: ['string', 'null'] },
          rang: { type: ['integer', 'null'] },
        },
      },
      incompris: { type: 'array', items: { type: 'string' } },
    },
  },
}

function ouvertureEnMots(o: Ouverture, carrieres: readonly CarriereFiche[]): string {
  switch (o.genre) {
    case 'toujours':
      return 'ouvert dès le départ (genre « toujours »)'
    case 'victoires':
      return `ouvert après ${o.n === 1 ? 'une scène gagnée' : `${o.n} scènes gagnées`} dans la ville (genre « victoires », n = ${o.n})`
    case 'rang': {
      const nom = carrieres.find((c) => c.cle === o.carriere)?.nom ?? o.carriere
      return `ouvert au rang ${o.rang} de la carrière ${nom} (genre « rang », carriere = « ${o.carriere} », rang = ${o.rang})`
    }
  }
}

export function consignesLieu(lieu: FicheLieu, carrieres: readonly CarriereFiche[]): string {
  const liste =
    carrieres.length === 0
      ? '(aucune)'
      : carrieres
          .map(
            (c) =>
              `- ${c.cle} : ${c.nom} (rangs : ${c.rangs.map((t, i) => `${i + 1} ${t}`).join(', ')})`,
          )
          .join('\n')
  return `${CONTEXTE_VILLE}

Elle te dit ce qu'elle veut changer dans un lieu de la ville. Renvoie le lieu entier, avec son changement fait.

Le lieu, tel qu'il est :
- nom : « ${lieu.nom} »
- description : « ${lieu.description} »
- ouverture : ${ouvertureEnMots(lieu.ouverture, carrieres)}

Ce que contient chaque champ :
- nom : le nom du lieu sur la carte, un à trois mots, avec une majuscule (« Salle des fêtes »).
- description : la ligne sous le nom, sur la carte. Une phrase courte à l'impératif, en tutoiement, qui dit ce qu'on y fait (« Vends à la criée et négocie au bon prix. »).
- ouverture : quand le lieu s'ouvre pour la personne. genre « toujours » : dès le départ. genre « victoires » : après n scènes gagnées n'importe où dans la ville, n vaut 1 ou plus. genre « rang » : quand la personne atteint un rang (de 1 à 5) d'une carrière de la liste, carriere est sa clé. Mets null dans les champs dont le genre n'a pas besoin.

Les carrières :
${liste}

${CONSIGNES_COMMUNES}`
}

const texteOu = (brut: unknown, sinon: string) => {
  const t = typeof brut === 'string' ? typographieVille(redresserApostrophes(brut.trim())) : ''
  return t === '' ? sinon : t
}

const citations = (brut: unknown): string[] =>
  Array.isArray(brut)
    ? brut
        .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
        .map((x) => redresserApostrophes(x.trim()))
    : []

/**
 * The model's place, made into one the dialog accepts: an empty text keeps the one she had, and
 * an opening rule the city cannot read (a career it does not know, a rank out of range) keeps
 * hers too.
 */
export function lireLieu(
  brut: unknown,
  actuel: FicheLieu,
  carrieres: readonly CarriereFiche[],
): { lieu: FicheLieu; incompris: string[] } {
  const r = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>
  const o = (typeof r.ouverture === 'object' && r.ouverture !== null ? r.ouverture : {}) as Record<
    string,
    unknown
  >
  const candidate =
    o.genre === 'victoires'
      ? { genre: 'victoires', n: o.n }
      : o.genre === 'rang'
        ? { genre: 'rang', carriere: o.carriere, rang: o.rang }
        : o.genre === 'toujours'
          ? { genre: 'toujours' }
          : null
  const ouverture = OuvertureSchema.safeParse(candidate)
  const connue =
    ouverture.success &&
    (ouverture.data.genre !== 'rang' ||
      carrieres.some((c) => c.cle === (ouverture.data as { carriere: string }).carriere))
  const lieu = FicheLieuSchema.parse({
    nom: texteOu(r.nom, actuel.nom).replace(/\.$/, ''),
    description: texteOu(r.description, actuel.description),
    ouverture: connue && ouverture.success ? ouverture.data : actuel.ouverture,
  })
  return { lieu, incompris: citations(r.incompris) }
}

export function operationLieu(db: Executeur, redacteur: RedacteurFiche): OperationAssistant {
  return {
    async executer({ texte, parametres }) {
      const actuel = FicheLieuSchema.safeParse(parametres.lieu)
      if (!actuel.success) throw new Error('lieu')
      const { rows } = await db.query<{
        cle: string
        nom: string
        rangs: Array<{ titre_f: string; titre_m: string }>
      }>(`select cle, nom, rangs from public.carrieres order by cle`)
      const carrieres: CarriereFiche[] = rows.map((c) => ({
        cle: c.cle,
        nom: c.nom,
        rangs: c.rangs.map((r) =>
          r.titre_f === r.titre_m ? r.titre_f : `${r.titre_f} ou ${r.titre_m}`,
        ),
      }))
      const brut = await redacteur.rediger(
        consignesLieu(actuel.data, carrieres),
        texte,
        SCHEMA_LIEU,
      )
      return lireLieu(brut, actuel.data, carrieres)
    },
  }
}

// ── A character ───────────────────────────────────────────────────────────────────────────

const SCHEMA_PERSONNAGE: SchemaJson = {
  nom: 'personnage',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['nom', 'role', 'caractere', 'incompris'],
    properties: {
      nom: { type: 'string' },
      role: { type: 'string' },
      caractere: { type: 'string' },
      incompris: { type: 'array', items: { type: 'string' } },
    },
  },
}

export function consignesPersonnage(personnage: FichePersonnage): string {
  return `${CONTEXTE_VILLE}

Elle te dit ce qu'elle veut changer chez un personnage. Renvoie le personnage entier, avec son changement fait.

Le personnage, tel qu'il est :
- nom : « ${personnage.nom} »
- rôle : « ${personnage.role} »
- caractère : « ${personnage.caractere} »

Ce que contient chaque champ :
- nom : comme on l'appelle dans la ville (« Mamadou », « Mme Aubry », « Maître Rétor »).
- rôle : qui il est dans la ville, en une ligne, sans point final (« Primeur au marché »).
- caractère : un court portrait de deux ou trois phrases, sans le nommer : qui il est, comment il parle, ce qui le fait céder ou l'agace. Ses répliques dans les conversations et les débats le suivent, alors chaque trait doit pouvoir s'entendre dans sa façon de parler.

Sa voix, le timbre qu'on entend, ne fait pas partie de cette fiche : Rebecca la choisit à l'oreille, à côté. Ce qu'elle dit du son de sa voix va dans « incompris ».

${CONSIGNES_COMMUNES}`
}

/** The model's character, made into one the dialog accepts: an empty text keeps hers. */
export function lirePersonnage(
  brut: unknown,
  actuel: FichePersonnage,
): { personnage: FichePersonnage; incompris: string[] } {
  const r = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>
  const personnage = FichePersonnageSchema.parse({
    nom: texteOu(r.nom, actuel.nom).replace(/\.$/, ''),
    role: texteOu(r.role, actuel.role).replace(/\.$/, ''),
    caractere: texteOu(r.caractere, actuel.caractere),
  })
  return { personnage, incompris: citations(r.incompris) }
}

export function operationPersonnage(redacteur: RedacteurFiche): OperationAssistant {
  return {
    async executer({ texte, parametres }) {
      const actuel = FichePersonnageSchema.safeParse(parametres.personnage)
      if (!actuel.success) throw new Error('personnage')
      const brut = await redacteur.rediger(
        consignesPersonnage(actuel.data),
        texte,
        SCHEMA_PERSONNAGE,
      )
      return lirePersonnage(brut, actuel.data)
    },
  }
}

// ── A game ────────────────────────────────────────────────────────────────────────────────

export type LieuFiche = { cle: string; nom: string; description: string }

/** What the person does in each type of game: the first sentence of how a scene is written. */
const ceQuOnYFait = (m: Mecanique) => (MECANIQUES_SCENE[m].split('. ')[0] ?? m).replace(/\.$/, '')

/** The model answers with the city's own keys only: places, types and skills are closed lists. */
export function schemaActivite(lieux: readonly LieuFiche[]): SchemaJson {
  return {
    nom: 'activite',
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['lieu', 'mecanique', 'titre', 'description', 'competences', 'incompris'],
      properties: {
        lieu: { type: 'string', enum: lieux.map((l) => l.cle) },
        mecanique: { type: 'string', enum: [...MECANIQUES] },
        titre: { type: 'string' },
        description: { type: 'string' },
        competences: { type: 'array', items: { type: 'string', enum: [...COMPETENCES_VILLE] } },
        incompris: { type: 'array', items: { type: 'string' } },
      },
    },
  }
}

export function consignesActivite(
  actuelle: FicheActivite | null,
  lieux: readonly LieuFiche[],
  mecaniqueFixe: boolean,
): string {
  const listeLieux = lieux.map((l) => `- ${l.cle} : ${l.nom}, ${l.description}`).join('\n')
  const listeMecaniques = MECANIQUES.map((m) => `- ${m} : ${ceQuOnYFait(m)}`).join('\n')
  const nomLieu = (cle: string) => lieux.find((l) => l.cle === cle)?.nom ?? cle
  const demande =
    actuelle === null
      ? "Elle te décrit un nouveau jeu pour la ville. Propose-le en entier à partir de ce qu'elle dit : le lieu, le type, le titre, la description et les compétences. Ce qu'elle ne précise pas, choisis-le pour servir au mieux son idée."
      : `Elle te dit ce qu'elle veut changer dans un jeu de la ville. Renvoie le jeu entier, avec son changement fait.

Le jeu, tel qu'il est :
- lieu : ${actuelle.lieu} (${nomLieu(actuelle.lieu)})
- type : ${actuelle.mecanique}
- titre : « ${actuelle.titre} »
- description : « ${actuelle.description} »
- compétences : ${actuelle.competences.length === 0 ? '(aucune)' : actuelle.competences.join(', ')}`
  const fixe = mecaniqueFixe
    ? "\n\nCe jeu a déjà des scènes, écrites pour son type : garde le type tel qu'il est. Ce qu'elle dit pour le changer va dans « incompris »."
    : ''
  return `${CONTEXTE_VILLE} Dans chaque lieu, la personne choisit un jeu, et chaque jeu a ses scènes.

${demande}${fixe}

Ce que contient chaque champ :
- lieu : la clé du lieu où se joue le jeu, prise dans la liste des lieux.
- mecanique : le type de jeu, pris dans la liste des types, c'est-à-dire ce que la personne y fait.
- titre : le nom du jeu sur la fiche du lieu, un à cinq mots, ${LONGUEURS_ACTIVITE.titre} caractères au plus, avec une majuscule, sans point final (« Marchander », « Le pitch d'ascenseur »).
- description : la ligne sous le titre, ${LONGUEURS_ACTIVITE.description} caractères au plus. Une phrase courte, en tutoiement, qui dit ce que la personne y fait (« Obtiens le bon prix en restant aimable. »).
- competences : une à trois compétences de la liste, celles que le jeu fait le plus travailler.

Les lieux :
${listeLieux}

Les types de jeu :
${listeMecaniques}

Les compétences : ${COMPETENCES_VILLE.join(', ')}.

${CONSIGNES_COMMUNES}`
}

/**
 * The model's game, made into one the dialog accepts: an empty text keeps hers, a place or a
 * type the city does not know keeps hers, and the type stays as it is once the game has scenes.
 * The skills are the closed list's, each once; none named keeps hers.
 */
export function lireActivite(
  brut: unknown,
  actuelle: FicheActivite | null,
  lieux: readonly LieuFiche[],
  mecaniqueFixe: boolean,
): { activite: FicheActivite; incompris: string[] } {
  const r = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>
  const lieu = lieux.find((l) => l.cle === r.lieu)?.cle ?? actuelle?.lieu ?? lieux[0]?.cle
  const lue = MecaniqueSchema.safeParse(r.mecanique)
  const mecanique =
    mecaniqueFixe && actuelle
      ? actuelle.mecanique
      : lue.success
        ? lue.data
        : (actuelle?.mecanique ?? 'dialoguer')
  const nommees = Array.isArray(r.competences)
    ? r.competences.flatMap((c): CompetenceVille[] => {
        const lu = CompetenceVilleSchema.safeParse(c)
        return lu.success ? [lu.data] : []
      })
    : []
  const competences = [...new Set(nommees)]
  const activite = FicheActiviteSchema.parse({
    lieu,
    mecanique,
    titre: texteOu(r.titre, actuelle?.titre ?? '').replace(/\.$/, ''),
    description: texteOu(r.description, actuelle?.description ?? ''),
    competences: competences.length > 0 ? competences : (actuelle?.competences ?? []),
  })
  return { activite, incompris: citations(r.incompris) }
}

/**
 * `parametres.activite` is the game as the dialog holds it, absent for a new one;
 * `parametres.mecaniqueFixe` is true once the game has scenes.
 */
export function operationActivite(db: Executeur, redacteur: RedacteurFiche): OperationAssistant {
  return {
    async executer({ texte, parametres }) {
      const lue =
        parametres.activite === undefined || parametres.activite === null
          ? null
          : FicheActiviteSchema.safeParse(parametres.activite)
      if (lue && !lue.success) throw new Error('activite')
      const actuelle = lue ? lue.data : null
      const mecaniqueFixe = actuelle !== null && parametres.mecaniqueFixe === true
      const { rows: lieux } = await db.query<LieuFiche>(
        `select cle, nom, description from public.lieux order by ordre, cle`,
      )
      if (lieux.length === 0) throw new Error('activite')
      const brut = await redacteur.rediger(
        consignesActivite(actuelle, lieux, mecaniqueFixe),
        texte,
        schemaActivite(lieux),
      )
      return lireActivite(brut, actuelle, lieux, mecaniqueFixe)
    },
  }
}

// ── A voice, heard before it is chosen ────────────────────────────────────────────────────

/** A line said in a voice the dialog offers, so she chooses it by ear. */
export function operationEcoute(
  dire: (voix: string, texte: string) => Promise<Uint8Array>,
): OperationAssistant {
  return {
    accepteVide: true,
    async executer({ parametres }) {
      const voix = typeof parametres.voix === 'string' ? parametres.voix : ''
      const texte = typeof parametres.texte === 'string' ? parametres.texte.trim() : ''
      if (!/^[a-z]{2,20}$/.test(voix) || texte === '' || texte.length > 240)
        throw new Error('ecoute')
      const audio = await dire(voix, texte)
      return { audio: Buffer.from(audio).toString('base64') }
    },
  }
}
