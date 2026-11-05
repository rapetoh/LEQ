// La Ville's HTTP surface on temps-reel, for a signed-in person: judge a phrase, hear a character
// answer, get a written line spoken, prepare a real moment. Each route reads the scenario itself
// (what a person may read, by the same rule as row-level security), so the targets and the
// characters' briefs come from the database, never from the phone.
import { CibleSchema, ScenarioSchema, type Cible, type Scenario } from '@leq/domaine'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Hono } from 'hono'
import { z } from 'zod'

import type { Executeur } from '../db.js'
import type { ConfigOpenAI } from '../openai/client.js'
import { jugerPhrase, repliquer, tourDebat, verdictDebat } from './modele.js'
import { ecrireRendezVous } from './rendezVous.js'
import { synthetiser, voixDe } from './voix.js'

export interface DependancesVille {
  utilisateurDuJeton(jeton: string): Promise<string | null>
  db: Executeur
  openai: ConfigOpenAI
  supabase: SupabaseClient
}

/** Requests a person may make per minute on each route, and « Ton vrai rendez-vous » per day. */
// A phrase is read while it is spoken (every few words) and again when it ends: about two
// readings a second at most for someone who talks fast.
const PLAFONDS = { phrase: 180, replique: 30, voix: 120, dire: 40, rendezVousJour: 5 }

class Plafond {
  private readonly compte = new Map<string, { debut: number; n: number }>()
  constructor(private readonly parMinute: number) {}
  passe(uid: string): boolean {
    const maintenant = Date.now()
    const c = this.compte.get(uid)
    if (!c || maintenant - c.debut > 60_000) {
      this.compte.set(uid, { debut: maintenant, n: 1 })
      return true
    }
    c.n += 1
    return c.n <= this.parMinute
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
  contexte: z.array(z.string().max(600)).max(12).default([]),
  phrase: z.string().min(1).max(600),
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
})
const CorpsDire = z.object({ personnage: z.string().max(60), texte: z.string().min(1).max(1200) })
const CorpsRendezVous = z.object({ description: z.string().min(20).max(800) })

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
  }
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
        ? await synthetiser(d.openai, p.voix, r.texte).catch(() => null)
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
        ? await synthetiser(d.openai, p.voix, r.texte).catch(() => null)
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
    const url = await voixDe(d.openai, d.supabase, p.voix, corps.data.texte, corps.data.ton)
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
    const audio = await synthetiser(d.openai, p.voix, corps.data.texte)
    return c.json({ ok: true, audio: Buffer.from(audio).toString('base64') })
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
