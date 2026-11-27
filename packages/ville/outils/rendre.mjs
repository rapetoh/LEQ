// Opens the built page in headless Chrome at a phone's size, sends it the commands a host would,
// and saves what it draws. For looking at a decor or the map without a phone.
//   node outils/rendre.mjs <sortie.png> <largeur> <hauteur> '<commandes JSON, une liste>' [attente ms]
// Besides the protocol's commands, the list takes what a finger does: `{ "attendre": ms }` waits,
// `{ "toucher": [x, y] }` taps the screen there, `{ "pincer": [x, y, facteur] }` spreads two
// fingers around (x, y) by `facteur` (above 1 zooms in, below 1 zooms out).
// With MESURE=1, it also prints what the last 120 images cost, counted from outside the page: the
// draw calls and triangles of an image (medians) and the script time of an image (median, p95, max),
// three.js included.
import path from 'node:path'
import { chromium } from 'playwright-core'

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const [sortie, l = '390', h = '844', commandes = '[]', attente = '1500'] = process.argv.slice(2)
if (!sortie) {
  console.error('usage: rendre.mjs <sortie.png> <largeur> <hauteur> <commandes> [attente]')
  process.exit(1)
}
const mesurer = Boolean(process.env.MESURE)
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
  hasTouch: true,
})
const cdp = await page.context().newCDPSession(page)
async function doigts(type, points) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(([x, y], id) => ({ x, y, id })),
  })
}
async function pincer(x, y, facteur) {
  const ecart = (d) => [
    [x - d, y],
    [x + d, y],
  ]
  await doigts('touchStart', ecart(50))
  for (let i = 1; i <= 10; i++) {
    await doigts('touchMove', ecart(50 + (50 * facteur - 50) * (i / 10)))
    await page.waitForTimeout(16)
  }
  await doigts('touchEnd', [])
}
const evenements = []
await page.exposeFunction('__hote', (e) => evenements.push(e))
await page.addInitScript(() => {
  window.ReactNativeWebView = { postMessage: (m) => window.__hote(JSON.parse(m)) }
})
if (mesurer) {
  await page.addInitScript(() => {
    const images = []
    let courante = { appels: 0, triangles: 0 }
    const compter = (proto) => {
      for (const nom of [
        'drawElements',
        'drawArrays',
        'drawElementsInstanced',
        'drawArraysInstanced',
      ]) {
        const original = proto[nom]
        if (!original) continue
        // drawElements(mode, count, …), drawArrays(mode, first, count, …); 4 is TRIANGLES.
        proto[nom] = function (...args) {
          courante.appels += 1
          if (args[0] === 4) courante.triangles += args[nom.startsWith('drawArrays') ? 2 : 1] / 3
          return original.apply(this, args)
        }
      }
    }
    compter(WebGLRenderingContext.prototype)
    compter(WebGL2RenderingContext.prototype)
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (rappel) =>
      raf((t) => {
        courante = { appels: 0, triangles: 0 }
        const debut = performance.now()
        rappel(t)
        images.push({ ms: performance.now() - debut, ...courante })
        if (images.length > 120) images.shift()
      })
    window.__mesures = () => images.slice()
  })
}
page.on('pageerror', (e) => console.error('[erreur]', e.message))
await page.goto(`file://${path.join(racine, 'dist/page.html')}`)
await page.waitForFunction(() => typeof window.__ville === 'function')
for (const c of JSON.parse(commandes)) {
  if (c.attendre) {
    await page.waitForTimeout(c.attendre)
    continue
  }
  if (c.toucher) {
    await page.touchscreen.tap(c.toucher[0], c.toucher[1])
    continue
  }
  if (c.pincer) {
    await pincer(...c.pincer)
    continue
  }
  await page.evaluate((cmd) => window.__ville(cmd), c)
}
await page.waitForTimeout(Number(attente))
await page.screenshot({ path: sortie })
if (mesurer) {
  const images = (await page.evaluate(() => window.__mesures())).filter((i) => i.appels > 0)
  const rang = (liste, q) => {
    const triee = [...liste].sort((p, s) => p - s)
    return triee[Math.min(triee.length - 1, Math.floor(q * triee.length))] ?? 0
  }
  const ms = images.map((i) => i.ms)
  console.log(
    JSON.stringify({
      images: images.length,
      appels: rang(
        images.map((i) => i.appels),
        0.5,
      ),
      triangles: Math.round(
        rang(
          images.map((i) => i.triangles),
          0.5,
        ),
      ),
      ms: Number(rang(ms, 0.5).toFixed(2)),
      p95: Number(rang(ms, 0.95).toFixed(2)),
      max: Number(Math.max(0, ...ms).toFixed(2)),
    }),
  )
}
console.log(JSON.stringify(evenements))
await navigateur.close()
