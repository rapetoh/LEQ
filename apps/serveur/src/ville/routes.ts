// La Ville's HTTP surface on temps-reel, for a signed-in person: judge a phrase, hear a character
// answer, get a written line spoken, prepare a real moment, write the retour of a spoken scene.
// Each route reads the scenario itself
// (what a person may read, by the same rule as row-level security), so the targets and the
// characters' briefs come from the database, never from the phone.
import {
  CibleSchema,
  estParlee,
  MecaniqueSchema,
  RegistreTonSchema,
  ScenarioSchema,
  type Cible,
  type Rang,
  type RegistreTon,
  type Scenario,
} from '@leq/domaine'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Hono } from 'hono'
import { z } from 'zod'

import type { Executeur } from '../db.js'
import type { ConfigElevenLabs } from '../elevenlabs/voix.js'
import type { ConfigOpenAI } from '../openai/client.js'
import { jugerPhrase, repliquer, tourDebat, verdictDebat } from './modele.js'
import { ecrireRendezVous } from './rendezVous.js'
import type { MesureTon, MesureurTon, Remodeleur } from './registres.js'
import { ecrireRetour, redacteurOpenAI, RetourVide, type RedacteurRetour } from './retour.js'
import { synthetiser, voixDe } from './voix.js'

export interface DependancesVille {
  utilisateurDuJeton(jeton: string): Promise<string | null>
  db: Executeur
  openai: ConfigOpenAI
  /** The characters' voices (ADR-014); without it they are OpenAI's. */
  elevenlabs?: ConfigElevenLabs | null
  supabase: SupabaseClient
  /** Writes the retour of a scene; the OpenAI model by default, a fake one in tests. */
  retour?: RedacteurRetour
  /**
   * Measures a take of « Le ton juste » against its register (ffmpeg and Praat); without it a
   * tone is said once, unchecked.
   */
  mesurerTon?: MesureurTon
  /** Reshapes a take that missed its register (Praat) before a new one is asked for. */
  remodelerTon?: Remodeleur
  /** Told how each new take of a tone measured. */
  journalTon?: (p: {
    registre: RegistreTon
    mesure: MesureTon | null
    essais: number
    atteint: boolean
    remodelee?: boolean | undefined
  }) => void
}

/**
 * The register of a tone, read from the scenarios that use it: a phone built before registers
 * existed sends the tone alone, and its takes are checked all the same.
 */
async function registreDuTon(db: Executeur, ton: string): Promise<RegistreTon | undefined> {
  const r = await db.query<{ registre: string | null }>(
    `select v->>'registre' as registre
       from public.scenarios s
            cross join lateral jsonb_array_elements(s.contenu->'etapes') e
            cross join lateral jsonb_array_elements(e->'manches') m
            cross join lateral jsonb_array_elements(m->'versions') v
      where s.actif and e->>'mecanique' = 'ecouter_ton'
        and v->>'ton' = $1 and v->>'registre' is not null
      limit 1`,
    [ton],
  )
  const lu = RegistreTonSchema.safeParse(r.rows[0]?.registre)
  return lu.success ? lu.data : undefined
}

/**
 * Requests a person may make per minute on each route, « Ton vrai rendez-vous » per day, and
 * written retours per day (one per spoken scene: sixty is a long evening of play).
 */
// A phrase is read while it is spoken (every few words) and again when it ends: about two
// readings a second at most for someone who talks fast.
export const PLAFONDS = {
  phrase: 180,
  replique: 30,
  voix: 120,
  dire: 40,
  rendezVousJour: 5,
  retourJour: 60,
}

class Plafond {
  private readonly compte = new Map<string, { debut: number; n: number }>()
  constructor(
    private readonly n: number,
    private readonly fenetreMs = 60_000,
  ) {}
  passe(uid: string): boolean {
    const maintenant = Date.now()
    const c = this.compte.get(uid)
    if (!c || maintenant - c.debut > this.fenetreMs) {
      this.compte.set(uid, { debut: maintenant, n: 1 })
      return true
    }
    c.n += 1
    return c.n <= this.n
  }
}

