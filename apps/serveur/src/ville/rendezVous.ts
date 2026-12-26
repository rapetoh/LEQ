// « Ton vrai rendez-vous »: the person describes a moment coming up in their own life (an
// interview on Thursday, a thesis defence, a sister's wedding) and the city writes a private
// scenario for it, at the place where such a moment happens, with the mechanic that trains it.
// The scenario is checked against the same contract as every other one before it is stored, and
// against the writing checks of Rebecca's creator: what fails them is sent back once.
import {
  LONGUEURS_BLOQUANTES,
  longueursDepassees,
  ScenarioSchema,
  typographieVille,
  typographierVille,
  type Scenario,
} from '@leq/domaine'

import {
  appelerJson,
  REGLES_ECRITURE,
  typographier,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from '../openai/client.js'
import { demandeCorrection, problemesEcriture } from './creer.js'
import { typographierReplique } from './modele.js'

interface ReponseChat {
  choices?: { message?: { content?: string } }[]
}

const MODELE = process.env.VILLE_MODELE_GENERATION ?? MODELE_TEXTE

/** The kinds of moment the city can prepare, each with its activity, mechanic and stage. */
export const GENRES = {
  entretien: {
    activite: 'entretien',
    decor: {
      cle: 'bureau',
      distribution: [
        { personnage: 'nadia', place: 'recruteur' },
        { personnage: 'toi', place: 'candidat' },
      ],
      vue: 'entretien',
    },
    par: 'nadia',
  },
  soutenance: {
    activite: 'soutenance',
    decor: {
      cle: 'fac',
      distribution: [
        { personnage: 'okafor', place: 'jury2' },
        { personnage: 'toi', place: 'orateur' },
      ],
      vue: 'orateur',
    },
    par: 'okafor',
  },
  presse: {
    activite: 'presse',
    decor: {
      cle: 'mairie',
      options: { presse: true },
      distribution: [
        { personnage: 'journaliste', place: 'journaliste1' },
        { personnage: 'toi', place: 'orateur' },
      ],
      vue: 'orateur',
    },
    par: 'journaliste',
  },
  oral: {
    activite: 'expose',
    decor: {
      cle: 'fac',
      distribution: [
        { personnage: 'okafor', place: 'jury2' },
        { personnage: 'toi', place: 'orateur' },
      ],
      vue: 'orateur',
    },
    par: null,
  },
  discours: {
    activite: 'toast',
    decor: {
      cle: 'salle_des_fetes',
      distribution: [
        { personnage: 'toi', place: 'orateur' },
        { personnage: 'ines', place: 'honneur1' },
      ],
      vue: 'orateur',
    },
    par: null,
  },
} as const
export type Genre = keyof typeof GENRES

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'genre',
    'titre',
    'accroche',
    'situation',
    'consigne',
    'questions',
    'sujets',
    'duree_s',
    'cartes',
    'conseil',
  ],
  properties: {
    genre: { type: 'string', enum: Object.keys(GENRES) },
    titre: { type: 'string' },
    accroche: { type: 'string' },
    situation: { type: 'string' },
    consigne: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['texte', 'attendu', 'conseil'],
        properties: {
          texte: { type: 'string' },
          attendu: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['cle', 'description'],
              properties: { cle: { type: 'string' }, description: { type: 'string' } },
            },
          },
          conseil: { type: 'string' },
        },
      },
    },
    sujets: { type: 'array', items: { type: 'string' } },
    duree_s: { type: 'integer' },
    cartes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['genre', 'options'],
        properties: {
          genre: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    conseil: { type: 'string' },
  },
}

interface Brouillon {
  genre: Genre
  titre: string
  accroche: string
  situation: string
  consigne: string
  questions: { texte: string; attendu: { cle: string; description: string }[]; conseil: string }[]
  sujets: string[]
  duree_s: number
  cartes: { genre: string; options: string[] }[]
  conseil: string
}

const cleSure = (s: string, i: number) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || `element_${i + 1}`

