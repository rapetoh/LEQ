// « Ton vrai rendez-vous »: the person describes a moment coming up in their own life (an
// interview on Thursday, a thesis defence, a sister's wedding) and the city writes a private
// scenario for it, at the place where such a moment happens, with the mechanic that trains it.
// The scenario is checked against the same contract as every other one before it is stored.
import { ScenarioSchema, type Scenario } from '@leq/domaine'

import { appelerJson, REGLES_ECRITURE, typographier, type ConfigOpenAI } from '../openai/client.js'

interface ReponseChat {
  choices?: { message?: { content?: string } }[]
}

const MODELE = process.env.VILLE_MODELE_GENERATION ?? 'gpt-4.1'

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

export async function ecrireRendezVous(
  config: ConfigOpenAI,
  description: string,
): Promise<{ titre: string; activite: string; contenu: Scenario }> {
  const systeme = `Tu prépares une scène d'entraînement à l'oral pour un moment réel que la personne va vivre. Elle te le décrit avec ses mots.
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
Le titre (quarante caractères au plus) nomme le moment ; l'accroche (quatre-vingt-dix au plus) le résume ; la situation (deux cent quatre-vingts au plus) le pose en tutoiement ; la consigne (cent dix au plus) dit quoi faire ; le conseil (cent vingt au plus) est la chose à retenir si la scène est perdue.
Les questions sont dites par un personnage, dans sa voix (un recruteur vouvoie). Tout le reste s'adresse à la personne en tutoiement.
${REGLES_ECRITURE}`
  const lu = await appelerJson<ReponseChat>(
    config,
    '/v1/chat/completions',
    {
      model: MODELE,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systeme },
        { role: 'user', content: description.slice(0, 800) },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'rendez_vous', strict: true, schema: SCHEMA },
      },
    },
    60_000,
  )
  const b = JSON.parse(lu.choices?.[0]?.message?.content ?? '{}') as Brouillon
  const g = GENRES[b.genre] ?? GENRES.oral
  const t = typographier
  const commun = {
    version: 1 as const,
    accroche: t(b.accroche).slice(0, 90),
    situation: t(b.situation).slice(0, 280),
    decor: { ...g.decor, options: 'options' in g.decor ? g.decor.options : {} },
  }
  let etape: unknown
  if (b.genre === 'entretien' || b.genre === 'soutenance' || b.genre === 'presse') {
    const questions = b.questions.slice(0, 6).map((q, i) => ({
      texte: q.texte,
      attendu: q.attendu.slice(0, 3).map((a, k) => ({
        cle: cleSure(a.cle || a.description, k + i * 3),
        description: a.description,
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
      cartes: b.cartes
        .slice(0, 3)
        .map((c) => ({ genre: t(c.genre), options: c.options.slice(0, 6).map(t) })),
      duree_s: Math.min(240, Math.max(30, b.duree_s || 60)),
      pause_finale: true,
      conseil: t(b.conseil),
    }
  } else {
    etape = {
      mecanique: 'improviser',
      consigne: t(b.consigne),
      sujets: b.sujets.slice(0, 6).map(t),
      preparation_s: 30,
      duree_s: Math.min(300, Math.max(30, b.duree_s || 120)),
      structure: true,
      interdits: [],
      attendu: [],
      conseil: t(b.conseil),
    }
  }
  const contenu = ScenarioSchema.parse({ ...commun, etapes: [etape] })
  return { titre: t(b.titre).slice(0, 40), activite: g.activite, contenu }
}
