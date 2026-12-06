#!/usr/bin/env node
/**
 * A change to La Ville's provisional content, as a data migration. The content migrations insert
 * `on conflict do nothing`, so an edit to a JSON source never reaches a database that already has
 * the row: this script compares the sources with what they were at a git ref (the last state
 * shipped), and writes one guarded UPDATE per row whose text changed.
 *
 *   node supabase/contenu/ville/mettre-a-jour.mjs <ref> <migration.sql>
 *
 * Both sides go through the same typography and the same contract as generer.mjs, so the row
 * written is the row generer.mjs would insert. Only rows still `provisoire` change: a row Rebecca
 * has edited is hers. Run `generer.mjs --verifier` first: this script does not validate.
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ScenarioSchema, typographierVille } from '../../../packages/domaine/dist/index.js'

const ICI = dirname(fileURLToPath(import.meta.url))
const RACINE = join(ICI, '../..', '..')
const [ref, sortie] = process.argv.slice(2)
if (!ref || !sortie) {
  console.error('usage : node supabase/contenu/ville/mettre-a-jour.mjs <ref> <migration.sql>')
  process.exit(2)
}

const chemin = (f) => relative(RACINE, join(ICI, f))
const git = (...args) =>
  execFileSync('git', args, { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 28 })

/** The sources as they are on disk, or as they were at the ref. */
function sources(aRef) {
  const lire = (f) =>
    JSON.parse(aRef ? git('show', `${aRef}:${chemin(f)}`) : readFileSync(join(ICI, f), 'utf8'))
  const fichiers = aRef
    ? git('ls-tree', '--name-only', `${aRef}:${chemin('scenarios')}`)
        .split('\n')
        .filter((f) => f.endsWith('.json'))
    : readdirSync(join(ICI, 'scenarios')).filter((f) => f.endsWith('.json'))
  const scenarios = new Map()
  for (const f of fichiers.sort()) {
    for (const brut of typographierVille(lire(join('scenarios', f)))) {
      const r = ScenarioSchema.safeParse(brut.contenu)
      if (!r.success) throw new Error(`${aRef ?? 'disque'} ${f} ${brut.cle} : contenu invalide`)
      scenarios.set(brut.cle, { titre: brut.titre, contenu: r.data })
    }
  }
  const parCle = (liste) => new Map(liste.map((x) => [x.cle, x]))
  return {
    lieux: parCle(typographierVille(lire('lieux.json'))),
    activites: parCle(typographierVille(lire('activites.json'))),
    scenarios,
  }
}

const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const j = (v) => `${q(JSON.stringify(v))}::jsonb`
const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b)

const avant = sources(ref)
const apres = sources(null)
const lignes = []
const compte = { lieux: 0, activites: 0, scenarios: 0 }

/** One UPDATE per changed row, on the fields a person reads. */
function comparer(table, champs, ecrire) {
  for (const [cle, neuf] of apres[table]) {
    const ancien = avant[table].get(cle)
    if (!ancien) continue // a new row: generer.mjs inserts it
    const changes = champs.filter((c) => !pareil(ancien[c], neuf[c]))
    if (changes.length === 0) continue
    compte[table] += 1
    const sets = changes.map((c) => `${c} = ${ecrire(c, neuf[c])}`).join(', ')
    lignes.push(
      `update public.${table} set ${sets}, modifie_le = now() where cle = ${q(cle)} and provisoire;`,
    )
  }
}

comparer('lieux', ['nom', 'description', 'contexte'], (_, v) => q(v))
comparer('activites', ['titre', 'description'], (_, v) => q(v))
comparer('scenarios', ['titre', 'contenu'], (c, v) => (c === 'contenu' ? j(v) : q(v)))

const total = compte.lieux + compte.activites + compte.scenarios
if (total === 0) {
  console.log(`Rien n'a changé depuis ${ref}.`)
  process.exit(0)
}
const entete = [
  `-- La Ville, provisional content changed since ${ref} (written by supabase/contenu/ville/mettre-a-jour.mjs).`,
  '-- Only rows still provisoire change: a row Rebecca has edited is hers.',
  'begin;',
]
writeFileSync(sortie, [...entete, ...lignes, 'commit;'].join('\n') + '\n')
console.log(
  `${sortie} : ${compte.lieux} lieux, ${compte.activites} activités, ${compte.scenarios} scénarios.`,
)
