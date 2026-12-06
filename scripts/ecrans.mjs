#!/usr/bin/env node
/**
 * Prints every screen with the strings it renders, in the order it renders them.
 *
 * This is how a string is reviewed. Read alone in `fr.ts`, a sentence looks fine; the faults
 * are in what sits next to it. Every one Roch has caught was of that kind and every one was
 * readable here, with no simulator: a card whose footer repeated its own body, an account step
 * whose title was also its field label, one shared line that agreed with one title and not the
 * other. `npm run strings` refuses known bad shapes; this shows composition, which no regular
 * expression can judge.
 *
 *   npm run ecrans              every screen of the three applications
 *   npm run ecrans -- moi       only screens whose path matches "moi"
 *
 * What to look for, in order:
 *   1. the same fact twice on one screen, in any two of title, subtitle, status line, footnote;
 *   2. a line that explains a rule of the product instead of saying what happens to the person;
 *   3. a shared key sitting under two different titles, where number or gender stops agreeing.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join, relative, sep } from 'node:path'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')

const APPLICATIONS = [
  {
    nom: 'mobile',
    strings: 'apps/mobile/src/i18n/fr.ts',
    ecrans: ['apps/mobile/src/app', 'apps/mobile/src/components'],
    // Mobile reads through t('cle.pointee').
    motif: /\bt\(\s*['"`]([\w.]+)['"`]/g,
  },
  {
    nom: 'admin',
    strings: 'apps/admin/src/fr.ts',
    ecrans: ['apps/admin/src'],
    // Admin reads fr.cle.pointee directly.
    motif: /\bfr\.([\w.]+)/g,
  },
  { nom: 'web', strings: 'apps/web/src/fr.ts', ecrans: ['apps/web/src'], motif: /\bfr\.([\w.]+)/g },
]

/**
 * Every quoted string of a source file, keyed by the text it stands for, so a string is shown as
 * it is written: « e‑mail » stays visibly not a plain hyphen.
 */
function ecritures(source) {
  const decoder = (brut) =>
    brut.replace(/\\u([0-9a-fA-F]{4})|\\(.)/g, (_, hex, car) =>
      hex ? String.fromCharCode(parseInt(hex, 16)) : car,
    )
  const parTexte = new Map()
  for (const m of source.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
    const brut = m[1] ?? m[2]
    const texte = decoder(brut)
    if (!parTexte.has(texte)) parTexte.set(texte, brut)
  }
  return parTexte
}

/**
 * What a key shows: a string as written; a string with values as its template, the values left
 * as written (`${n} défis`); a function that picks between sentences as its source, on one line;
 * a list (the legal pages) as each of its strings, in order.
 */
