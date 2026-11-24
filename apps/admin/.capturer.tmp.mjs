// Signs in to the deployed admin and captures pages at the given widths.
import { chromium } from 'playwright-core'
const [sortie, largeursArg, ...chemins] = process.argv.slice(2)
const largeurs = largeursArg.split(',').map(Number)
const navigateur = await chromium.launch({ executablePath: '/Users/roch/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' })
const base = 'https://leq-serveur.fly.dev/admin'
for (const largeur of largeurs) {
  const page = await navigateur.newPage({ viewport: { width: largeur, height: 900 }, deviceScaleFactor: largeur < 500 ? 2 : 1 })
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  await page.goto(`${base}/`)
  await page.waitForTimeout(1500)
  if (await page.locator('input[type=email]').count()) {
    await page.fill('input[type=email]', process.env.EMAIL)
    await page.fill('input[type=password]', process.env.MDP)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(3000)
  }
  for (const chemin of chemins) {
    await page.goto(`${base}${chemin}`)
    await page.waitForTimeout(3500)
    const nom = `${sortie}/${chemin.replace(/[^a-z0-9]+/gi, '_')}_${largeur}.png`
    await page.screenshot({ path: nom, fullPage: true })
    console.log(nom, erreurs.length ? 'ERREURS ' + erreurs.slice(0, 3).join(' | ') : 'ok')
    erreurs.length = 0
  }
  await page.close()
}
await navigateur.close()