/** What the model reads first: which moment to prepare, and how each field reads. */
export const CONSIGNE_RENDEZ_VOUS = `Tu prépares une scène d'entraînement à l'oral pour un moment réel que la personne va vivre. Elle te le décrit avec ses mots.
Choisis le genre qui convient :
- entretien : un entretien d'embauche, de stage, d'admission (questions d'un recruteur) ;
- soutenance : une soutenance, un oral d'examen, un jury (questions d'un jury) ;
- presse : une interview par un journaliste, un passage dans un média ;
- oral : un exposé, une présentation, une prise de parole devant un groupe (un sujet, une durée) ;
- discours : un toast, un discours de mariage, un hommage, un pot de départ (une histoire à raconter).
Remplis seulement les champs du genre choisi ; laisse les autres listes vides et duree_s à 0 quand il ne sert pas.
- entretien, soutenance, presse : quatre ou cinq questions réalistes pour ce moment précis, dont une difficile ; pour chacune, un à trois éléments attendus décrits précisément (ce qu'une bonne réponse contient), et un conseil d'une phrase.
- oral : trois à cinq formulations du sujet tel qu'il sera posé, et la durée en secondes (60 à 300).
- discours : deux ou trois cartes (genre : « Un souvenir », « Un trait de caractère », « Un vœu »…) avec cinq options chacune tirées de ce que la personne a raconté ou plausibles pour ce moment, et la durée (45 à 150).
Le titre (quarante caractères au plus) nomme le moment ; l'accroche (quatre-vingt-dix au plus) le résume ; la situation (deux cent quatre-vingts au plus) le pose en tutoiement ; la consigne (cent dix au plus) dit quoi faire ; le conseil (cent vingt au plus) est la chose à retenir si la scène est perdue. Une question tient en cent vingt caractères au plus, un élément attendu en cent.
Les questions sont dites par un personnage, dans sa voix (un recruteur vouvoie). Tout le reste s'adresse à la personne en tutoiement.
${REGLES_ECRITURE}
Exception : ce qui précède vaut pour ce que la personne lit ; une réplique de personnage garde la voix du personnage, vouvoiement et exclamation compris. Seuls les tirets restent interdits.`

export interface OptionsRendezVous {
  /** How the request leaves. The real one is `fetch` with the key; tests pass their own. */
  transport?: (corps: Record<string, unknown>, delaiMs: number) => Promise<unknown>
  /** Both calls together. The phone gives up at ninety seconds and the row is still to write. */
  budgetMs?: number
}

const BUDGET_MS = 80_000
const DELAI_PREMIER_MS = 55_000
/** Under this, a correction would be cut by the phone's own deadline: it is not attempted. */
const DELAI_CORRECTION_MIN_MS = 15_000

/** The model's answer as a scenario, with what keeps it from the phone and what reads badly. */
export interface LectureRendezVous {
  titre: string
  activite: string
  contenu: Scenario | null
  /** A broken contract, or a title, hook or situation too long to be read where it shows. */
  bloquants: string[]
  /** Everything sent back once: the above, and what reads badly (a banned shape, a long field). */
  problemes: string[]
}

export function lireRendezVous(reponse: string): LectureRendezVous {
  let lu: unknown = null
  try {
    lu = JSON.parse(reponse)
  } catch {
    // Read below as no answer at all.
  }
  if (typeof lu !== 'object' || lu === null) {
    const p = ["réponse : JSON illisible, renvoie l'objet entier"]
    return { titre: '', activite: GENRES.oral.activite, contenu: null, bloquants: p, problemes: p }
  }
  const b = lu as Brouillon
  const g = GENRES[b.genre] ?? GENRES.oral
  const t = (s: unknown) => typographier(typeof s === 'string' ? s : '')
  const commun = {
    version: 1 as const,
    accroche: t(b.accroche),
    situation: t(b.situation),
    decor: { ...g.decor, options: 'options' in g.decor ? g.decor.options : {} },
  }
  let etape: unknown
  if (b.genre === 'entretien' || b.genre === 'soutenance' || b.genre === 'presse') {
    const questions = (b.questions ?? []).slice(0, 6).map((q, i) => ({
      // Said by the recruiter, the jury or the journalist: a character's line keeps its « ! ».
      texte: typographierReplique(typeof q.texte === 'string' ? q.texte : ''),
      attendu: (q.attendu ?? []).slice(0, 3).map((a, k) => ({
        cle: cleSure(String(a.cle || a.description || ''), k + i * 3),
        description: t(a.description),
      })),
      duree_max_s: 60,
      conseil: t(q.conseil),
    }))
    etape = {
      mecanique: 'repondre',
      consigne: t(b.consigne),
      par: g.par,
      questions,
      minimum: Math.max(1, questions.length - 1),
    }
  } else if (b.genre === 'discours') {
    etape = {
      mecanique: 'raconter',
      consigne: t(b.consigne),
      cartes: (b.cartes ?? [])
        .slice(0, 3)
        .map((c) => ({ genre: t(c.genre), options: (c.options ?? []).slice(0, 6).map(t) })),
      duree_s: Math.min(240, Math.max(30, b.duree_s || 60)),
      pause_finale: true,
      conseil: t(b.conseil),
    }
  } else {
    etape = {
      mecanique: 'improviser',
      consigne: t(b.consigne),
      sujets: (b.sujets ?? []).slice(0, 6).map(t),
      preparation_s: 30,
      duree_s: Math.min(300, Math.max(30, b.duree_s || 120)),
      structure: true,
      interdits: [],
      attendu: [],
      conseil: t(b.conseil),
    }
  }
  const titre = typographieVille(t(b.titre)).replace(/\.$/, '')
  const scenario = ScenarioSchema.safeParse(typographierVille({ ...commun, etapes: [etape] }))
  if (!scenario.success) {
    const p = scenario.error.issues.slice(0, 20).map((i) => `${i.path.join('.')} : ${i.message}`)
    return { titre, activite: g.activite, contenu: null, bloquants: p, problemes: p }
  }
  const bloquants = longueursDepassees(titre, scenario.data)
    .filter((d) => LONGUEURS_BLOQUANTES.includes(d.champ))
    .map((d) => `${d.chemin} : ${d.longueur} caractères, ${d.max} au plus, à raccourcir`)
  if (titre === '') bloquants.unshift('titre : vide')
  const problemes = [
    ...(titre === '' ? ['titre : vide'] : []),
    ...problemesEcriture(titre, scenario.data),
  ]
  return { titre, activite: g.activite, contenu: scenario.data, bloquants, problemes }
}

