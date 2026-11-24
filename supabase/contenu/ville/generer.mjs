#!/usr/bin/env node
/**
 * La Ville's provisional content: reads the JSON sources of this folder, puts the French
 * typography in (no-break spaces before « : », narrow ones before « ? ! ; » and inside « »,
 * between a number and its unit), validates everything against the contract in @leq/domaine,
 * checks that every character and decor place exists, and writes the data migration.
 *
 *   node supabase/contenu/ville/generer.mjs            writes the migration
 *   node supabase/contenu/ville/generer.mjs --verifier  validates only (used by `npm run strings`)
 *
 * Rows are inserted `on conflict do nothing` and marked provisoire: a row Rebecca has edited is
 * never overwritten. A later change to a provisional row is its own migration, guarded by
 * `provisoire = true` (docs/STRINGS.md).
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ActiviteSchema,
  CarriereSchema,
  LieuSchema,
  longueursDepassees,
  PersonnageSchema,
  PLACES_DECORS,
  pourquoiCouperAReprendre,
  ScenarioSchema,
  typographieVille,
  typographierVille,
} from '../../../packages/domaine/dist/index.js'

import { EXCEPTIONS, REGLES } from '../../../scripts/regles-strings.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
// The migration this run writes. A content migration already pushed is never rewritten: once
// this one is applied, the next change of content takes a new stamp here. Every row is inserted
// only when absent, so each file carries the whole bank and replaying it changes nothing.
const MIGRATION = join(ICI, '../../migrations/20261105010000_la_ville_contenu_2.sql')

/**
 * The places and views of each decor, and the typography, are shared with the server that drafts
 * Rebecca's scenes and with her admin (`PLACES_DECORS`, `typographieVille` in @leq/domaine).
 */
export const typographie = typographieVille
const typographier = typographierVille

const lire = (f) => JSON.parse(readFileSync(join(ICI, f), 'utf8'))
const erreurs = []
const erreur = (ou, quoi) => erreurs.push(`${ou}: ${quoi}`)

// The cast: the main file, then one file per group of places (each writer adds its own).
const personnages = typographier([
  ...lire('personnages.json'),
  ...readdirSync(join(ICI, 'personnages')).filter((f) => f.endsWith('.json')).sort().flatMap((f) => lire(join('personnages', f))),
])
const carrieres = typographier(lire('carrieres.json'))
const lieux = typographier(lire('lieux.json'))
const activites = typographier(lire('activites.json'))

