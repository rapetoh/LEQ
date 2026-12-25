// The seven App Store pictures, drawn as one strip and cut into panels of 1206 × 2622, the size
// App Store Connect asks for « iPhone with Dynamic Island ». The series is a night stage under a
// warm light; an orange voice line, born from the dot of « LEQ. », runs along the bottom of all
// seven and ends in a full stop on the last one. Each panel has one claim (docs/STORE.md, section
// « Screenshots », its gold words in **bold**), large crops of the app's real screens, and the
// city's own characters drawn by art.mjs.
//   node apps/mobile/store/composer.mjs [dossier=apps/mobile/store/sortie]
// The captures in captures/ are the simulator's (1320 × 2868); the status bar is always cropped
// out. The output is JPEG: App Store Connect refuses screenshots with an alpha channel.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ici = path.dirname(new URL(import.meta.url).pathname)
const racine = path.resolve(ici, '../../..')
const sortie = path.resolve(process.argv[2] ?? path.join(ici, 'sortie'))
const art = path.join(ici, 'sortie/art')
fs.mkdirSync(sortie, { recursive: true })

const L = 1206
const H = 2622
const N = 7
const SOURCE = 1320

const COULEURS = {
  nuit: '#001636',
  bleu: '#114DA8',
  or: '#FFBD59',
  orange: '#FF5E01',
}

// The claims, from the table of docs/STORE.md: | 1 | Entraîne-toi à **parler en public** |
const store = fs.readFileSync(path.join(racine, 'docs/STORE.md'), 'utf8')
const section = store.slice(store.indexOf('## 6. Screenshots'))
const titres = new Map(
  [...section.matchAll(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|/gm)].map((m) => [Number(m[1]), m[2]]),
)
for (let i = 1; i <= N; i++)
  if (!titres.get(i)) throw new Error(`docs/STORE.md : pas de titre ${i}`)

// The renders: drawn once by art.mjs, then reused.
for (const nom of ['salle', 'retorObjection', 'retorFace', 'jugeJoie'])
  if (!fs.existsSync(path.join(art, `${nom}.png`))) {
    execFileSync('node', [path.join(ici, 'art.mjs')], { stdio: 'inherit' })
    break
  }

const fichier = (p) => `file://${p}`
const capture = (nom) => fichier(path.join(ici, 'captures', `${nom}.jpg`))
const rendu = (nom) => fichier(path.join(art, `${nom}.png`))

/** A typographic French line: narrow no-break space before ? ! : ; and inside « ». */
function typo(texte) {
  return texte
    .replace(/ ?([?!;:])/g, ' $1')
    .replace(/« ?/g, '« ')
    .replace(/ ?»/g, ' »')
}

/** The claim as HTML: its **gold** words in gold, a line break where the table puts `<br>`. */
function titre(n) {
  const brut = typo(titres.get(n))
  return brut
    .split(/(\*\*[^*]+\*\*)/)
    .map((part) => (part.startsWith('**') ? `<span class="or">${part.slice(2, -2)}</span>` : part))
    .join('')
    .replace(/\s*<br>\s*/g, '<br>')
}

/**
 * A crop of a capture: the source rectangle [x, y, l, h] in capture pixels, drawn `largeur` wide
 * at (gauche, haut) in the panel, with its own corner radius and depth. `caches`: rectangles of
 * the capture, in its pixels, painted over in a colour (a sheet's close button at a crop's edge).
 */
function decoupe(
  nom,
  [sx, sy, sl, sh],
  { gauche, haut, largeur, rayon = 60, classe = 'ecran', style = '', caches = [] },
) {
  const k = largeur / sl
  const peints = caches
    .map(
      ([x, y, l, h, couleur]) =>
        `<i style="left:${Math.round((x - sx) * k)}px;top:${Math.round((y - sy) * k)}px;width:${Math.round(
          l * k,
        )}px;height:${Math.round(h * k)}px;background:${couleur}"></i>`,
    )
    .join('')
  return `<div class="${classe}" style="left:${gauche}px;top:${haut}px;width:${largeur}px;height:${Math.round(
    sh * k,
  )}px;border-radius:${rayon}px;${style}"><img src="${capture(nom)}" style="width:${Math.round(
    SOURCE * k,
  )}px;left:${Math.round(-sx * k)}px;top:${Math.round(-sy * k)}px">${peints}</div>`
}

/** A fade of a crop into the night at its top and bottom edges. */
const fondu = (haut, bas) =>
  `-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 ${haut}%,#000 ${100 - bas}%,transparent 100%);box-shadow:none;`

