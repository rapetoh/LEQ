/**
 * Writing La Ville's scenarios (docs/VILLE-CONTENU.md), shared by everyone who writes one: the
 * content generator for the provisional bank (supabase/contenu/ville/generer.mjs), the server
 * that drafts a scene from Rebecca's words, and the admin where she corrects and publishes it.
 * One list of decor places, one typography, one table of lengths, so the three never disagree.
 */
import { z } from 'zod'

import {
  CompetenceVilleSchema,
  MecaniqueSchema,
  OuvertureSchema,
  ScenarioSchema,
  type ApparenceVille,
  type Scenario,
} from './ville.js'

// ── Decors ────────────────────────────────────────────────────────────────────────────────

const serie = (prefixe: string, n: number) =>
  Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`)

/**
 * The decors of the 3D city (packages/ville/src/monde/decors), with the places each one marks
 * and the camera views it names. A distribution may only use these places; `vue` only these
 * views. The person is always `toi`, standing in one of the places.
 */
export const PLACES_DECORS = {
  tribunal: {
    places: [
      'president',
      'greffiere',
      'adverse',
      'partie_adverse',
      'barre',
      'barre_face',
      'client',
      'client_debout',
      'public',
      ...serie('jure', 6),
    ],
    vues: ['large', 'barre', 'juge', 'adverse', 'verdict', 'jury'],
  },
  cafe: { places: ['table', 'serveuse', 'voisine', 'trottoir'], vues: ['large', 'face'] },
  chez_toi: { places: ['miroir', 'bureau', 'canape'], vues: ['large', 'miroir'] },
  parc: { places: ['orateur'], vues: ['large', 'orateur'] },
  marche: { places: ['vendeur', 'client'], vues: ['large', 'client'] },
  meeting: { places: ['orateur'], vues: ['large', 'orateur'] },
  bureau: {
    places: [
      'presentateur',
      'manager',
      'collegue1',
      'collegue2',
      'collegue3',
      'candidat',
      'recruteur',
    ],
    vues: ['large', 'entretien', 'presentation'],
  },
  incubateur: {
    places: ['orateur', ...serie('investisseur', 3), ...serie('public', 6)],
    vues: ['large', 'pitch', 'investisseurs'],
  },
  radio: { places: ['animateur', 'invite', 'realisateur'], vues: ['large', 'micro', 'invite'] },
  theatre: {
    places: ['scene', 'metteuse', ...serie('spectateur', 14)],
    vues: ['large', 'scene', 'public'],
  },
  mairie: {
    places: [
      'orateur',
      'maire',
      'elu1',
      'elu2',
      'opposante',
      ...serie('habitant', 8),
      ...serie('journaliste', 6),
    ],
    vues: ['large', 'orateur', 'salle'],
  },
  fac: {
    places: ['orateur', ...serie('jury', 3), ...serie('etudiant', 12)],
    vues: ['large', 'orateur', 'jury'],
  },
  salle_des_fetes: {
    places: ['orateur', 'honneur1', 'honneur2', ...serie('invite', 10)],
    vues: ['large', 'orateur', 'salle'],
  },
  telephone: { places: ['appelant'], vues: ['appel', 'large'] },
  // The ten places of 2026-11-05.
  gare: {
    places: ['micro', 'guichet', 'client', ...serie('voyageur', 8)],
    vues: ['large', 'micro', 'guichet'],
  },
  bibliotheque: {
    places: ['lecteur', 'bibliothecaire', ...serie('enfant', 8), ...serie('adulte', 4)],
    vues: ['large', 'lecteur', 'enfants'],
  },
  studio_tv: {
    places: ['invite', 'presentatrice', 'chroniqueur', ...serie('public', 8)],
    vues: ['large', 'invite', 'presentatrice', 'public'],
  },
  banque: { places: ['client', 'conseiller', 'directrice'], vues: ['large', 'bureau'] },
  ecole: {
    places: ['tableau', 'maitresse', 'parent', ...serie('eleve', 12)],
    vues: ['large', 'tableau', 'classe'],
  },
  restaurant: {
    places: [
      'convive',
      'face',
      'voisin_gauche',
      'voisin_droite',
      'serveur',
      'patron',
      ...serie('client', 6),
    ],
    vues: ['large', 'table', 'serveur'],
  },
  vestiaire: {
    places: ['coach', 'capitaine', ...serie('joueur', 10)],
    vues: ['large', 'coach', 'equipe'],
  },
  auditorium: {
    places: ['orateur', 'moderatrice', ...serie('public', 16)],
    vues: ['large', 'orateur', 'public'],
  },
  cabinet: {
    places: ['medecin', 'patient', 'accompagnant'],
    vues: ['large', 'medecin', 'patient'],
  },
  musee: {
    places: ['guide', 'gardien', ...serie('visiteur', 8)],
    vues: ['large', 'guide', 'groupe'],
  },
  portrait: { places: ['modele'], vues: ['face', 'tete'] },
} as const satisfies Record<string, { places: readonly string[]; vues: readonly string[] }>
export type CleDecor = keyof typeof PLACES_DECORS

export function estCleDecor(cle: string): cle is CleDecor {
  return Object.prototype.hasOwnProperty.call(PLACES_DECORS, cle)
}

/** The person in a distribution, whoever plays. */
export const CLE_TOI = 'toi'

/**
 * How « toi » looks before the person makes their character: the city's default, used wherever
 * a stage is drawn without a person (the admin's previews).
 */
export const APPARENCE_TOI_PAR_DEFAUT: ApparenceVille = {
  peau: '#a0643f',
  cheveux: { style: 'afro', couleur: '#231c1a' },
  tenue: 'chemise',
  haut: '#FFBD59',
  bas: '#26334f',
  chaussures: '#f4f1ea',
}

// ── Typography ────────────────────────────────────────────────────────────────────────────

/**
 * French typography on a string a person reads: straight apostrophes, a no-break space before
 * « : », a narrow one before « ? ! ; » and inside « », a no-break space between a number and its
 * unit and in thousands. A dash is left where it is, so the checks can refuse it.
 */
export function typographieVille(texte: string): string {
  return (
    texte
      .replace(/[\u2019`]/g, "'")
      .replace(/ +([:])/g, '\u00a0$1')
      .replace(/ +([?!;])/g, '\u202f$1')
      .replace(/([^\s\u00a0\u202f])([?!;])/g, '$1\u202f$2')
      .replace(/«\s*/g, '«\u202f')
      .replace(/\s*»/g, '\u202f»')
      // Not `\b`: after « € » or « % » there is no word boundary, and the space stayed plain.
      .replace(/(\d) (h|€|%|km|m|min|s|dB|ans|décibels)(?![\p{L}\p{N}_])/gu, '$1\u00a0$2')
      .replace(/(\d) (\d{3})\b/g, '$1\u202f$2')
  )
}