/**
 * The person's own scene: written, checked, sent back once with what is wrong when the time
 * allows it. Nothing is cut to fit: a title, hook or situation still too long after the second
 * answer, or a scene that breaks the contract, is refused, and the phone says the scene could not
 * be prepared. What only reads badly ships with the better of the two answers.
 */
export async function ecrireRendezVous(
  config: ConfigOpenAI,
  description: string,
  options: OptionsRendezVous = {},
): Promise<{ titre: string; activite: string; contenu: Scenario }> {
  const transport =
    options.transport ??
    ((corps, delaiMs) => appelerJson(config, '/v1/chat/completions', corps, delaiMs))
  const budget = options.budgetMs ?? BUDGET_MS
  const debut = Date.now()
  const appeler = async (messages: { role: string; content: string }[], delaiMs: number) => {
    const lu = (await transport(
      {
        model: MODELE,
        temperature: 0.4,
        messages,
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'rendez_vous', strict: true, schema: SCHEMA },
        },
      },
      delaiMs,
    )) as ReponseChat
    return lu.choices?.[0]?.message?.content ?? ''
  }

  const messages = [
    { role: 'system', content: CONSIGNE_RENDEZ_VOUS },
    { role: 'user', content: description.slice(0, 800) },
  ]
  const reponse = await appeler(messages, Math.min(DELAI_PREMIER_MS, budget))
  const premiere = lireRendezVous(reponse)
  let seconde: LectureRendezVous | null = null
  const restant = budget - (Date.now() - debut)
  if (premiere.problemes.length > 0 && restant >= DELAI_CORRECTION_MIN_MS) {
    try {
      seconde = lireRendezVous(
        await appeler(
          [
            ...messages,
            { role: 'assistant', content: reponse },
            { role: 'user', content: demandeCorrection(premiere.problemes) },
          ],
          restant,
        ),
      )
    } catch {
      // The first answer stands if it can.
    }
  }
  const retenue = choisirLecture(premiere, seconde)
  if (!retenue?.contenu)
    throw new Error(
      `rendez-vous hors contrat : ${(seconde ?? premiere).bloquants.slice(0, 5).join(' ; ')}`,
    )
  return { titre: retenue.titre, activite: retenue.activite, contenu: retenue.contenu }
}

/** The answer that ships: one with no blocking problem, the fewer problems the better, the second on a tie. */
export function choisirLecture(
  premiere: LectureRendezVous,
  seconde: LectureRendezVous | null,
): LectureRendezVous | null {
  const jouables = [seconde, premiere].filter(
    (l): l is LectureRendezVous => l !== null && l.contenu !== null && l.bloquants.length === 0,
  )
  return jouables.reduce<LectureRendezVous | null>(
    (meilleure, l) =>
      meilleure && meilleure.problemes.length <= l.problemes.length ? meilleure : l,
    null,
  )
}
