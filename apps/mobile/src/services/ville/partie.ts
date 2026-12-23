// A play of La Ville from its result to its reopening: what the result sheet shows (the verdict,
// the lines, the silences and filler words heard, the character's decision, the advice), what is
// kept of it on its row (the same, plus the phrases said, as text), what is sent for the written
// retour, and how a row is read back by `/ville/partie/[id]`, old rows included.
import {
  decouperPauses,
  estParlee,
  MomentSchema,
  REGLAGES_RANG,
  ScenarioSchema,
  RetourPartieSchema,
  ResultatPartieLuSchema,
  retourAffichable,
  type Moment,
  type EtapeScene,
  type Rang,
  type RetourPartie,
} from '@leq/domaine'
import { z } from 'zod'

import type { LigneBilan, ResultatEtape } from '@/components/ville/etapes/commun'
import { t, tNombre } from '@/i18n/fr'

import { nombreDecimal, nombreEntier } from '../nombres'

/** « 0:42 »: when something was said, from the start of its step. */
export function instant(s: number): string {
  const total = Math.max(0, Math.floor(s))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

// ── The result ────────────────────────────────────────────────────────────────────────────

export interface ResumePartie {
  gagnee: boolean
  /** What a character decided, in their own words, with the name the scene showed. */
  decision: { par: string; nom: string; texte: string } | null
  /** The advice written for the scene, shown when its last lost step has one. */
  conseil: string | null
  /** The lines of the judged steps, in order. */
  lignes: LigneBilan[]
  /** A judged step was spoken: the result says it is automatic. */
  parle: boolean
}

/** The last judged step decides, as the judge or the crowd showed it. */
export function resumer(
  resultats: readonly ResultatEtape[],
  nom: (cle: string) => string,
): ResumePartie {
  const jugees = resultats.filter((r) => r.gagnee !== null)
  const decision = [...resultats].reverse().find((r) => r.decision)?.decision
  return {
    gagnee: jugees[jugees.length - 1]?.gagnee === true,
    decision: decision ? { ...decision, nom: nom(decision.par) } : null,
    conseil: [...resultats].reverse().find((r) => r.gagnee === false && r.conseil)?.conseil ?? null,
    lignes: jugees.flatMap((r) => r.lignes),
    parle: resultats.some((r) => r.parlee && r.gagnee !== null),
  }
}

/** The two longest silences past what the difficulty allows, each said once. */
export function silencesLongs(
  moments: readonly Moment[],
  blancMaxS: number,
): { t: number; duree: number }[] {
  const vus = new Set<string>()
  return moments
    .filter((m) => m.genre === 'blanc')
    .map((m) => ({ t: m.t, duree: Number(m.detail ?? 0) }))
    .filter((b) => b.duree > blancMaxS)
    .filter((b) => {
      const cle = `${b.t.toFixed(1)}:${b.duree.toFixed(1)}`
      if (vus.has(cle)) return false
      vus.add(cle)
      return true
    })
    .sort((a, b) => b.duree - a.duree)
    .slice(0, 2)
}

/** The filler words heard, in one line: « Mots béquilles : 3 « du coup », 1 « en fait » ». */
export function ligneBequilles(moments: readonly Moment[]): LigneBilan | null {
  const compte = new Map<string, number>()
  for (const m of moments)
    if (m.genre === 'bequille' && m.detail) compte.set(m.detail, (compte.get(m.detail) ?? 0) + 1)
  if (compte.size === 0) return null
  const liste = [...compte.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([mot, n]) => t('ville.resultat.bequille', { n: nombreEntier(n), mot }))
    .join(', ')
  return { texte: t('ville.resultat.bequilles', { liste }), ok: null }
}

/** Every line the result shows under the verdict: the steps', the silences, the filler words. */
export function lignesAffichees(
  lignes: readonly LigneBilan[],
  moments: readonly Moment[],
  rang: Rang,
): LigneBilan[] {
  const silences = silencesLongs(moments, REGLAGES_RANG[rang].blancMaxS).map((b) => ({
    texte: t('ville.resultat.silence', { temps: instant(b.t), duree: nombreDecimal(b.duree) }),
    ok: false,
  }))
  const bequilles = ligneBequilles(moments)
  return [...lignes, ...silences, ...(bequilles ? [bequilles] : [])]
}

/** At most this many moments are kept with a play. */
export const MOMENTS_GARDES = 120

/**
 * What the row keeps in `resultat`: each step with its figures, its lines and the phrases said
 * (text and times), then the advice and the decision the result showed. The retour is added
 * later, once, by `completer_partie`.
 */
export function resultatAStocker(
  resultats: readonly ResultatEtape[],
  resume: ResumePartie,
): Record<string, unknown> {
  return {
    etapes: resultats.map((r) => ({
      mecanique: r.mecanique,
      gagnee: r.gagnee,
      ...r.resultat,
      lignes: r.lignes,
      ...(r.parole ? { phrases: r.parole.phrases.slice(0, 200) } : {}),
      ...(r.parole?.raison ? { raison: r.parole.raison } : {}),
    })),
    conseil: resume.conseil,
    decision: resume.decision,
  }
}

// ── The written retour ────────────────────────────────────────────────────────────────────

/** What the result sheet shows of the written retour. */
export type EtatRetour =
  | { etat: 'aucun' }
  | { etat: 'attente' }
  | { etat: 'pret'; retour: RetourPartie }
  | { etat: 'echec' }

export interface CorpsRetour {
  scenario_id: string
  rang: Rang
  issue: 'gagnee' | 'perdue'
  lignes: { texte: string; ok: boolean | null; detail?: string }[]
  etapes: {
    index: number
    mecanique: string
    gagnee: boolean | null
    phrases: { t: number; texte: string; question?: number }[]
    tours?: { qui: 'personne' | 'personnage'; texte: string }[]
    cites: string[]
    tirage: string[]
    raison?: string
    parole_s: number
    mots_par_minute: number | null
    silences: { t: number; duree: number }[]
    bequilles: { t: number; mot: string }[]
  }[]
}

function couper(texte: string, max: number): string {
  return texte.length <= max ? texte : texte.slice(0, max)
}

/**
 * The request for the written retour, or null when there is nothing to write about: a scene
 * played without a word, or only a warm-up, keeps its lines and its advice as they are.
 */
export function demandeRetour(
  scenarioId: string,
  rang: Rang,
  resultats: readonly ResultatEtape[],
  gagnee: boolean,
  lignes: readonly LigneBilan[],
): CorpsRetour | null {
  const parlees = resultats.flatMap((r, index) =>
    r.parlee && r.parole && r.mecanique !== 'echauffer' ? [{ r, p: r.parole, index }] : [],
  )
  if (parlees.every(({ p }) => p.phrases.every((x) => x.texte.trim() === ''))) return null
  return {
    scenario_id: scenarioId,
    rang,
    issue: gagnee ? 'gagnee' : 'perdue',
    lignes: lignes.slice(0, 40).map((l) => ({
      texte: couper(l.texte, 300),
      ok: l.ok,
      ...(l.detail ? { detail: couper(l.detail, 400) } : {}),
    })),
    etapes: parlees.map(({ r, p, index }) => ({
      index,
      mecanique: r.mecanique,
      gagnee: r.gagnee,
      phrases: p.phrases
        .filter((x) => x.texte.trim() !== '')
        .slice(0, 200)
        .map((x) => ({ ...x, t: Math.min(3600, x.t), texte: couper(x.texte, 600) })),
      ...(p.tours
        ? {
            tours: p.tours
              .slice(-24)
              .map((x) => ({ qui: x.qui, texte: couper(x.texte, 1200) }))
              .filter((x) => x.texte.trim() !== ''),
          }
        : {}),
      cites: (p.cites ?? []).slice(0, 40).map((c) => couper(c, 80)),
      tirage: (p.tirage ?? []).slice(0, 4).map((c) => couper(c, 300)),
      ...(p.raison ? { raison: couper(p.raison, 600) } : {}),
      parole_s: Math.min(3600, p.paroleS),
      mots_par_minute: p.motsParMinute === null ? null : Math.min(600, p.motsParMinute),
      silences: p.silences
        .slice(0, 60)
        .map((s) => ({ t: Math.min(3600, s.t), duree: Math.min(600, s.duree) })),
      bequilles: p.bequilles
        .slice(0, 120)
        .map((b) => ({ t: Math.min(3600, b.t), mot: couper(b.mot, 40) })),
    })),
  }
}

/** A retour as the server answered it, or null when it has nothing to show. */
export function lireRetour(brut: unknown): RetourPartie | null {
  const lu = RetourPartieSchema.safeParse(brut)
  return lu.success && retourAffichable(lu.data) ? lu.data : null
}

/**
 * Joins a play's row and its retour, whichever arrives first, and saves the retour on the row
 * once both are there. The save is tried twice; past that, the play keeps its lines and advice.
 */
export function lienRetour(sauver: (id: string, retour: RetourPartie) => Promise<unknown>) {
  let id: string | null = null
  let retour: RetourPartie | null = null
  let fait = false
  const essayer = () => {
    if (fait || id === null || retour === null) return
    fait = true
    const [x, r] = [id, retour]
    void sauver(x, r).catch(() => {
      setTimeout(() => void sauver(x, r).catch(() => undefined), 4000)
    })
  }
  return {
    ligne(x: string) {
      id = x
      essayer()
    },
    retour(r: RetourPartie) {
      retour = r
      essayer()
    },
  }
}

// ── A play read back ──────────────────────────────────────────────────────────────────────

const Nombre = z.union([z.number(), z.string()]).transform((v) => Number(v))

export const LignePartieSchema = z.object({
  id: z.string(),
  scenario_id: z.string(),
  rang: z.number(),
  issue: z.string(),
  duree_s: Nombre,
  mesures: z.unknown(),
  moments: z.unknown(),
  resultat: z.unknown(),
  parlee: z.boolean(),
  joue_le: z.string(),
  scenario: z.object({ titre: z.string(), contenu: z.unknown().optional() }).nullable(),
  activite: z
    .object({
      titre: z.string(),
      cle_lieu: z.string().nullable().optional(),
      lieu: z.object({ nom: z.string() }).nullable(),
    })
    .nullable(),
})

const MesuresSchema = z.object({
  duree_parole_s: Nombre.optional(),
  blancs: Nombre.optional(),
  mots_par_minute: Nombre.nullable().optional(),
  bequilles: Nombre.optional(),
})

export interface PartieVue {
  id: string
  scenarioId: string
  /** Null when the scene is no longer one the person may open. */
  titreScene: string | null
  activite: string | null
  lieu: string | null
  /** The place's key, for its picture. */
  cleLieu: string | null
  rang: Rang
  issue: 'gagnee' | 'perdue' | 'interrompue'
  joueLe: string
  parlee: boolean
  /** The lines the result showed; empty on a row written before they were kept. */
  lignes: LigneBilan[]
  moments: Moment[]
  conseil: string | null
  decision: { par: string; nom: string; texte: string } | null
  retour: RetourPartie | null
  /** What a silent step got wrong, with the right answer and why, from the scene's content. */
  revue: BlocRevue[]
  mesures: {
    paroleS: number | null
    blancs: number | null
    motsParMinute: number | null
    bequilles: number | null
  }
}

function rangDe(n: number): Rang {
  return (n >= 1 && n <= 4 ? Math.round(n) : 1) as Rang
}

function fini(n: number | null | undefined): number | null {
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

/** A row of `parties` with its scene, activity and place, as the screen reads it. */
export function lirePartie(brut: unknown): PartieVue {
  const ligne = LignePartieSchema.parse(brut)
  const resultat = ResultatPartieLuSchema.safeParse(ligne.resultat ?? {})
  const r = resultat.success ? resultat.data : { etapes: [], conseil: null, decision: null }
  const moments = Array.isArray(ligne.moments)
    ? ligne.moments.flatMap((m) => {
        const lu = MomentSchema.safeParse(m)
        return lu.success ? [lu.data] : []
      })
    : []
  const mesures = MesuresSchema.safeParse(ligne.mesures ?? {})
  const m = mesures.success ? mesures.data : {}
  const issue =
    ligne.issue === 'gagnee' || ligne.issue === 'perdue' || ligne.issue === 'interrompue'
      ? ligne.issue
      : 'perdue'
  return {
    id: ligne.id,
    scenarioId: ligne.scenario_id,
    titreScene: ligne.scenario?.titre ?? null,
    activite: ligne.activite?.titre ?? null,
    lieu: ligne.activite?.lieu?.nom ?? null,
    cleLieu: ligne.activite?.cle_lieu ?? null,
    rang: rangDe(ligne.rang),
    issue,
    joueLe: ligne.joue_le,
    parlee: ligne.parlee,
    lignes: r.etapes
      .filter((e) => e.gagnee !== null)
      .flatMap((e) => e.lignes ?? [])
      .map((l) => ({ texte: l.texte, ok: l.ok, ...(l.detail ? { detail: l.detail } : {}) })),
    moments,
    conseil: r.conseil ?? null,
    decision: r.decision ?? null,
    retour: lireRetour(r.retour),
    revue: revueDe(ligne.scenario?.contenu, r.etapes),
    mesures: {
      paroleS: fini(m.duree_parole_s),
      blancs: fini(m.blancs),
      motsParMinute: fini(m.mots_par_minute),
      bequilles: fini(m.bequilles),
    },
  }
}

function duree(s: number): string {
  const total = Math.round(s)
  const minutes = Math.floor(total / 60)
  return minutes > 0
    ? t('ville.partie.dureeMinutes', { m: minutes, s: total % 60 })
    : t('ville.partie.dureeSecondes', { s: total })
}

/**
 * What an old row can still say: its measures, as plain facts. A row that kept its lines shows
 * those instead, as its result did.
 */
export function lignesMesures(p: PartieVue): LigneBilan[] {
  if (!p.parlee) return []
  const m = p.mesures
  const lignes: LigneBilan[] = []
  if (m.paroleS !== null && m.paroleS > 0)
    lignes.push({ texte: t('ville.partie.parole', { duree: duree(m.paroleS) }), ok: null })
  if (m.motsParMinute !== null && m.motsParMinute > 0)
    lignes.push({ texte: t('ville.partie.debit', { n: nombreEntier(m.motsParMinute) }), ok: null })
  if (m.blancs !== null)
    lignes.push({
      texte:
        m.blancs === 0
          ? t('ville.partie.aucunBlanc')
          : tNombre(m.blancs, 'ville.partie.unBlanc', 'ville.partie.blancs'),
      ok: null,
    })
  if (m.bequilles !== null)
    lignes.push({
      texte:
        m.bequilles === 0
          ? t('ville.partie.aucuneBequille')
          : tNombre(m.bequilles, 'ville.partie.uneBequille', 'ville.partie.bequilles'),
      ok: null,
    })
  return lignes
}

// ── What to look at again ─────────────────────────────────────────────────────────────────

/** One thing a silent step got wrong: where it was, the right answer, and why. */
export interface ElementRevue {
  question?: string | undefined
  reponse?: string | undefined
  explication?: string | undefined
}

export interface BlocRevue {
  /** The step's instruction, shown when the scene had more than one such step. */
  consigne: string
  elements: ElementRevue[]
}

type EtapeLue = Record<string, unknown> & { mecanique: string; gagnee?: boolean | null | undefined }

const nombres = (v: unknown): number[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === 'number' ? x : -1)) : []

/**
 * The review of a play's silent steps: for each, what the person missed and the right answer,
 * read from the scene's own content and the figures the step kept (which cards, which choices).
 * A step done without a mistake adds nothing; a spoken step has its written retour instead.
 */
export function revueDe(contenu: unknown, etapes: readonly EtapeLue[]): BlocRevue[] {
  const lu = ScenarioSchema.safeParse(contenu)
  if (!lu.success) return []
  const blocs: BlocRevue[] = []
  lu.data.etapes.forEach((etape: EtapeScene, i) => {
    const jouee = etapes[i]
    if (!jouee || jouee.mecanique !== etape.mecanique || estParlee(etape.mecanique)) return
    const elements = elementsDe(etape, jouee)
    if (elements.length > 0) blocs.push({ consigne: etape.consigne, elements })
  })
  return blocs
}

function elementsDe(etape: EtapeScene, jouee: EtapeLue): ElementRevue[] {
  const erreurs = typeof jouee.erreurs === 'number' ? jouee.erreurs : null
  switch (etape.mecanique) {
    case 'couper':
      if (erreurs === 0) return []
      return etape.passages.map((p) => ({
        reponse: p.segments
          .filter((s) => !s.superflu)
          .map((s) => s.texte)
          .join(' '),
        explication: p.explication,
      }))
    case 'reflexe': {
      const reponses = Array.isArray(jouee.reponses) ? jouee.reponses : []
      return etape.cartes.flatMap((c, i) =>
        reponses[i] === true
          ? []
          : [{ question: c.situation, reponse: c.bonne, explication: c.pourquoi }],
      )
    }
    case 'ecouter_ton': {
      const choix = nombres(jouee.choix)
      return etape.manches.flatMap((m, i) => {
        if (m.versions[choix[i] ?? -1]?.juste === true) return []
        const juste = m.versions.find((v) => v.juste)
        return [{ question: m.question, reponse: m.phrase, explication: juste?.explication }]
      })
    }
    case 'lire_salle': {
      const reussies = Array.isArray(jouee.reussies) ? jouee.reussies : []
      return etape.manches.flatMap((m, i) =>
        reussies[i] === true
          ? []
          : [
              {
                question: m.question,
                reponse: m.ensuite?.options.find((o) => o.juste)?.texte,
                explication: m.explication,
              },
            ],
      )
    }
    case 'pauses': {
      if (jouee.gagnee === true) return []
      const { mots, marques } = decouperPauses(etape.texte)
      return [{ reponse: mots.map((m, i) => (marques.includes(i) ? `${m} |` : m)).join(' ') }]
    }
    case 'memoire':
      if (erreurs === 0) return []
      return [{ reponse: etape.points.map((p, i) => `${i + 1}. ${p}`).join('\n') }]
    case 'tri':
      if (erreurs === 0) return []
      return etape.categories.map((c) => ({
        question: c.nom,
        reponse: etape.elements
          .filter((e) => e.categorie === c.cle)
          .map((e) => e.texte)
          .join(' · '),
      }))
    case 'ordonner':
      if (erreurs === 0) return []
      return [{ reponse: etape.morceaux.map((m, i) => `${i + 1}. ${m.texte}`).join('\n') }]
    case 'choisir': {
      const choix = Array.isArray(jouee.choix) ? jouee.choix : []
      return etape.manches.flatMap((m, i) => {
        const pris = nombres(choix[i])
        const justes = m.options.flatMap((o, k) => (o.juste ? [k] : []))
        const bon = justes.length === pris.length && justes.every((k) => pris.includes(k))
        if (bon) return []
        const options = m.options.filter((o) => o.juste)
        return [
          {
            question: m.question,
            reponse: options.map((o) => o.texte).join(' · '),
            explication: options.map((o) => o.explication).join(' '),
          },
        ]
      })
    }
    case 'juger': {
      const pris = typeof jouee.choix === 'number' ? jouee.choix : -1
      if (etape.options[pris]?.faible === true) return []
      const faible = etape.options.find((o) => o.faible)
      return faible
        ? [{ question: etape.question, reponse: faible.texte, explication: faible.explication }]
        : []
    }
    default:
      return []
  }
}