/** Keys whose value is a key or a code, never French: the typography leaves them alone. */
const CLES_TECHNIQUES_TYPO = new Set(['cle', 'personnage', 'place', 'mecanique', 'genre'])

/** The typography on every string of a scenario (or any JSON), keys and codes aside. */
export function typographierVille<T>(valeur: T): T {
  if (typeof valeur === 'string') return typographieVille(valeur) as T
  if (Array.isArray(valeur)) return valeur.map((v: unknown) => typographierVille(v)) as T
  if (valeur && typeof valeur === 'object') {
    const o: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(valeur as Record<string, unknown>))
      o[k] = CLES_TECHNIQUES_TYPO.has(k) ? v : typographierVille(v)
    return o as T
  }
  return valeur
}

export const TIRETS = /[–—]/u

// ── Lengths ───────────────────────────────────────────────────────────────────────────────

/** The most characters each field holds where it is read (docs/VILLE-CONTENU.md). */
export const LONGUEURS_SCENARIO = {
  titre: 40,
  accroche: 90,
  situation: 280,
  consigne: 110,
  piece: 28,
  fait: 90,
  explication: 140,
  replique: 160,
  question: 120,
  attendu: 100,
  objectif: 80,
  coulisses: 600,
  reussite: 600,
  conseil: 120,
  texte: 900,
  segment: 90,
  pourquoi: 120,
  situation_carte: 120,
  reponse_carte: 90,
  point: 80,
  element: 90,
} as const
export type ChampLongueur = keyof typeof LONGUEURS_SCENARIO

/**
 * The three the bank is held to (the content generator refuses them): over these, a scene does
 * not reach the phones. The others are flagged for a second look.
 */
export const LONGUEURS_BLOQUANTES: readonly ChampLongueur[] = ['titre', 'accroche', 'situation']

export interface Depassement {
  /** Where the field is, as a dotted path from the scenario (`etapes.1.consigne`); `titre` is the row's. */
  chemin: string
  champ: ChampLongueur
  /** The step it belongs to, from 0; null for the scenario's own fields. */
  etape: number | null
  longueur: number
  max: number
}

