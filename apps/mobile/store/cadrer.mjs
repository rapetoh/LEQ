// Frames the app captures for the App Store: the caption above, the capture in a phone outline,
// on the night blue of the app, at the size App Store Connect asks for « iPhone with Dynamic
// Island » (1206 × 2622). The order and the captions are read from docs/STORE.md (section
// « Screenshots »), so the listing keeps one source.
//   node apps/mobile/store/cadrer.mjs [dossier=apps/mobile/store/sortie]
// The captures in captures/ are the simulator's (1320 × 2868, iPhone Pro Max). The output has no
// alpha channel: App Store Connect refuses screenshots with one.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ici = path.dirname(new URL(import.meta.url).pathname)
const racine = path.resolve(ici, '../../..')
const sortie = path.resolve(process.argv[2] ?? path.join(ici, 'sortie'))
fs.mkdirSync(sortie, { recursive: true })

const LARGEUR = 1206
const HAUTEUR = 2622

// The table of docs/STORE.md: | 1 | `06-scene-en-direct.jpg` | Parle, les personnages te répondent |
const store = fs.readFileSync(path.join(racine, 'docs/STORE.md'), 'utf8')
const section = store.slice(store.indexOf('## 6. Screenshots'))
const lignes = [...section.matchAll(/^\|\s*(\d+)\s*\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|/gm)].map(
  (m) => ({ ordre: Number(m[1]), capture: m[2], legende: m[3] }),
)
if (lignes.length === 0)
  throw new Error('aucune ligne dans la section Screenshots de docs/STORE.md')

const police = (graisse, fichier) =>
  `@font-face { font-family: Manrope; font-weight: ${graisse}; src: url('file://${path.join(
    racine,
    'node_modules/@expo-google-fonts/manrope',
    fichier,
  )}'); }`

function page(capture, legende) {
  // The phone: the screen keeps the capture's proportions (440 × 956 pt), the island and the
  // corners are Apple's, scaled.
  const ecranH = 2030
  const ecranL = Math.round((ecranH * 1320) / 2868)
  const bord = 22
  const rayonEcran = Math.round(ecranL * 0.125)
  const ile = {
    l: Math.round(ecranL * 0.29),
    h: Math.round(ecranH * 0.0395),
    haut: Math.round(ecranH * 0.0112),
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${police(800, '800ExtraBold/Manrope_800ExtraBold.ttf')}
* { box-sizing: border-box; margin: 0; }
html, body { width: ${LARGEUR}px; height: ${HAUTEUR}px; overflow: hidden; }
body {
  background:
    radial-gradient(1100px 760px at 50% 1500px, rgba(17, 77, 168, 0.55), rgba(17, 77, 168, 0) 70%),
    radial-gradient(900px 520px at 50% 0px, rgba(255, 189, 89, 0.16), rgba(255, 189, 89, 0) 70%),
    #001636;
  font-family: Manrope, sans-serif;
  display: flex; flex-direction: column; align-items: center;
}
h1 {
  margin-top: 150px; width: 1000px; height: 230px;
  display: flex; align-items: center; justify-content: center; text-align: center;
  color: #fff; font-weight: 800; font-size: 90px; line-height: 1.12; letter-spacing: -2px;
  text-wrap: balance;
}
.telephone {
  margin-top: 70px; position: relative;
  width: ${ecranL + bord * 2}px; height: ${ecranH + bord * 2}px;
  border-radius: ${rayonEcran + bord}px; padding: ${bord}px;
  background: linear-gradient(145deg, #3a4150, #11151d 40%, #0b0e14 70%, #2a303b);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.10), 0 60px 120px rgba(0, 0, 0, 0.55);
}
.ecran {
  width: ${ecranL}px; height: ${ecranH}px; border-radius: ${rayonEcran}px; overflow: hidden;
  position: relative; background: #000;
}
.ecran img { width: 100%; height: 100%; display: block; }
.ile {
  position: absolute; left: 50%; top: ${ile.haut}px; transform: translateX(-50%);
  width: ${ile.l}px; height: ${ile.h}px; border-radius: ${ile.h}px; background: #000;
}
.bouton { position: absolute; width: 7px; border-radius: 4px; background: #262c37; }
</style></head><body>
<h1>${legende}</h1>
<div class="telephone">
  <div class="bouton" style="left:-7px; top:330px; height:110px"></div>
  <div class="bouton" style="left:-7px; top:480px; height:110px"></div>
  <div class="bouton" style="right:-7px; top:420px; height:170px"></div>
  <div class="ecran"><img src="file://${path.join(ici, 'captures', capture)}"><div class="ile"></div></div>
</div>
</body></html>`
}

const chrome =
  process.env.CHROME ??
  path.join(
    process.env.HOME,
    'Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  )
const navigateur = await chromium.launch({ executablePath: chrome })
const onglet = await navigateur.newPage({ viewport: { width: LARGEUR, height: HAUTEUR } })
for (const { ordre, capture, legende } of lignes) {
  const html = path.join(sortie, `.${ordre}.html`)
  fs.writeFileSync(html, page(capture, legende))
  await onglet.goto(`file://${html}`)
  await onglet.evaluate(() => document.fonts.ready)
  const brut = path.join(sortie, `.${ordre}.png`)
  await onglet.screenshot({ path: brut })
  const nom = `${String(ordre).padStart(2, '0')}-${capture.replace(/\.\w+$/, '')}.png`
  // Strip the alpha channel.
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    brut,
    '-pix_fmt',
    'rgb24',
    path.join(sortie, nom),
  ])
  fs.rmSync(brut)
  fs.rmSync(html)
  console.log(nom, '·', legende)
}
await navigateur.close()