/** A pool of light on a face: the crop dissolves into the night all around it, no straight edge. */
const projecteur =
  '-webkit-mask-image:radial-gradient(ellipse 58% 44% at 50% 55%,#000 65%,transparent 100%);box-shadow:none;'

/** The sheets of the city's places: their background, and their close button at the top right. */
const FEUILLE = '#F4F3EE'
const FERMER = [1180, 860, 110, 110, FEUILLE]

const personnage = (nom, { gauche, haut, hauteur, style = '' }) =>
  `<img class="perso" src="${rendu(nom)}" style="left:${gauche}px;top:${haut}px;height:${hauteur}px;${style}">`

// ── The voice line ──────────────────────────────────────────────────────────────────────────
// One waveform across the strip: a centre that drifts a little, an oscillation like speech (a
// carrier with syllables), loud where the panel's moment is loud. It starts at the dot of the
// brand mark on the first panel and ends in a full stop on the last.
// The brand mark (1800 × 800, its letters from x 360, its dot centred at 1404, 549) drawn
// `hauteur` high with its letters on the panel's margin: the line leaves from its dot.
const MARQUE = { hauteur: 300, lettres: 360, point: [1404, 549] }
const echelleMarque = MARQUE.hauteur / 800
const gaucheMarque = 88 - MARQUE.lettres * echelleMarque
const LIGNE = { y: 2452, debut: gaucheMarque + MARQUE.point[0] * echelleMarque, fin: 6 * L + 1012 }
const centre = (x) => LIGNE.y + 26 * Math.sin(x / 900) + 14 * Math.sin(x / 330 + 1.1)
const hautMarque = centre(LIGNE.debut) - MARQUE.point[1] * echelleMarque
const ENVELOPPE = [
  // [x in the strip, amplitude]
  [LIGNE.debut, 0],
  [LIGNE.debut + 160, 10],
  [L - 120, 34],
  [L + 300, 84],
  [2 * L - 200, 70],
  [2 * L + 200, 36],
  [3 * L - 200, 40],
  [3 * L + 300, 82],
  [4 * L - 200, 74],
  [4 * L + 300, 58],
  [5 * L - 200, 64],
  [5 * L + 300, 46],
  [6 * L - 100, 40],
  [LIGNE.fin - 220, 12],
  [LIGNE.fin - 40, 0],
]
function enveloppe(x) {
  for (let i = 1; i < ENVELOPPE.length; i++) {
    const [x0, a0] = ENVELOPPE[i - 1]
    const [x1, a1] = ENVELOPPE[i]
    if (x <= x1) {
      const t = (x - x0) / (x1 - x0)
      const lisse = t * t * (3 - 2 * t)
      return a0 + (a1 - a0) * lisse
    }
  }
  return 0
}
function voix() {
  const points = []
  for (let x = LIGNE.debut; x <= LIGNE.fin; x += 3) {
    const syllabes = 0.55 + 0.45 * Math.abs(Math.sin(x / 150 + 0.4)) ** 0.7
    const porteuse = Math.sin(x / 11.5) * 0.78 + Math.sin(x / 5.3 + 0.9) * 0.22
    points.push(`${x.toFixed(1)},${(centre(x) + enveloppe(x) * syllabes * porteuse).toFixed(1)}`)
  }
  const fin = points.at(-1).split(',').map(Number)
  return { points: points.join(' '), fin }
}

