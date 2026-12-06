// Draws the phone's large pictures from the city itself: the welcome screens (a full room, a
// hearing at the tribunal, a talk in the auditorium) and Rétor for the Arena. The card writes
// over the lower part of each picture.
//   node outils/affiches.mjs <dossier> [largeur=402] [hauteur=560] [nom…]
// Built city first (`npm run build`). The welcome pictures are in apps/mobile/assets/accueil
// (402 × 560), Rétor in apps/mobile/assets/arene (362 × 250).
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

import { CASTING } from '../src/monde/casting.js'

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const [dossier, l = '402', h = '560', ...seules] = process.argv.slice(2)
if (!dossier) {
  console.error('usage: affiches.mjs <dossier> [largeur] [hauteur] [nom…]')
  process.exit(1)
}
fs.mkdirSync(dossier, { recursive: true })

const acteur = (cle, place, perso = cle, extra = {}) => ({
  cle,
  place,
  apparence: CASTING[perso],
  ...extra,
})

/** Each picture: the commands that set it up, and how long the page needs to settle. */
/** The people in the rows: the town's faces, none of them the person. */
const PUBLIC = [
  'ines',
  'karim',
  'lea',
  'sam',
  'mamadou',
  'okafor',
  'fontaine',
  'voisin',
  'maitresse',
  'medecin',
  'banquiere',
  'coach',
  'guide_musee',
  'organisatrice',
  'bibliothecaire',
  'patron_resto',
]
const rangs = () => PUBLIC.map((p, i) => acteur(p, `public${i + 1}`, p))

/** Each picture: the commands that set it up, `attendre` a pause in between. */
const AFFICHES = {
  // The first screen: a full room, every face turned to the person holding the phone.
  bienvenue: [
    {
      type: 'decor',
      decor: 'auditorium',
      moment: 'soir',
      vue: 'public',
      acteurs: [acteur('moderatrice', 'moderatrice', 'diallo'), ...rangs()],
    },
  ],
  // « Une ville où tu prends la parole »: a hearing, the judge, Rétor, the person at the bar.
  ville: [
    {
      type: 'decor',
      decor: 'tribunal',
      moment: 'jour',
      vue: 'large',
      acteurs: [
        acteur('president', 'president', 'juge'),
        acteur('retor', 'adverse', 'retor'),
        acteur('toi', 'barre_face', 'toi'),
        acteur('greffiere', 'greffiere', 'greffiere'),
        acteur('client', 'client', 'karim'),
        acteur('public', 'public', 'ines'),
      ],
    },
    { attendre: 600 },
    { type: 'cadrerSur', places: ['president', 'adverse', 'barre_face', 'greffiere'] },
  ],
  // « L'Arène »: the speaker at the lectern, seen from the third row.
  arene: [
    {
      type: 'decor',
      decor: 'auditorium',
      moment: 'soir',
      vue: 'orateur',
      acteurs: [
        acteur('toi', 'orateur', 'toi'),
        acteur('moderatrice', 'moderatrice', 'diallo'),
        ...rangs(),
      ],
    },
  ],
  // L'Arène, the face-à-face: Rétor, who defends the thesis, as the city knows him.
  retor: [
    {
      type: 'decor',
      decor: 'tribunal',
      moment: 'jour',
      vue: 'adverse',
      acteurs: [
        acteur('president', 'president', 'juge'),
        acteur('retor', 'adverse', 'retor'),
        acteur('greffiere', 'greffiere', 'greffiere'),
      ],
    },
  ],
}

const chrome =
  process.env.CHROME ??
  path.join(
    process.env.HOME,
    'Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  )
const navigateur = await chromium.launch({
  executablePath: chrome,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
for (const [nom, commandes] of Object.entries(AFFICHES)) {
  if (seules.length > 0 && !seules.includes(nom)) continue
  const page = await navigateur.newPage({
    viewport: { width: Number(l), height: Number(h) },
    deviceScaleFactor: 3,
  })
  await page.addInitScript(() => {
    window.ReactNativeWebView = { postMessage: () => undefined }
  })
  page.on('pageerror', (e) => console.error('[erreur]', e.message))
  await page.goto(`file://${path.join(racine, 'dist/page.html')}`)
  await page.waitForFunction(() => typeof window.__ville === 'function')
  for (const c of commandes) {
    if (c.attendre) await page.waitForTimeout(c.attendre)
    else await page.evaluate((cmd) => window.__ville(cmd), c)
  }
  await page.waitForTimeout(4000)
  await page.screenshot({ path: path.join(dossier, `${nom}.jpg`), type: 'jpeg', quality: 82 })
  console.log(nom)
  await page.close()
}
await navigateur.close()
