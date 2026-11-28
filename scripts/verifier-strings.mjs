#!/usr/bin/env node
/**
 * Guards the writing rules of docs/STRINGS.md that a machine can actually check.
 *
 * The rules it enforces are the ones a reviewer keeps missing, because they are
 * rhythmic rather than semantic: a sentence that states a fact and then negates its
 * opposite ("X, pas Y"), a slogan, an exclamation mark used to sound warm. Those
 * constructions are what makes a French interface read as machine-written, and they
 * are the reason for the pass recorded in docs/STRINGS.md.
 *
 * Run by `npm run check`. A justified exception goes in EXCEPTIONS below, with its
 * reason, so the list itself stays reviewable in a diff.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Where user-facing French lives. `jusqua` stops the scan before the helper code at
 * the bottom of a module, so a ternary or a regex is never read as prose.
 */
const SOURCES = [
  { fichier: 'apps/mobile/src/i18n/fr.ts', jusqua: '} as const' },
  // Character dialogue in the games: the same typography, the same banned constructions.
  { fichier: 'apps/mobile/src/i18n/dialogues.ts', jusqua: '} as const' },
  { fichier: 'apps/admin/src/fr.ts', jusqua: '} as const' },
  { fichier: 'apps/web/src/fr.ts', jusqua: '} as const' },
  { fichier: 'packages/domaine/src/debatProtocole.ts', depuis: 'MESSAGES_ERREUR_DEBAT' },
  { fichier: 'packages/domaine/src/notifications.ts', depuis: 'MESSAGE_RETOUR_PRET' },
  { fichier: 'packages/domaine/src/messagesDictee.ts', depuis: 'QUESTIONS_BROUILLON_DEFI' },
  // The streets of the neighbourhood, read by the phone and the admin alike.
  { fichier: 'packages/domaine/src/quartier.ts', depuis: 'RUES_QUARTIER', jusqua: '] as const' },
  // French a person reads that lives outside the string modules: the iOS permission
  // prompts baked into the binary, and the e-mails Supabase sends for the login code.
  { fichier: 'apps/mobile/app.json' },
  { fichier: 'supabase/templates/code-connexion.html', html: true },
  { fichier: 'supabase/templates/changement-email.html', html: true },
]

import { EXCEPTIONS, REGLES } from './regles-strings.mjs'

/**
 * Every quoted literal in a slice of TypeScript, comments excluded. It walks the source
 * rather than matching a regex over it, so a "//" inside a string stays a string and the
 * rule prose written in a comment is never checked against the rules.
 */
function litteraux(source) {
  const trouves = []
  let i = 0
  while (i < source.length) {
    const c = source[i]
    if (c === '/' && source[i + 1] === '/') {
      const fin = source.indexOf('\n', i)
      i = fin === -1 ? source.length : fin
      continue
    }
    if (c === '/' && source[i + 1] === '*') {
      const fin = source.indexOf('*/', i + 2)
      i = fin === -1 ? source.length : fin + 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const debut = i
      let valeur = ''
      i += 1
      while (i < source.length && source[i] !== c) {
        if (source[i] === '\\') {
          valeur += source[i + 1] ?? ''
          i += 2
          continue
        }
        valeur += source[i]
        i += 1
      }
      i += 1
      if (valeur) trouves.push({ valeur, index: debut })
      continue
    }
    i += 1
  }
  return trouves
}

function ligneDe(source, index) {
  return source.slice(0, index).split('\n').length
}

let echecs = 0

/** The text nodes of an HTML template, each as if it were one literal. */
function textesHtml(source) {
  const trouves = []
  const motif = />([^<]+)</gu
  for (const found of source.matchAll(motif)) {
    // Only ASCII whitespace is collapsed: \s would also eat the no-break spaces being checked.
    const valeur = found[1].replace(/[ \t\r\n]+/gu, ' ').trim()
    if (valeur) trouves.push({ valeur, index: found.index })
  }
  return trouves
}

for (const { fichier, jusqua, depuis, html } of SOURCES) {
  const chemin = join(RACINE, fichier)
  let source
  try {
    source = readFileSync(chemin, 'utf8')
  } catch {
    console.error(`strings: ${fichier} est introuvable`)
    echecs += 1
    continue
  }

  // Only the region that holds prose, so helper code below it is never scanned.
  let decalage = 0
  if (depuis) {
    const debut = source.indexOf(depuis)
    if (debut !== -1) {
      decalage = debut
      source = source.slice(debut)
    }
  }
  if (jusqua) {
    const fin = source.indexOf(jusqua)
    if (fin !== -1) source = source.slice(0, fin)
  }

  for (const { valeur, index } of html ? textesHtml(source) : litteraux(source)) {
    if (EXCEPTIONS.has(valeur)) continue
    for (const regle of REGLES) {
      if (!regle.motif.test(valeur)) continue
      const ligne =
        ligneDe(source, index) + (depuis ? ligneDe(readFileSync(chemin, 'utf8'), decalage) - 1 : 0)
      console.error(`\n${relative(RACINE, chemin)}:${ligne}  ${regle.nom}`)
      console.error(`  « ${valeur} »`)
      console.error(`  ${regle.aide}`)
      echecs += 1
    }
  }
}

// La Ville's content (supabase/contenu/ville): the same rules, after its typography is applied.
const ville = spawnSync(
  process.execPath,
  [join(RACINE, 'supabase/contenu/ville/generer.mjs'), '--verifier'],
  { encoding: 'utf8' },
)
if (ville.status !== 0) {
  console.error(ville.stderr || ville.stdout)
  echecs += 1
} else {
  console.log(ville.stdout.trim())
}

if (echecs > 0) {
  console.error(
    `\n${echecs} string${echecs > 1 ? 's' : ''} ne respecte${echecs > 1 ? 'nt' : ''} pas docs/STRINGS.md.`,
  )
  console.error(
    'Corrige le texte, ou ajoute une exception motivée dans scripts/verifier-strings.mjs.',
  )
  process.exit(1)
}

console.log(`strings: ${SOURCES.length} modules vérifiés, aucune formulation interdite.`)