/**
 * A tier's spoken scenes a day (`formules.scenes_parlees_par_jour`, 0 for no limit). A scene is
 * counted when it ends, so the one under way is judged to its end; a phone that starts one more
 * than its tier gives gets its phrases refused here, as its own screen refuses the scene. The
 * answer is kept a minute: a phrase read twice a second costs one query a minute.
 */
export class VoixHaute {
  private readonly lu = new Map<string, { reste: boolean; jusqua: number }>()
  constructor(
    private readonly db: Executeur,
    private readonly dureeMs = 60_000,
  ) {}
  async reste(uid: string): Promise<boolean> {
    const maintenant = Date.now()
    const garde = this.lu.get(uid)
    if (garde && garde.jusqua > maintenant) return garde.reste
    const r = await this.db.query<{ reste: boolean }>(
      `select f.scenes_parlees_par_jour = 0
              or public.scenes_parlees_du_jour($1::uuid) < f.scenes_parlees_par_jour as reste
         from public.droits_formule($1::uuid) f`,
      [uid],
    )
    const reste = r.rows[0]?.reste ?? true
    this.lu.set(uid, { reste, jusqua: maintenant + this.dureeMs })
    return reste
  }
}

async function lireScenario(
  db: Executeur,
  id: string,
  uid: string,
): Promise<{ titre: string; contenu: Scenario } | null> {
  const r = await db.query<{ titre: string; contenu: unknown }>(
    `select titre, contenu from public.scenarios
      where id = $1 and actif and (publie_le is null or publie_le <= now())
        and (proprietaire_id is null or proprietaire_id = $2)`,
    [id, uid],
  )
  const ligne = r.rows[0]
  if (!ligne) return null
  const lu = ScenarioSchema.safeParse(ligne.contenu)
  return lu.success ? { titre: ligne.titre, contenu: lu.data } : null
}

async function lirePersonnage(
  db: Executeur,
  cle: string,
): Promise<{ nom: string; caractere: string; voix: string } | null> {
  const r = await db.query<{ nom: string; caractere: string; voix: string }>(
    'select nom, caractere, voix from public.personnages where cle = $1',
    [cle],
  )
  return r.rows[0] ?? null
}

const Tour = z.object({ qui: z.enum(['personne', 'personnage']), texte: z.string().max(1200) })
const CorpsPhrase = z.object({
  scenario_id: z.uuid(),
  etape: z.int().min(0).max(5),
  question: z.int().min(0).max(10).optional(),
  /** Only for a told story: the cards drawn on the phone. */
  cartes: z.array(CibleSchema).max(4).optional(),
  // A phrase is cut at 45 words by the phone since build 62; build 61 and earlier sent a whole
  // breathless answer as one block, refused here at 600 characters (2026-11-27). The judge reads
  // a long one as well as a short one.
  contexte: z.array(z.string().max(4000)).max(12).default([]),
  phrase: z.string().min(1).max(4000),
})
const CorpsReplique = z.object({
  scenario_id: z.uuid(),
  etape: z.int().min(0).max(5),
  historique: z.array(Tour).max(24),
  phrase: z.string().min(1).max(1200),
  dernier: z.boolean().default(false),
  /** False: the reply comes back as text at once; the phone asks for its voice with /ville/dire. */
  audio: z.boolean().default(true),
})
const CorpsVoix = z.object({
  personnage: z.string().max(60),
  texte: z.string().min(1).max(400),
  /** How to say it, for « Le ton juste »: an instruction to the voice. */
  ton: z.string().max(300).optional(),
  /** The register that take is measured against; read from the scenarios when absent. */
  registre: RegistreTonSchema.optional(),
})
const CorpsDire = z.object({ personnage: z.string().max(60), texte: z.string().min(1).max(1200) })
const CorpsRendezVous = z.object({ description: z.string().min(20).max(800) })