/** Every field longer than it can be read. */
export function longueursDepassees(titre: string, scenario: Scenario): Depassement[] {
  const trouves: Depassement[] = []
  const voir = (chemin: string, champ: ChampLongueur, valeur: string, etape: number | null) => {
    const max = LONGUEURS_SCENARIO[champ]
    if (valeur.length > max) trouves.push({ chemin, champ, etape, longueur: valeur.length, max })
  }
  voir('titre', 'titre', titre, null)
  voir('accroche', 'accroche', scenario.accroche, null)
  voir('situation', 'situation', scenario.situation, null)
  scenario.etapes.forEach((e, i) => {
    const p = `etapes.${i}`
    voir(`${p}.consigne`, 'consigne', e.consigne, i)
    if ('conseil' in e) voir(`${p}.conseil`, 'conseil', e.conseil, i)
    switch (e.mecanique) {
      case 'plaider':
        e.pieces.forEach((piece, j) => {
          voir(`${p}.pieces.${j}.titre`, 'piece', piece.titre, i)
          voir(`${p}.pieces.${j}.fait`, 'fait', piece.fait, i)
          voir(`${p}.pieces.${j}.explication`, 'explication', piece.explication, i)
        })
        if (e.objection) voir(`${p}.objection.texte`, 'replique', e.objection.texte, i)
        voir(`${p}.decision.gagnee`, 'replique', e.decision.gagnee, i)
        voir(`${p}.decision.perdue`, 'replique', e.decision.perdue, i)
        break
      case 'repondre':
        e.questions.forEach((q, j) => {
          voir(`${p}.questions.${j}.texte`, 'question', q.texte, i)
          voir(`${p}.questions.${j}.conseil`, 'conseil', q.conseil, i)
          q.attendu.forEach((a, k) =>
            voir(`${p}.questions.${j}.attendu.${k}.description`, 'attendu', a.description, i),
          )
        })
        break
      case 'dialoguer':
        voir(`${p}.objectif`, 'objectif', e.objectif, i)
        voir(`${p}.ouverture`, 'replique', e.ouverture, i)
        voir(`${p}.coulisses`, 'coulisses', e.coulisses, i)
        voir(`${p}.reussite`, 'reussite', e.reussite, i)
        break
      case 'dire':
        voir(`${p}.texte`, 'texte', e.texte, i)
        break
      case 'improviser':
        e.attendu.forEach((a, k) =>
          voir(`${p}.attendu.${k}.description`, 'attendu', a.description, i),
        )
        break
      case 'choisir':
        e.manches.forEach((m, j) =>
          m.options.forEach((o, k) =>
            voir(`${p}.manches.${j}.options.${k}.explication`, 'explication', o.explication, i),
          ),
        )
        break
      case 'juger':
        e.options.forEach((o, k) =>
          voir(`${p}.options.${k}.explication`, 'explication', o.explication, i),
        )
        break
      case 'observer':
        e.details.forEach((d, k) =>
          voir(`${p}.details.${k}.description`, 'attendu', d.description, i),
        )
        break
      case 'couper':
        e.passages.forEach((passage, j) => {
          passage.segments.forEach((seg, k) => {
            voir(`${p}.passages.${j}.segments.${k}.texte`, 'segment', seg.texte, i)
            if (seg.pourquoi)
              voir(`${p}.passages.${j}.segments.${k}.pourquoi`, 'pourquoi', seg.pourquoi, i)
          })
          voir(`${p}.passages.${j}.explication`, 'explication', passage.explication, i)
        })
        break
      case 'reflexe':
        e.cartes.forEach((c, j) => {
          voir(`${p}.cartes.${j}.situation`, 'situation_carte', c.situation, i)
          voir(`${p}.cartes.${j}.bonne`, 'reponse_carte', c.bonne, i)
          voir(`${p}.cartes.${j}.mauvaise`, 'reponse_carte', c.mauvaise, i)
          voir(`${p}.cartes.${j}.pourquoi`, 'explication', c.pourquoi, i)
        })
        break
      case 'ecouter_ton':
        e.manches.forEach((m, j) => {
          voir(`${p}.manches.${j}.phrase`, 'replique', m.phrase, i)
          voir(`${p}.manches.${j}.question`, 'question', m.question, i)
          m.versions.forEach((v, k) =>
            voir(`${p}.manches.${j}.versions.${k}.explication`, 'explication', v.explication, i),
          )
        })
        break
      case 'lire_salle':
        e.manches.forEach((m, j) => {
          voir(`${p}.manches.${j}.question`, 'question', m.question, i)
          voir(`${p}.manches.${j}.explication`, 'explication', m.explication, i)
        })
        break
      case 'pauses':
        voir(`${p}.texte`, 'texte', e.texte, i)
        break
      case 'memoire':
        e.points.forEach((pt, j) => voir(`${p}.points.${j}`, 'point', pt, i))
        e.leurres.forEach((pt, j) => voir(`${p}.leurres.${j}`, 'point', pt, i))
        break
      case 'tri':
        e.elements.forEach((el, j) => voir(`${p}.elements.${j}.texte`, 'element', el.texte, i))
        break
      default:
        break
    }
  })
  return trouves
}

