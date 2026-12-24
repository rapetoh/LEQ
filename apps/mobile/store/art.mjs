// Draws the App Store pictures from La Ville (art/entree.ts): decors seen from cameras chosen for
// the store's frame, and characters alone on a transparent ground.
//   node apps/mobile/store/art.mjs [dossier=apps/mobile/store/sortie/art] [nom…]
// Each picture is a PNG at three times the CSS size given (1206 × 2622 for a full frame).
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ici = path.dirname(new URL(import.meta.url).pathname)
const [dossierArg, ...seules] = process.argv.slice(2)
const dossier = path.resolve(dossierArg ?? path.join(ici, 'sortie/art'))
fs.mkdirSync(dossier, { recursive: true })

/** The people in the hall, every one turned to the speaker, eyes open; two at the back smiling. */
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
const SOURIENT = new Set([9, 14])

/** The pictures: a CSS size (drawn at 3×) and the command the page draws. */
export const IMAGES = {
  // The first picture: the hall seen from the lectern at night, under the stage light, the front
  // row looking the person in the eye.
  salle: {
    taille: [402, 874],
    commande: {
      type: 'decor',
      decor: 'auditorium',
      moment: 'nuit',
      vue: 'public',
      acteurs: PUBLIC.map((p, i) => ({
        cle: p,
        place: `public${i + 1}`,
        perso: p,
        ...(SOURIENT.has(i) ? { expression: 'joie' } : {}),
      })),
      camera: { position: [0.1, 3.0, -4.4], cible: [0, 0.7, 1.0], fov: 56 },
      projecteur: { couleur: '#ffcf8a', intensite: 6, angle: 0.5 },
      temps: 2.5,
    },
  },
  // Rétor raising his hand, cross: the objection.
  retorObjection: {
    taille: [402, 560],
    commande: {
      type: 'portrait',
      perso: 'retor',
      expression: 'colere',
      actions: [{ nom: 'lever', cote: 'droit' }],
      cap: -0.3,
      camera: { position: [0.25, 0.8, 2.7], cible: [0, 0.66, 0], fov: 31 },
    },
  },
  // Rétor facing the person, sure of his thesis.
  retorFace: {
    taille: [402, 560],
    commande: {
      type: 'portrait',
      perso: 'retor',
      expression: 'neutre',
      cap: 0.3,
      camera: { position: [-0.25, 0.75, 2.7], cible: [0, 0.64, 0], fov: 31 },
    },
  },
  // Not for the store: the app's face of Rétor at the heart of the face-à-face's voice shape,
  // copied to assets/arene/retor-buste.png.
  retorBuste: {
    taille: [200, 200],
    commande: {
      type: 'portrait',
      perso: 'retor',
      expression: 'neutre',
      cap: 0.15,
      camera: { position: [-0.15, 0.9, 2.5], cible: [0, 0.78, 0], fov: 30 },
    },
  },
  // The judge, pleased: the case is won.
  jugeJoie: {
    taille: [402, 560],
    commande: {
      type: 'portrait',
      perso: 'juge',
      expression: 'joie',
      cap: -0.25,
      camera: { position: [0.2, 0.75, 2.7], cible: [0, 0.64, 0], fov: 31 },
    },
  },
}

const page = path.join(dossier, '.art.html')
const resultat = await build({
  entryPoints: [path.join(ici, 'art/entree.ts')],
  bundle: true,
  format: 'iife',
  target: ['chrome120'],
  write: false,
  legalComments: 'none',
})
fs.writeFileSync(
  page,
  `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}canvas{display:block;width:100vw;height:100vh}</style></head><body><script>${resultat.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`,
)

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
const supplementaires = process.env.ART_JSON
  ? JSON.parse(fs.readFileSync(process.env.ART_JSON, 'utf8'))
  : {}
const toutes = { ...IMAGES, ...supplementaires }
try {
  for (const [nom, { taille, commande }] of Object.entries(toutes)) {
    if (seules.length > 0 && !seules.includes(nom)) continue
    const onglet = await navigateur.newPage({
      viewport: { width: taille[0], height: taille[1] },
      deviceScaleFactor: 3,
    })
    onglet.on('pageerror', (e) => console.error('[erreur]', nom, e.message))
    await onglet.goto(`file://${page}`)
    await onglet.waitForFunction(() => typeof window.__art === 'function')
    await onglet.evaluate((c) => window.__art(c), commande)
    await onglet.screenshot({ path: path.join(dossier, `${nom}.png`), omitBackground: true })
    await onglet.close()
    console.log(nom)
  }
} finally {
  await navigateur.close()
  fs.rmSync(page, { force: true })
}
