// Opens the built page in headless Chrome at a phone's size, sends it the commands a host would,
// and saves what it draws. For looking at a decor or the map without a phone.
//   node outils/rendre.mjs <sortie.png> <largeur> <hauteur> '<commandes JSON, une liste>' [attente ms]
import path from 'node:path'
import { chromium } from 'playwright-core'

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const [sortie, l = '390', h = '844', commandes = '[]', attente = '1500'] = process.argv.slice(2)
if (!sortie) {
  console.error('usage: rendre.mjs <sortie.png> <largeur> <hauteur> <commandes> [attente]')
  process.exit(1)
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
const page = await navigateur.newPage({
  viewport: { width: Number(l), height: Number(h) },
  deviceScaleFactor: 2,
})
const evenements = []
await page.exposeFunction('__hote', (e) => evenements.push(e))
await page.addInitScript(() => {
  window.ReactNativeWebView = { postMessage: (m) => window.__hote(JSON.parse(m)) }
})
page.on('pageerror', (e) => console.error('[erreur]', e.message))
await page.goto(`file://${path.join(racine, 'dist/page.html')}`)
await page.waitForFunction(() => typeof window.__ville === 'function')
for (const c of JSON.parse(commandes)) {
  if (c.attendre) {
    await page.waitForTimeout(c.attendre)
    continue
  }
  await page.evaluate((cmd) => window.__ville(cmd), c)
}
await page.waitForTimeout(Number(attente))
await page.screenshot({ path: sortie })
console.log(JSON.stringify(evenements))
await navigateur.close()
