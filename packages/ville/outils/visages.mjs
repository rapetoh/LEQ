// Every scene of the bank, its decor built with its cast and seen from the view it opens on, and
// the faces a piece of decor hides from that camera (a bar, a counter, a wall). On 2026-12-24 it
// found the Tribunal's bar across the pleader's face, a class seen from behind its back wall and
// a market stall whose fruit rose above the seller's mouth. Glass and light beams do not count.
//   node packages/ville/outils/visages.mjs [fichier de scènes…]
// Prints the scenes with a hidden face and exits 1 when there is one. Needs the Chrome that
// playwright installs (or CHROME=…); not part of `npm run check`.
import { build } from 'esbuild'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'

const ici = path.dirname(new URL(import.meta.url).pathname)
const depot = path.resolve(ici, '../../..')
const contenu = path.join(depot, 'supabase/contenu/ville')
const fichiers = process.argv.slice(2)
const sources =
  fichiers.length > 0
    ? fichiers.map((f) => path.resolve(f))
    : fs
        .readdirSync(path.join(contenu, 'scenarios'))
        .filter((f) => f.endsWith('.json'))
        .map((f) => path.join(contenu, 'scenarios', f))

const apparences = new Map(
  JSON.parse(fs.readFileSync(path.join(contenu, 'personnages.json'), 'utf8')).map((p) => [
    p.cle,
    p.apparence,
  ]),
)
const repli = apparences.get('retor')
const scenes = []
for (const f of sources) {
  const lu = JSON.parse(fs.readFileSync(f, 'utf8'))
  for (const s of Array.isArray(lu) ? lu : (lu.scenarios ?? [])) {
    const c = s.contenu ?? s
    if (!c.decor) continue
    scenes.push({
      titre: s.titre,
      decor: c.decor.cle,
      options: c.decor.options ?? {},
      vue: c.decor.vue ?? null,
      acteurs: (c.decor.distribution ?? []).map((a) => ({
        cle: a.personnage,
        place: a.place,
        apparence: apparences.get(a.personnage) ?? repli,
      })),
    })
  }
}

const resultat = await build({
  entryPoints: [path.join(ici, 'visages-page.ts')],
  bundle: true,
  format: 'iife',
  target: ['chrome120'],
  write: false,
  legalComments: 'none',
})
const page = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'leq-visages-')), 'page.html')
fs.writeFileSync(
  page,
  `<!doctype html><meta charset="utf-8"><body><script>${resultat.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`,
)
const chrome =
  process.env.CHROME ??
  path.join(
    os.homedir(),
    'Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  )
const navigateur = await chromium.launch({ executablePath: chrome })
try {
  const onglet = await navigateur.newPage({ viewport: { width: 402, height: 874 } })
  onglet.on('pageerror', (e) => console.error('[erreur]', e.message))
  await onglet.goto(`file://${page}`)
  const caches = await onglet.evaluate(([s]) => window.__visages(s, 402 / 874), [scenes])
  for (const c of caches)
    console.log(
      `${c.decor} · ${c.vue ?? 'vue par défaut'} · ${c.titre} : ${c.cle} (${c.place}), ${c.points.join(', ')}`,
    )
  console.log(`${caches.length} visage(s) caché(s) sur ${scenes.length} scènes.`)
  process.exitCode = caches.length > 0 ? 1 : 0
} finally {
  await navigateur.close()
}
