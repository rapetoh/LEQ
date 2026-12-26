// Voices every line La Ville keeps in `ville-voix` ahead of time, with the server's own modules,
// so nobody waits for a line the first time it plays (ADR-014). Safe to run again: a line already
// stored is skipped by `voixDe`, so a second run only makes what changed or failed.
//
//   cd apps/serveur && set -a && . ./.env && set +a && \
//     OPENAI_API_KEY=… PYTHON_PATH=<python with parselmouth> npx tsx scripts/voix-ville.ts --compter
//
// --compter     counts the lines and their characters, makes nothing
// --plafond N   stops once N ElevenLabs credits were spent by this run (default 60 000)
// --scene CLE   one scenario only
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Scenario } from '@leq/domaine'

import { creerDecodeur } from '../src/audio/decoder.js'
import { remodeleurPraat } from '../src/audio/modeleur.js'
import { ExtracteurProsodiePraat } from '../src/audio/prosodie.js'
import { creerClientSupabase } from '../src/stockage.js'
import { lignesGardees, type LigneGardee } from '../src/ville/lignes.js'
import { mesureurTon } from '../src/ville/registres.js'
import { cheminVoix, voixDe } from '../src/ville/voix.js'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const PROSODIE = path.resolve(ICI, '../prosodie')

function exiger(nom: string): string {
  const v = process.env[nom]
  if (!v) throw new Error(`${nom} manque`)
  return v
}

function option(nom: string): string | undefined {
  const i = process.argv.indexOf(nom)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const compter = process.argv.includes('--compter')
const plafond = Number(option('--plafond') ?? 60_000)
const seule = option('--scene')

const supabase = creerClientSupabase(exiger('SUPABASE_URL'), exiger('SUPABASE_SECRET_KEY'))
const elevenlabs = { cle: exiger('ELEVENLABS_API_KEY') }
const config = { openai: { cle: exiger('OPENAI_API_KEY') }, elevenlabs }

async function credits(): Promise<{ utilises: number; limite: number }> {
  const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
    headers: { 'xi-api-key': elevenlabs.cle },
  })
  const j = (await r.json()) as { character_count: number; character_limit: number }
  return { utilises: j.character_count, limite: j.character_limit }
}

async function lireTout<T>(table: string, colonnes: string): Promise<T[]> {
  const lignes: T[] = []
  for (let debut = 0; ; debut += 500) {
    const { data, error } = await supabase
      .from(table)
      .select(colonnes)
      .order('cle')
      .range(debut, debut + 499)
    if (error) throw new Error(`${table}: ${error.message}`)
    lignes.push(...(data as T[]))
    if (!data || data.length < 500) return lignes
  }
}

const personnages = new Map(
  (await lireTout<{ cle: string; voix: string }>('personnages', 'cle, voix')).map((p) => [
    p.cle,
    p.voix,
  ]),
)
const scenarios = (
  await lireTout<{ cle: string; contenu: Scenario }>('scenarios', 'cle, contenu')
).filter((s) => !seule || s.cle === seule)

// One file per voice, tone and words: the same line in two scenes is made once.
const aFaire = new Map<string, LigneGardee & { voix: string; scene: string }>()
let inconnus = 0
for (const s of scenarios) {
  for (const l of lignesGardees(s.contenu)) {
    const voix = personnages.get(l.personnage)
    if (!voix) {
      inconnus += 1
      continue
    }
    aFaire.set(cheminVoix(voix, l.texte, l.ton, l.registre, true), { ...l, voix, scene: s.cle })
  }
}
const lignes = [...aFaire.values()]
const simples = lignes.filter((l) => !l.ton)
const tons = lignes.filter((l) => l.ton)
const caracteres = (ls: LigneGardee[]) => ls.reduce((n, l) => n + l.texte.length, 0)
console.log(
  JSON.stringify({
    scenarios: scenarios.length,
    lignes: lignes.length,
    simples: simples.length,
    caracteres_simples: caracteres(simples),
    tons: tons.length,
    caracteres_tons: caracteres(tons),
    personnage_inconnu: inconnus,
    credits: await credits(),
  }),
)
if (compter) process.exit(0)

const mesurer = mesureurTon(
  creerDecodeur({ ffmpegPath: process.env.FFMPEG_PATH ?? 'ffmpeg', delaiMs: 20_000 }),
  new ExtracteurProsodiePraat({
    pythonPath: process.env.PYTHON_PATH ?? 'python3',
    scriptPath: path.join(PROSODIE, 'extraire.py'),
    delaiMs: 20_000,
  }),
)
const remodeler = remodeleurPraat({
  ...(process.env.FFMPEG_PATH ? { ffmpegPath: process.env.FFMPEG_PATH } : {}),
  pythonPath: process.env.PYTHON_PATH ?? 'python3',
  scriptPath: path.join(PROSODIE, 'modeler.py'),
})

const depart = (await credits()).utilises
let faites = 0
let echecs = 0
let arret = false
const prises = { atteint: 0, manque: 0, remodelees: 0 }

async function ouvrier(file: typeof lignes): Promise<void> {
  for (;;) {
    const l = file.shift()
    if (!l || arret) return
    try {
      await voixDe(config, supabase, l.voix, l.texte, l.ton, {
        registre: l.registre,
        mesurer,
        remodeler,
        surPrise: (p) => {
          prises[p.atteint ? 'atteint' : 'manque'] += 1
          if (p.remodelee) prises.remodelees += 1
          if (!p.atteint)
            console.log(JSON.stringify({ manque: l.scene, registre: p.registre, mesure: p.mesure }))
        },
      })
      faites += 1
    } catch (e) {
      echecs += 1
      console.log(
        JSON.stringify({ echec: l.scene, texte: l.texte.slice(0, 40), erreur: String(e) }),
      )
    }
    if ((faites + echecs) % 50 === 0) {
      const depense = (await credits()).utilises - depart
      console.log(JSON.stringify({ faites, echecs, reste: file.length, depense, prises }))
      if (depense >= plafond) {
        console.log(JSON.stringify({ arret: 'plafond', depense }))
        arret = true
      }
    }
  }
}

// The plain lines first (most of the game), then the tones; three at a time, under the plan's
// limit of five requests at once.
const file = [...simples, ...tons]
await Promise.all([ouvrier(file), ouvrier(file), ouvrier(file)])
const fin = await credits()
console.log(
  JSON.stringify({
    termine: !arret,
    faites,
    echecs,
    depense: fin.utilises - depart,
    prises,
    credits: fin,
  }),
)
