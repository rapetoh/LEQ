// Bundles the page (three.js, the world, the runtime) into one HTML document with the app's
// font inlined, and writes it where the app and the admin import it: dist/page.js exports the
// document as a string, dist/page.html is the same document to open in a browser.
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const polices = path.resolve(racine, '../../apps/mobile/assets/polices')
const sortie = path.join(racine, 'dist')

const resultat = await build({
  entryPoints: [path.join(racine, 'src/page/entree.ts')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['safari16'],
  write: false,
  legalComments: 'none',
})
const js = resultat.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')

// The signs and the markers are written in Manrope, the app's own face (with its narrow
// no-break space, docs/STATUS.md 2026-10-24).
const face = (poids, fichier) => {
  const base64 = fs.readFileSync(path.join(polices, fichier)).toString('base64')
  return `@font-face{font-family:Manrope;font-weight:${poids};font-display:block;src:url(data:font/ttf;base64,${base64}) format('truetype')}`
}
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<style>${face(800, 'Manrope_800ExtraBold.ttf')}${face(700, 'Manrope_700Bold.ttf')}
html,body{margin:0;height:100%;overflow:hidden;background:var(--fond,#F6F3EF);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
canvas{display:block;position:fixed;inset:0;width:100vw;height:100vh}</style>
</head><body>
<script>${js}</script>
</body></html>`

fs.mkdirSync(sortie, { recursive: true })
fs.writeFileSync(path.join(sortie, 'page.html'), html)
fs.writeFileSync(path.join(sortie, 'page.js'), `export default ${JSON.stringify(html)}\n`)
fs.writeFileSync(
  path.join(sortie, 'page.d.ts'),
  'declare const page: string\nexport default page\n',
)
console.log(`page ${(html.length / 1024).toFixed(0)} Ko`)