function texteDe(valeur, parTexte) {
  if (typeof valeur === 'string') return parTexte.get(valeur) ?? valeur
  if (typeof valeur === 'function') {
    // Node strips the types to blanks: « (n        ) » reads « (n) ». Only line breaks and
    // indentation are folded, so a no-break space inside a sentence stays one.
    const source = valeur.toString().replace(
      /^\(([^)]*)\)/,
      (_, p) =>
        `(${p
          .split(',')
          .map((x) => x.trim())
          .join(', ')})`,
    )
    const gabarit = /^\([^)]*\)\s*=>\s*`([^`]*)`$/s.exec(source)
    return gabarit ? gabarit[1] : source.replace(/[ \t\r\n]+/g, ' ')
  }
  if (Array.isArray(valeur)) {
    const lignes = []
    const parcourir = (v) => {
      if (typeof v === 'string') lignes.push(parTexte.get(v) ?? v)
      else if (v && typeof v === 'object') Object.values(v).forEach(parcourir)
    }
    valeur.forEach(parcourir)
    return lignes.join('\n   ')
  }
  return undefined
}

/**
 * Flattens a `fr.ts` to "cle.pointee" -> what it shows, by importing the module. Read line by
 * line, the file lost every function that picks between sentences and every string with values
 * that Prettier wraps onto two lines: on the admin, nineteen screens did not appear at all.
 */
async function lireStrings(chemin) {
  // Each fr.ts sits in a package with no "type": "module", and Node warns about it on import.
  process.removeAllListeners('warning')
  const { fr } = await import(pathToFileURL(join(RACINE, chemin)).href)
  const parTexte = ecritures(readFileSync(join(RACINE, chemin), 'utf8'))
  const valeurs = new Map()
  const parcourir = (groupe, prefixe) => {
    for (const [cle, valeur] of Object.entries(groupe)) {
      const complete = prefixe ? `${prefixe}.${cle}` : cle
      if (valeur && typeof valeur === 'object' && !Array.isArray(valeur)) {
        parcourir(valeur, complete)
        continue
      }
      const texte = texteDe(valeur, parTexte)
      if (texte !== undefined) valeurs.set(complete, texte)
    }
  }
  parcourir(fr, '')
  return valeurs
}

function fichiers(dossier) {
  const complet = join(RACINE, dossier)
  let entrees
  try {
    entrees = readdirSync(complet)
  } catch {
    return []
  }
  const trouves = []
  for (const entree of entrees) {
    const chemin = join(complet, entree)
    if (statSync(chemin).isDirectory()) {
      trouves.push(...fichiers(join(dossier, entree)))
      continue
    }
    if (/\.tsx$/.test(entree) && !/\.test\./.test(entree)) trouves.push(chemin)
  }
  return trouves.sort()
}

const filtre = process.argv[2] ?? ''
let nbEcrans = 0

for (const app of APPLICATIONS) {
  const valeurs = await lireStrings(app.strings)
  const sorties = []
  for (const dossier of app.ecrans) {
    for (const chemin of fichiers(dossier)) {
      const court = relative(join(RACINE, dossier), chemin).split(sep).join('/')
      if (filtre && !court.includes(filtre)) continue
      const source = readFileSync(chemin, 'utf8')
      // A screen often holds a group in a local ("const c = fr.banques.champs") and then reads
      // "c.cle". Without following the alias the form fields of ten admin screens were invisible,
      // and form fields are where a title and its own label repeat each other.
      const alias = new Map()
      for (const a of source.matchAll(/\bconst\s+(\w+)\s*=\s*fr\.([\w.]+)/g)) alias.set(a[1], a[2])
      const motifAlias =
        alias.size > 0 ? new RegExp(`\\b(${[...alias.keys()].join('|')})\\.([\\w.]+)`, 'g') : null
      const vues = new Set()
      const lignes = []
      const trouvees = [...source.matchAll(app.motif)].map((m) => ({
        index: m.index,
        cle: m[1],
      }))
      if (motifAlias) {
        for (const a of source.matchAll(motifAlias)) {
          trouvees.push({ index: a.index, cle: `${alias.get(a[1])}.${a[2]}` })
        }
      }
      trouvees.sort((x, y) => x.index - y.index)
      for (const found of trouvees) {
        const cle = found.cle
        if (vues.has(cle)) continue
        vues.add(cle)
        // « fr.legal.conditions.map(…) » reads the list itself.
        const valeur = valeurs.get(cle) ?? valeurs.get(cle.replace(/\.\w+$/, ''))
        // A key that resolves to a group rather than a string renders nothing by itself.
        if (valeur !== undefined) lignes.push('   ' + valeur)
      }
      if (lignes.length === 0) continue
      nbEcrans += 1
      sorties.push(`\n### ${app.nom}/${court}`, ...lignes)
    }
  }
  if (sorties.length > 0) console.log(sorties.join('\n'))
}

console.error(
  `\n${nbEcrans} écran${nbEcrans > 1 ? 's' : ''}${filtre ? ` contenant « ${filtre} »` : ''}.`,
)