// ── The seven panels ────────────────────────────────────────────────────────────────────────
// Each returns its HTML (positions inside the panel) and its light: where the warm stage glow
// falls behind the subject.
const PANNEAUX = [
  // 1. No interface: the hall, every face turned to the person.
  () => ({
    lumiere: 'none',
    corps: `
      <img class="plein" src="${rendu('salle')}">
      <div class="voile-salle"></div>
      <h1 class="titre grand">${titre(1)}</h1>
      <img class="marque" src="${fichier(path.join(racine, 'apps/mobile/assets/marque/sigle-blanc.png'))}">`,
  }),
  // 2. The objection: the live scene large, Rétor's line brought forward.
  () => ({
    lumiere:
      'radial-gradient(900px 900px at 78% 46%, rgba(255,189,89,0.20), rgba(255,189,89,0) 70%)',
    corps: `
      <h1 class="titre">${titre(2)}</h1>
      ${decoupe('objection', [0, 330, 1320, 1900], { gauche: 55, haut: 650, largeur: 1096, style: fondu(0, 24) })}
      ${decoupe('objection', [49, 553, 1124, 310], { gauche: 24, haut: 806, largeur: 1124, rayon: 46, classe: 'ressort' })}`,
  }),
  // 3. La Ville: the whole city edge to edge, two of its places opened over it.
  () => ({
    lumiere:
      'radial-gradient(1000px 800px at 50% 52%, rgba(17,77,168,0.55), rgba(17,77,168,0) 70%)',
    corps: `
      <h1 class="titre">${titre(3)}</h1>
      ${decoupe('ville', [0, 373, 1320, 1606], { gauche: -40, haut: 560, largeur: 1286, rayon: 0, style: fondu(9, 12) })}
      ${decoupe('lieu-radio', [0, 889, 1320, 531], { gauche: 40, haut: 1330, largeur: 800, rayon: 44, classe: 'ressort', caches: [FERMER] })}
      ${decoupe('lieu-salle-des-fetes', [0, 889, 1320, 588], { gauche: 330, haut: 1720, largeur: 840, rayon: 44, classe: 'ressort', caches: [FERMER] })}`,
  }),
  // 4. The face-à-face: Rétor himself, the thesis he will defend, the tone he takes.
  () => ({
    lumiere:
      'radial-gradient(900px 1100px at 74% 64%, rgba(255,189,89,0.26), rgba(255,189,89,0) 70%)',
    corps: `
      <h1 class="titre">${titre(4)}</h1>
      ${personnage('retorFace', { gauche: 180, haut: 760, hauteur: 1700 })}
      ${decoupe('face-a-face', [63, 594, 1193, 364], { gauche: 50, haut: 690, largeur: 1000, rayon: 50, classe: 'ressort' })}
      ${decoupe('face-a-face', [63, 1010, 1193, 810], { gauche: 40, haut: 1600, largeur: 780, rayon: 44, classe: 'ressort' })}`,
  }),
  // 5. The verdict: « Gagné », the president's sentence, the judge pleased, the skills it gave.
  () => ({
    lumiere:
      'radial-gradient(900px 900px at 26% 74%, rgba(255,189,89,0.26), rgba(255,189,89,0) 70%)',
    corps: `
      <h1 class="titre">${titre(5)}</h1>
      ${decoupe('gagne', [0, 470, 1320, 1250], { gauche: 290, haut: 620, largeur: 880 })}
      ${decoupe('gagne', [72, 975, 1081, 241], { gauche: 76, haut: 926, largeur: 1000, rayon: 40, classe: 'ressort' })}
      ${personnage('jugeJoie', { gauche: -100, haut: 1330, hauteur: 1110 })}
      ${decoupe('gagne', [40, 1770, 1240, 470], { gauche: 450, haut: 1600, largeur: 720, rayon: 40, classe: 'ressort' })}`,
  }),
  // 6. Real life: the job interview edge to edge, Nadia's question brought forward. The stage is
  // the scene's opening (the interview camera of 2026-12-24, the candidate's head kept out of the
  // crop); the question is the same scene's first one.
  () => ({
    lumiere:
      'radial-gradient(1000px 900px at 50% 62%, rgba(255,189,89,0.22), rgba(255,189,89,0) 70%)',
    corps: `
      <h1 class="titre">${titre(6)}</h1>
      ${decoupe('entretien', [120, 330, 1096, 1230], { gauche: 0, haut: 880, largeur: 1206, rayon: 0, style: projecteur })}
      ${decoupe('entretien-question', [48, 554, 1126, 245], { gauche: 30, haut: 640, largeur: 1146, rayon: 58, classe: 'ressort' })}`,
  }),
  // 7. Every day: the home, today's scene brought forward.
  () => ({
    lumiere:
      'radial-gradient(900px 900px at 50% 50%, rgba(255,189,89,0.18), rgba(255,189,89,0) 70%)',
    corps: `
      <h1 class="titre">${titre(7)}</h1>
      ${decoupe('aujourdhui', [0, 229, 1320, 2237], { gauche: 170, haut: 610, largeur: 870, style: 'transform:rotate(-3deg)' })}
      ${decoupe('aujourdhui', [60, 1440, 1199, 705], { gauche: 50, haut: 1440, largeur: 1000, rayon: 62, classe: 'ressort' })}`,
  }),
]