for (const p of personnages) {
  const r = PersonnageSchema.safeParse({ ...p, provisoire: true, actif: true })
  if (!r.success) erreur(`personnage ${p.cle}`, r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; '))
}
for (const c of carrieres) {
  const r = CarriereSchema.safeParse(c)
  if (!r.success) erreur(`carrière ${c.cle}`, r.error.message)
}
for (const l of lieux) {
  const r = LieuSchema.safeParse({ ...l, bloc: null, reglages: null, provisoire: true, actif: true })
  if (!r.success) erreur(`lieu ${l.cle}`, r.error.message)
}
for (const a of activites) {
  const r = ActiviteSchema.safeParse({ ...a, id: '00000000-0000-4000-8000-000000000000', provisoire: true, actif: true })
  if (!r.success) erreur(`activité ${a.cle}`, r.error.message)
  if (!lieux.some((l) => l.cle === a.lieu)) erreur(`activité ${a.cle}`, `lieu inconnu ${a.lieu}`)
}
const clesPersonnages = new Set(personnages.map((p) => p.cle).concat(['toi']))
const activitesParCle = new Map(activites.map((a) => [a.cle, a]))

/** Every character key a step names must exist. */
function personnagesDe(etape) {
  const cles = []
  for (const champ of ['juge', 'par', 'avec', 'adversaire', 'voix']) if (typeof etape[champ] === 'string') cles.push(etape[champ])
  if (etape.objection) cles.push(etape.objection.par)
  for (const p of etape.plaidoiries ?? []) cles.push(p.par)
  return cles
}

function verifierMiseEnScene(ou, mise) {
  const decor = PLACES_DECORS[mise.cle]
  if (!decor) return erreur(ou, `décor inconnu ${mise.cle}`)
  for (const d of mise.distribution) {
    if (!clesPersonnages.has(d.personnage)) erreur(ou, `personnage inconnu ${d.personnage}`)
    if (!decor.places.includes(d.place)) erreur(ou, `place inconnue ${d.place} dans le décor ${mise.cle}`)
  }
  if (mise.vue && !decor.vues.includes(mise.vue)) erreur(ou, `vue inconnue ${mise.vue} dans le décor ${mise.cle}`)
}

const scenarios = []
const dossierScenarios = join(ICI, 'scenarios')
for (const fichier of readdirSync(dossierScenarios).filter((f) => f.endsWith('.json')).sort()) {
  for (const brut of typographier(JSON.parse(readFileSync(join(dossierScenarios, fichier), 'utf8')))) {
    const ou = `${fichier} ${brut.cle}`
    if (!activitesParCle.has(brut.activite)) erreur(ou, `activité inconnue ${brut.activite}`)
    const r = ScenarioSchema.safeParse(brut.contenu)
    if (!r.success) {
      erreur(ou, r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; '))
      continue
    }
    const contenu = r.data
    verifierMiseEnScene(ou, contenu.decor)
    for (const etape of contenu.etapes) {
      for (const cle of personnagesDe(etape)) if (!clesPersonnages.has(cle)) erreur(ou, `personnage inconnu ${cle}`)
      if (etape.mecanique === 'observer' && etape.decor) verifierMiseEnScene(ou, etape.decor)
      if (etape.mecanique === 'plaider' && etape.objection) {
        for (const c of etape.objection.repond_avec) if (!etape.pieces.some((p) => p.cle === c)) erreur(ou, `l'objection répond avec une pièce absente ${c}`)
      }
      if (etape.mecanique === 'repondre' && etape.minimum > etape.questions.length) erreur(ou, 'minimum supérieur au nombre de questions')
      if (etape.mecanique === 'ecouter_ton') {
        for (const m of etape.manches) {
          if (!clesPersonnages.has(m.par)) erreur(ou, `personnage inconnu ${m.par}`)
          if (m.versions.filter((v) => v.juste).length !== 1) erreur(ou, 'une seule version juste par manche')
        }
      }
      if (etape.mecanique === 'lire_salle') {
        const places = PLACES_DECORS[contenu.decor.cle]?.places ?? []
        for (const m of etape.manches) {
          for (const q of m.public) {
            if (!places.includes(q.place)) erreur(ou, `place inconnue ${q.place} dans le décor ${contenu.decor.cle}`)
            if (q.personnage && !clesPersonnages.has(q.personnage)) erreur(ou, `personnage inconnu ${q.personnage}`)
          }
          for (const c of m.cibles) if (!m.public.some((q) => q.place === c)) erreur(ou, `cible hors du public ${c}`)
        }
      }
    }
    // « Va à l'essentiel » says why each superfluous piece can go (2026-11-24): the bank has one
    // reason per superfluous piece, and none on a needed one.
    for (const x of pourquoiCouperAReprendre(contenu))
      erreur(ou, x.manque ? `${x.chemin} manquant sur un morceau superflu` : `${x.chemin} sur un morceau utile`)
    // Every length the screens are drawn for (docs/VILLE-CONTENU.md), the same contract as Rebecca's.
    for (const d of longueursDepassees(brut.titre, contenu)) erreur(ou, `${d.chemin} de ${d.longueur} caractères (${d.max} au plus)`)
    if (/[–—]/.test(JSON.stringify(contenu))) erreur(ou, 'tiret long ou demi-cadratin')
    scenarios.push({ ...brut, contenu })
  }
}
/** Fields a person never reads: the hidden briefs of a character and the judge's targets. */
const CACHES = new Set(['coulisses', 'reussite', 'caractere', 'description_cachee'])
/** A character's own line: fiction, where « ! » is allowed (docs/STRINGS.md). */
const REPLIQUES = new Set(['texte', 'ouverture'])

/** A text read aloud or heard in a recording: a quoted text (a fable, a bulletin), where « ! » belongs. */
const CITATIONS = new Set(['dire', 'reperer'])

/** Every string a person reads, with where it is, checked against the writing rules. */
function verifierEcriture(ou, valeur, chemin = [], citation = false) {
  if (typeof valeur === 'string') {
    const cle = chemin.at(-1)
    if (CACHES.has(cle) || ['cle', 'personnage', 'place', 'mecanique', 'genre', 'voix', 'peau', 'couleur', 'style', 'tenue', 'haut', 'bas', 'chaussures', 'tablier', 'cravate', 'revers', 'lunettes', 'sourcils', 'levres', 'vue', 'lieu', 'carriere', 'hote', 'contexte', 'activite', 'juge', 'par', 'avec', 'adversaire', 'camp'].includes(cle)) return
    // An expected element's description is read by the judge of phrases, never shown.
    if (cle === 'description' && chemin.includes('attendu')) return
    if (cle === 'description' && chemin.includes('details')) return
    if (EXCEPTIONS.has(valeur)) return
    const replique =
      (REPLIQUES.has(cle) && (chemin.includes('objection') || chemin.includes('plaidoiries') || chemin.includes('questions') || cle === 'ouverture')) ||
      (citation && cle === 'texte')
    for (const regle of REGLES) {
      if (replique && regle.nom === 'exclamation mark') continue
      if (regle.motif.test(valeur)) erreur(`${ou} ${chemin.join('.')}`, `${regle.nom} : « ${valeur} »`)
    }
    return
  }
  if (Array.isArray(valeur)) valeur.forEach((v, i) => verifierEcriture(ou, v, [...chemin, String(i)]))
  else if (valeur && typeof valeur === 'object') {
    const cite = CITATIONS.has(valeur.mecanique)
    for (const [k, v] of Object.entries(valeur)) verifierEcriture(ou, v, [...chemin, k], cite)
  }
}

for (const p of personnages) verifierEcriture(`personnage ${p.cle}`, { nom: p.nom, role: p.role })
for (const c of carrieres) verifierEcriture(`carrière ${c.cle}`, c)
for (const l of lieux) verifierEcriture(`lieu ${l.cle}`, l)
for (const a of activites) verifierEcriture(`activité ${a.cle}`, a)
for (const s of scenarios) verifierEcriture(s.cle, { titre: s.titre, ...s.contenu })

const clesVues = new Set()
for (const p of personnages) {
  if (clesVues.has(p.cle)) erreur(`personnage ${p.cle}`, 'clé en double')
  clesVues.add(p.cle)
}
const vues = new Set()
for (const s of scenarios) {
  if (vues.has(s.cle)) erreur(s.cle, 'clé en double')
  vues.add(s.cle)
}

if (erreurs.length > 0) {
  console.error(erreurs.join('\n'))
  console.error(`\n${erreurs.length} erreur(s) dans le contenu de la ville.`)
  process.exit(1)
}

if (process.argv.includes('--verifier')) {
  console.log(`ville: ${personnages.length} personnages, ${lieux.length} lieux, ${activites.length} activités, ${scenarios.length} scénarios valides.`)
  process.exit(0)
}

const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const j = (v) => `${q(JSON.stringify(v))}::jsonb`
const lignes = []
lignes.push('-- La Ville, provisional content (supabase/contenu/ville, written by generer.mjs: do not edit by hand).')
lignes.push("-- Every row is provisoire and inserted only when absent: a row Rebecca has edited is never touched.")
lignes.push('begin;')
lignes.push('set constraints all deferred;')
for (const p of personnages) {
  lignes.push(`insert into public.personnages (cle, nom, role, apparence, voix, caractere) values (${q(p.cle)}, ${q(p.nom)}, ${q(p.role)}, ${j(p.apparence)}, ${q(p.voix)}, ${q(p.caractere)}) on conflict (cle) do nothing;`)
}
for (const c of carrieres) {
  lignes.push(`insert into public.carrieres (cle, nom, lieu, rangs) values (${q(c.cle)}, ${q(c.nom)}, ${q(c.lieu)}, ${j(c.rangs)}) on conflict (cle) do nothing;`)
}
for (const l of lieux) {
  lignes.push(`insert into public.lieux (cle, nom, description, contexte, carriere, hote, ouverture, ordre) values (${q(l.cle)}, ${q(l.nom)}, ${q(l.description)}, ${q(l.contexte)}, ${q(l.carriere)}, ${q(l.hote)}, ${j(l.ouverture)}, ${l.ordre}) on conflict (cle) do nothing;`)
}
for (const a of activites) {
  lignes.push(`insert into public.activites (cle, lieu, titre, description, mecanique, competences, ordre) values (${q(a.cle)}, ${q(a.lieu)}, ${q(a.titre)}, ${q(a.description)}, ${q(a.mecanique)}, ${q(`{${a.competences.map((c) => `"${c}"`).join(',')}}`)}::text[], ${a.ordre}) on conflict (cle) do nothing;`)
}
for (const s of scenarios) {
  lignes.push(`insert into public.scenarios (cle, activite_id, titre, contenu) select ${q(s.cle)}, a.id, ${q(s.titre)}, ${j(s.contenu)} from public.activites a where a.cle = ${q(s.activite)} on conflict (cle) do nothing;`)
}
lignes.push('commit;')
writeFileSync(MIGRATION, lignes.join('\n') + '\n')
console.log(`${MIGRATION}: ${personnages.length} personnages, ${carrieres.length} carrières, ${lieux.length} lieux, ${activites.length} activités, ${scenarios.length} scénarios.`)