const Moment = z.number().min(0).max(3600)
const EtapeRetour = z.object({
  /** The step's index in the scenario. */
  index: z.int().min(0).max(5),
  mecanique: MecaniqueSchema,
  gagnee: z.boolean().nullable(),
  /** What the person said, as the phone recognised it: text and time, never audio. */
  phrases: z
    .array(
      z.object({
        t: Moment,
        texte: z.string().trim().min(1).max(4000),
        question: z.int().min(0).max(10).optional(),
      }),
    )
    .max(200),
  tours: z.array(Tour).max(24).optional(),
  cites: z.array(z.string().max(80)).max(40).default([]),
  tirage: z.array(z.string().max(300)).max(4).default([]),
  raison: z.string().max(600).optional(),
  parole_s: Moment,
  mots_par_minute: z.number().min(0).max(600).nullable(),
  silences: z
    .array(z.object({ t: Moment, duree: z.number().min(0).max(600) }))
    .max(60)
    .default([]),
  bequilles: z
    .array(z.object({ t: Moment, mot: z.string().min(1).max(40) }))
    .max(120)
    .default([]),
})
export const CorpsRetour = z.object({
  scenario_id: z.uuid(),
  rang: z.int().min(1).max(4),
  /** The verdict the phone computed and showed: the retour explains it, never changes it. */
  issue: z.enum(['gagnee', 'perdue']),
  /** The result lines the person read. */
  lignes: z
    .array(
      z.object({
        texte: z.string().max(300),
        ok: z.boolean().nullable(),
        detail: z.string().max(400).optional(),
      }),
    )
    .max(40),
  etapes: z.array(EtapeRetour).min(1).max(4),
})

/** The characters a step puts on stage, by key: the names the retour calls them by. */
function personnagesDe(scenario: Scenario): string[] {
  const cles = new Set<string>()
  for (const e of scenario.etapes) {
    if (e.mecanique === 'plaider') {
      cles.add(e.juge)
      if (e.objection) cles.add(e.objection.par)
    }
    if (e.mecanique === 'repondre') cles.add(e.par)
    if (e.mecanique === 'dialoguer') cles.add(e.avec)
    if (e.mecanique === 'debattre') cles.add(e.adversaire)
  }
  return [...cles]
}

/** What a phrase of a step can carry, read from the scenario. */
function ciblesDeLEtape(
  scenario: Scenario,
  etape: number,
  question: number | undefined,
  cartes: Cible[] | undefined,
): Cible[] {
  const e = scenario.etapes[etape]
  if (!e) return []
  switch (e.mecanique) {
    case 'plaider':
      return e.pieces.map((p) => ({ cle: p.cle, description: p.fait }))
    case 'repondre':
      return e.questions[question ?? 0]?.attendu ?? []
    case 'improviser':
      return e.attendu
    case 'raconter':
      return cartes ?? []
    default:
      return []
  }
}