function page() {
  const { points, fin } = voix()
  const panneaux = PANNEAUX.map((f, i) => {
    const { lumiere, corps } = f()
    return `<section style="left:${i * L}px;background:${lumiere === 'none' ? 'none' : lumiere}">${corps}</section>`
  }).join('\n')
  const police = (graisse, f) =>
    `@font-face{font-family:Manrope;font-weight:${graisse};src:url('${fichier(
      path.join(racine, 'node_modules/@expo-google-fonts/manrope', f),
    )}')}`
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${police(800, '800ExtraBold/Manrope_800ExtraBold.ttf')}
*{box-sizing:border-box;margin:0}
html,body{width:${N * L}px;height:${H}px;overflow:hidden;background:${COULEURS.nuit}}
body{font-family:Manrope,sans-serif;position:relative;
  background:
    radial-gradient(1400px 900px at 50% 100%, rgba(17,77,168,0.35), rgba(17,77,168,0) 70%),
    ${COULEURS.nuit};
  background-size:${L}px ${H}px}
section{position:absolute;top:0;width:${L}px;height:${H}px;overflow:hidden}
.plein{position:absolute;inset:0;width:${L}px;height:${H}px}
.voile-salle{position:absolute;inset:0;background:linear-gradient(180deg,
  ${COULEURS.nuit} 0%, rgba(0,22,54,0.94) 21%, rgba(0,22,54,0.6) 33%, rgba(0,22,54,0) 46%,
  rgba(0,22,54,0) 70%, rgba(0,22,54,0.86) 86%, ${COULEURS.nuit} 100%)}
.titre{position:absolute;left:88px;top:170px;width:1040px;color:#fff;font-weight:800;
  font-size:112px;line-height:1.05;letter-spacing:-0.028em;white-space:nowrap;z-index:5}
.titre.grand{font-size:138px;top:180px}
.or{color:${COULEURS.or}}
.ecran,.ressort{position:absolute;overflow:hidden;z-index:2}
.ecran img,.ressort img{position:absolute;max-width:none}
.ecran i,.ressort i{position:absolute}
.ecran{box-shadow:0 70px 140px -30px rgba(0,0,0,0.6),0 0 0 2px rgba(255,255,255,0.07)}
.ressort{z-index:4;box-shadow:0 50px 90px -20px rgba(0,0,0,0.55),0 14px 30px rgba(0,0,0,0.25)}
.perso{position:absolute;z-index:3;filter:drop-shadow(0 40px 60px rgba(0,0,0,0.45))}
.marque{position:absolute;left:${gaucheMarque}px;top:${hautMarque}px;height:${MARQUE.hauteur}px;z-index:5}
#voix{position:absolute;left:0;top:0;z-index:6;pointer-events:none}
#grain{position:absolute;inset:0;z-index:7;opacity:0.06;mix-blend-mode:overlay;pointer-events:none}
</style></head><body>
${panneaux}
<svg id="voix" width="${N * L}" height="${H}" viewBox="0 0 ${N * L} ${H}">
  <defs><filter id="halo" x="-5%" y="-50%" width="110%" height="200%"><feGaussianBlur stdDeviation="14"/></filter></defs>
  <polyline points="${points}" fill="none" stroke="${COULEURS.orange}" stroke-width="16" stroke-opacity="0.55" stroke-linejoin="round" stroke-linecap="round" filter="url(#halo)"/>
  <polyline points="${points}" fill="none" stroke="${COULEURS.orange}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${fin[0] + 30}" cy="${fin[1]}" r="30" fill="${COULEURS.orange}"/>
</svg>
<svg id="grain" width="${N * L}" height="${H}"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#g)"/></svg>
</body></html>`
}

const html = path.join(sortie, '.bande.html')
fs.writeFileSync(html, page())
const chrome =
  process.env.CHROME ??
  path.join(
    process.env.HOME,
    'Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  )
const navigateur = await chromium.launch({ executablePath: chrome })
try {
  const onglet = await navigateur.newPage({
    viewport: { width: N * L, height: H },
    deviceScaleFactor: 1,
  })
  await onglet.goto(fichier(html))
  await onglet.evaluate(() => document.fonts.ready)
  await onglet.waitForFunction(() =>
    [...document.images].every((i) => i.complete && i.naturalWidth > 0),
  )
  await onglet.screenshot({ path: path.join(sortie, 'bande.jpg'), type: 'jpeg', quality: 90 })
  for (let i = 0; i < N; i++) {
    const nom = `${String(i + 1).padStart(2, '0')}.jpg`
    await onglet.screenshot({
      path: path.join(sortie, nom),
      type: 'jpeg',
      quality: 95,
      clip: { x: i * L, y: 0, width: L, height: H },
    })
    console.log(nom)
  }
} finally {
  await navigateur.close()
  fs.rmSync(html, { force: true })
}