/**
 * The reasons of « Va à l'essentiel » out of place (2026-11-24): a superfluous piece that does not
 * say why it can go, and a needed piece that carries a reason. The bank refuses both; a draft is
 * sent back once to fix them.
 */
export function pourquoiCouperAReprendre(
  scenario: Scenario,
): { chemin: string; manque: boolean }[] {
  const trouves: { chemin: string; manque: boolean }[] = []
  scenario.etapes.forEach((e, i) => {
    if (e.mecanique !== 'couper') return
    e.passages.forEach((passage, j) =>
      passage.segments.forEach((seg, k) => {
        const chemin = `etapes.${i}.passages.${j}.segments.${k}.pourquoi`
        if (seg.superflu && !seg.pourquoi) trouves.push({ chemin, manque: true })
        if (!seg.superflu && seg.pourquoi) trouves.push({ chemin, manque: false })
      }),
    )
  })
  return trouves
}

// ── A scene drafted for Rebecca (admin, « Créer ») ────────────────────────────────────────

/** A scene as the assistant drafts it and the admin publishes it. */
export const BrouillonSceneSchema = z.object({
  titre: z.string().trim().min(1),
  /** The activity's key (`activites.cle`). */
  activite: z.string().min(1),
  scenario: ScenarioSchema,
})
export type BrouillonScene = z.output<typeof BrouillonSceneSchema>

export const ReponseDicteeSceneSchema = z.object({
  /** Everything she said so far, as transcribed. */
  texte: z.string(),
  brouillon: BrouillonSceneSchema,
  /** What only she can decide, as short questions she answers by voice or text. */
  questions: z.array(z.string()),
  /** What she said that the scene could not use, quoted. */
  incompris: z.array(z.string()),
  /** What the second reading could not fix, one line each, for her to check. */
  alertes: z.array(z.string()).default([]),
  /** What the second reading changed and why, by the field's path, so the draft marks it. */
  corrections: z.array(z.object({ chemin: z.string(), raison: z.string() })).default([]),
})
export type ReponseDicteeScene = z.output<typeof ReponseDicteeSceneSchema>

/** A place as Rebecca corrects it by voice: what the dialog of « Lieux » edits in words. */
export const FicheLieuSchema = z.object({
  nom: z.string().trim().min(1),
  description: z.string().trim().min(1),
  ouverture: OuvertureSchema,
})
export type FicheLieu = z.output<typeof FicheLieuSchema>

export const ReponseDicteeLieuSchema = z.object({
  /** What she said, as transcribed. */
  texte: z.string(),
  /** The place with her change made, everything else as it was. */
  lieu: FicheLieuSchema,
  /** What she said that the place could not use, quoted. */
  incompris: z.array(z.string()),
})
export type ReponseDicteeLieu = z.output<typeof ReponseDicteeLieuSchema>

/** A character as Rebecca corrects it by voice; the voice itself is chosen by ear. */
export const FichePersonnageSchema = z.object({
  nom: z.string().trim().min(1),
  role: z.string().trim().min(1),
  caractere: z.string().trim().min(1),
})
export type FichePersonnage = z.output<typeof FichePersonnageSchema>

export const ReponseDicteePersonnageSchema = z.object({
  texte: z.string(),
  personnage: FichePersonnageSchema,
  incompris: z.array(z.string()),
})
export type ReponseDicteePersonnage = z.output<typeof ReponseDicteePersonnageSchema>

/**
 * The most characters a game's title and line hold on a place's sheet: the line shows on two
 * lines of a phone card, and is cut past them.
 */
export const LONGUEURS_ACTIVITE = { titre: 40, description: 80 } as const

/**
 * A game of the city (an activity) as Rebecca creates or corrects it by voice, in « Jeux »: what
 * the dialog edits in words. A new game comes back from nothing, so a text may be empty and the
 * skills too; the form says what is missing before anything is saved.
 */
export const FicheActiviteSchema = z.object({
  /** The place's key (`lieux.cle`). */
  lieu: z
    .string()
    .regex(/^[a-z0-9][a-z0-9_]*$/)
    .max(60),
  mecanique: MecaniqueSchema,
  titre: z.string().trim(),
  description: z.string().trim(),
  competences: z.array(CompetenceVilleSchema),
})
export type FicheActivite = z.output<typeof FicheActiviteSchema>

export const ReponseDicteeActiviteSchema = z.object({
  /** What she said, as transcribed. */
  texte: z.string(),
  /** The game with her change made, or the new game she described. */
  activite: FicheActiviteSchema,
  /** What she said that the game could not use, quoted. */
  incompris: z.array(z.string()),
})
export type ReponseDicteeActivite = z.output<typeof ReponseDicteeActiviteSchema>