export function routesVille(app: Hono, d: DependancesVille): void {
  const plafonds = {
    phrase: new Plafond(PLAFONDS.phrase),
    replique: new Plafond(PLAFONDS.replique),
    voix: new Plafond(PLAFONDS.voix),
    dire: new Plafond(PLAFONDS.dire),
    retour: new Plafond(PLAFONDS.retourJour, 24 * 3600_000),
  }
  const redacteur = d.retour ?? redacteurOpenAI(d.openai)
  const voixHaute = new VoixHaute(d.db)
  const voix = { openai: d.openai, elevenlabs: d.elevenlabs ?? null }
  const qui = async (jeton: string | undefined) => {
    const t = (jeton ?? '').replace(/^Bearer\s+/i, '')
    return t === '' ? null : d.utilisateurDuJeton(t)
  }

  app.post('/ville/phrase', async (c) => {
    const uid = await qui(c.req.header('authorization'))
    if (!uid) return c.json({ ok: false, erreur: 'interdit' }, 401)
    if (!plafonds.phrase.passe(uid)) return c.json({ ok: false, erreur: 'trop_vite' }, 429)
    const corps = CorpsPhrase.safeParse(await c.req.json().catch(() => null))
    if (!corps.success) return c.json({ ok: false, erreur: 'requete' }, 400)
    if (!(await voixHaute.reste(uid))) return c.json({ ok: false, erreur: 'voix_haute' }, 403)
    const s = await lireScenario(d.db, corps.data.scenario_id, uid)
    if (!s) return c.json({ ok: false, erreur: 'introuvable' }, 404)
    const cibles = ciblesDeLEtape(
      s.contenu,
      corps.data.etape,
      corps.data.question,
      corps.data.cartes,
    )
    const cites = await jugerPhrase(d.openai, {
      cibles,
      contexte: corps.data.contexte,
      phrase: corps.data.phrase,
      situation: s.contenu.situation,
    })
    return c.json({ ok: true, cites })
  })

  app.post('/ville/replique', async (c) => {
    const uid = await qui(c.req.header('authorization'))
    if (!uid) return c.json({ ok: false, erreur: 'interdit' }, 401)
    if (!plafonds.replique.passe(uid)) return c.json({ ok: false, erreur: 'trop_vite' }, 429)
    const corps = CorpsReplique.safeParse(await c.req.json().catch(() => null))
    if (!corps.success) return c.json({ ok: false, erreur: 'requete' }, 400)
    if (!(await voixHaute.reste(uid))) return c.json({ ok: false, erreur: 'voix_haute' }, 403)
    const s = await lireScenario(d.db, corps.data.scenario_id, uid)
    const etape = s?.contenu.etapes[corps.data.etape]
    if (!s || !etape) return c.json({ ok: false, erreur: 'introuvable' }, 404)
    if (etape.mecanique === 'dialoguer') {
      const p = await lirePersonnage(d.db, etape.avec)
      if (!p) return c.json({ ok: false, erreur: 'introuvable' }, 404)
      const r = await repliquer(d.openai, {
        etape,
        situation: s.contenu.situation,
        personnage: p,
        historique: corps.data.historique,
        phrase: corps.data.phrase,
        dernierTour: corps.data.dernier,
      })
      const audio = corps.data.audio
        ? await synthetiser(voix, p.voix, r.texte, undefined, {}, true).catch(() => null)
        : null
      return c.json({ ok: true, ...r, audio: audio ? Buffer.from(audio).toString('base64') : null })
    }
    if (etape.mecanique === 'debattre') {
      const p = await lirePersonnage(d.db, etape.adversaire)
      if (!p) return c.json({ ok: false, erreur: 'introuvable' }, 404)
      if (corps.data.dernier) {
        const v = await verdictDebat(d.openai, {
          etape,
          adversaire: p.nom,
          historique: [...corps.data.historique, { qui: 'personne', texte: corps.data.phrase }],
        })
        return c.json({ ok: true, verdict: v })
      }
      const r = await tourDebat(d.openai, {
        etape,
        adversaire: p,
        historique: corps.data.historique,
        phrase: corps.data.phrase,
      })
      const audio = corps.data.audio
        ? await synthetiser(voix, p.voix, r.texte, undefined, {}, true).catch(() => null)
        : null
      return c.json({ ok: true, ...r, audio: audio ? Buffer.from(audio).toString('base64') : null })
    }
    return c.json({ ok: false, erreur: 'requete' }, 400)
  })

  app.post('/ville/voix', async (c) => {
    const uid = await qui(c.req.header('authorization'))
    if (!uid) return c.json({ ok: false, erreur: 'interdit' }, 401)
    if (!plafonds.voix.passe(uid)) return c.json({ ok: false, erreur: 'trop_vite' }, 429)
    const corps = CorpsVoix.safeParse(await c.req.json().catch(() => null))
    if (!corps.success) return c.json({ ok: false, erreur: 'requete' }, 400)
    const p = await lirePersonnage(d.db, corps.data.personnage)
    if (!p) return c.json({ ok: false, erreur: 'introuvable' }, 404)
    const { texte, ton } = corps.data
    const registre = ton
      ? (corps.data.registre ?? (await registreDuTon(d.db, ton).catch(() => undefined)))
      : undefined
    const url = await voixDe(voix, d.supabase, p.voix, texte, ton, {
      registre,
      mesurer: d.mesurerTon,
      remodeler: d.remodelerTon,
      ...(d.journalTon ? { surPrise: d.journalTon } : {}),
    })
    return c.json({ ok: true, url })
  })

  // A character's reply spoken now, for a conversation: the phone already shows the text.
  app.post('/ville/dire', async (c) => {
    const uid = await qui(c.req.header('authorization'))
    if (!uid) return c.json({ ok: false, erreur: 'interdit' }, 401)
    if (!plafonds.dire.passe(uid)) return c.json({ ok: false, erreur: 'trop_vite' }, 429)
    const corps = CorpsDire.safeParse(await c.req.json().catch(() => null))
    if (!corps.success) return c.json({ ok: false, erreur: 'requete' }, 400)
    const p = await lirePersonnage(d.db, corps.data.personnage)
    if (!p) return c.json({ ok: false, erreur: 'introuvable' }, 404)
    const audio = await synthetiser(voix, p.voix, corps.data.texte, undefined, {}, true)
    return c.json({ ok: true, audio: Buffer.from(audio).toString('base64') })
  })

  // The written retour of a spoken scene. The phone has shown the verdict already and writes the
  // play to the ledger at once; this answers a few seconds later, or fails and the phone keeps
  // the advice written for the scene. The scene's content comes from the database.
  app.post('/ville/retour', async (c) => {
    const uid = await qui(c.req.header('authorization'))
    if (!uid) return c.json({ ok: false, erreur: 'interdit' }, 401)
    if (!plafonds.retour.passe(uid)) return c.json({ ok: false, erreur: 'plafond' }, 429)
    const corps = CorpsRetour.safeParse(await c.req.json().catch(() => null))
    if (!corps.success) return c.json({ ok: false, erreur: 'requete' }, 400)
    const s = await lireScenario(d.db, corps.data.scenario_id, uid)
    if (!s) return c.json({ ok: false, erreur: 'introuvable' }, 404)
    // Each step has to be the scenario's own, spoken, and said only once.
    const indices = new Set<number>()
    for (const e of corps.data.etapes) {
      const etape = s.contenu.etapes[e.index]
      if (
        !etape ||
        etape.mecanique !== e.mecanique ||
        !estParlee(e.mecanique) ||
        indices.has(e.index)
      )
        return c.json({ ok: false, erreur: 'requete' }, 400)
      indices.add(e.index)
    }
    if (corps.data.etapes.every((e) => e.phrases.length === 0))
      return c.json({ ok: false, erreur: 'requete' }, 400)
    const cles = personnagesDe(s.contenu)
    const noms = new Map<string, string>()
    if (cles.length > 0) {
      const r = await d.db.query<{ cle: string; nom: string }>(
        'select cle, nom from public.personnages where cle = any($1)',
        [cles],
      )
      for (const ligne of r.rows) noms.set(ligne.cle, ligne.nom)
    }
    try {
      const retour = await ecrireRetour(redacteur, {
        titre: s.titre,
        scenario: s.contenu,
        rang: corps.data.rang as Rang,
        issue: corps.data.issue,
        lignes: corps.data.lignes,
        etapes: corps.data.etapes,
        noms,
      })
      return c.json({ ok: true, retour })
    } catch (e) {
      return c.json({ ok: false, erreur: e instanceof RetourVide ? 'vide' : 'modele' }, 502)
    }
  })

  app.post('/ville/rendez-vous', async (c) => {
    const uid = await qui(c.req.header('authorization'))
    if (!uid) return c.json({ ok: false, erreur: 'interdit' }, 401)
    const corps = CorpsRendezVous.safeParse(await c.req.json().catch(() => null))
    if (!corps.success) return c.json({ ok: false, erreur: 'requete' }, 400)
    const deja = await d.db.query<{ n: string }>(
      "select count(*) as n from public.scenarios where proprietaire_id = $1 and cree_le > now() - interval '1 day'",
      [uid],
    )
    if (Number(deja.rows[0]?.n ?? 0) >= PLAFONDS.rendezVousJour)
      return c.json({ ok: false, erreur: 'plafond' }, 429)
    const { titre, activite, contenu } = await ecrireRendezVous(d.openai, corps.data.description)
    const r = await d.db.query<{ id: string }>(
      `insert into public.scenarios (cle, activite_id, titre, contenu, origine, proprietaire_id, provisoire)
       select 'perso_' || replace(gen_random_uuid()::text, '-', ''), a.id, $1, $2::jsonb, 'personnel', $3, false
         from public.activites a where a.cle = $4
       returning id`,
      [titre, JSON.stringify(contenu), uid, activite],
    )
    const id = r.rows[0]?.id
    if (!id) return c.json({ ok: false, erreur: 'echec' }, 500)
    return c.json({ ok: true, scenario_id: id, titre })
  })
}
