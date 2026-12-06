// Draws each place of the city as the phone's home shows it: the building in its street, by day,
// framed in the upper part of the picture (the card writes over the lower part). One JPEG per
// place (the phone, which has no building, as its call decor), plus `ville.jpg` (the whole city)
// for a place Rebecca created, which has none.
//   node outils/vignettes.mjs <dossier> [largeur=354] [hauteur=300] [cadre=11] [lieu…]
// `cadre` is how many world units the picture spans across (the map's own view spans 18.5).
// Built city first (`npm run build`). The pictures are committed in apps/mobile/assets/lieux.
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const [dossier, l = '354', h = '300', cadre = '11', ...seuls] = process.argv.slice(2)
if (!dossier) {
  console.error('usage: vignettes.mjs <dossier> [largeur] [hauteur]')
  process.exit(1)
}
fs.mkdirSync(dossier, { recursive: true })

// The places, as the world lists them (src/monde/carte.js, LIEUX).
const source = fs.readFileSync(path.join(racine, 'src/monde/carte.js'), 'utf8')
const bloc = source.slice(source.indexOf('export const LIEUX = {'))
const tous = [...bloc.slice(0, bloc.indexOf('\n}')).matchAll(/^\s{2}(\w+): \{ bloc/gm)].map(
  (m) => m[1],
)
const lieux = seuls.length > 0 ? tous.filter((c) => seuls.includes(c)) : tous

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

const passant = {
  peau: '#c68642',
  cheveux: { style: 'court', couleur: '#2b1d14' },
  tenue: 'pull',
  haut: '#114DA8',
}
const envoyer = (c) => page.evaluate((cmd) => window.__ville(cmd), c)
await envoyer({
  type: 'carte',
  reperes: [],
  joueur: passant,
  position: null,
  moment: 'jour',
  ajoutes: [],
})
await envoyer({ type: 'marges', haut: 0.04, bas: 0.06 })
await page.waitForTimeout(2500)

for (const lieu of lieux) {
  await envoyer({ type: 'vue', vue: 'quartier', lieu, largeur: Number(cadre) })
  await page.waitForTimeout(1800)
  await page.screenshot({ path: path.join(dossier, `${lieu}.jpg`), type: 'jpeg', quality: 80 })
  console.log(lieu)
}
// The phone has no building: its scenes are calls, so its picture is the call's decor, someone at
// a desk with the receiver beside them.
if (seuls.length === 0 || seuls.includes('telephone')) {
  await envoyer({
    type: 'decor',
    decor: 'telephone',
    moment: 'jour',
    vue: 'large',
    acteurs: [
      {
        cle: 'appelant',
        place: 'appelant',
        expression: 'joie',
        apparence: {
          peau: '#8d5524',
          cheveux: { style: 'afro', couleur: '#1b1b1b' },
          tenue: 'chemise',
          haut: '#FFBD59',
          bas: '#33415c',
          levres: '#7a3b2e',
        },
      },
    ],
  })
  await page.waitForTimeout(2500)
  await page.screenshot({ path: path.join(dossier, 'telephone.jpg'), type: 'jpeg', quality: 80 })
  console.log('telephone')
  await envoyer({
    type: 'carte',
    reperes: [],
    joueur: passant,
    position: null,
    moment: 'jour',
    ajoutes: [],
  })
  await envoyer({ type: 'marges', haut: 0.04, bas: 0.06 })
  await page.waitForTimeout(1500)
}
if (seuls.length === 0) {
  await envoyer({ type: 'vue', vue: 'quartier', largeur: 30 })
  await page.waitForTimeout(1800)
  await page.screenshot({ path: path.join(dossier, 'ville.jpg'), type: 'jpeg', quality: 80 })
  console.log('ville')
}
await navigateur.close()
