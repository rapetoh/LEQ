// The page: one canvas, one scene at a time (the city, a decor, a preview), driven by the host's
// commands. In the app it runs in a web view; in the admin, in an iframe. The two hosts talk to it
// the same way, and it answers them the same way.
import * as THREE from 'three'

import { regler } from '../monde/kit.js'
import { VERSION_PROTOCOLE, type Commande, type Evenement, type Voisin } from '../protocole'
import { Apercu } from './apercu'
import { CarteVivante } from './carte'
import { DecorVivant } from './decor'
import { appliquerMoment, creerRendu, ombresStatiques } from './rendu'

declare global {
  interface Window {
    __ville?: (commande: Commande) => void
    /** The ground the host shows while the page loads, set before the page runs. */
    __fond?: string
    ReactNativeWebView?: { postMessage(message: string): void }
  }
}

function envoyer(evenement: Evenement): void {
  const message = JSON.stringify(evenement)
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message)
  else if (window.parent !== window) window.parent.postMessage(evenement, '*')
}

window.addEventListener('error', (e) => envoyer({ type: 'erreur', message: String(e.message) }))
window.addEventListener('unhandledrejection', (e) =>
  envoyer({ type: 'erreur', message: String(e.reason) }),
)

regler('telephone')
const toile = document.createElement('canvas')
document.body.appendChild(toile)
const rendu = creerRendu(toile, window.__fond)

type Scene =
  | { genre: 'carte'; vivante: CarteVivante }
  | { genre: 'decor'; vivante: DecorVivant; cle: string }
  | { genre: 'apercu'; vivante: Apercu }

let courante: Scene | null = null
/** The panel the host covers a scene with, measured once and kept from one decor to the next. */
let margesDecor: { haut: number; bas: number } | null = null
/** The city is costly to build: it is kept while a decor plays, and found again after. */
let carte: CarteVivante | null = null
/** A neighbourhood sent before the city: drawn with it. */
let voisinsEnAttente: unknown = null
let enPause = false
/** Taps on the people of a decor go to the host while this is on (« Lis la salle »). */
let touchable = false
let appui: { x: number; y: number; t: number } | null = null
toile.addEventListener('pointerdown', (e) => {
  appui = { x: e.clientX, y: e.clientY, t: performance.now() }
})
toile.addEventListener('pointerup', (e) => {
  const a = appui
  appui = null
  if (!touchable || !a || courante?.genre !== 'decor') return
  if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > 14 || performance.now() - a.t > 900) return
  const qui = courante.vivante.toucher(e.clientX, e.clientY, window.innerWidth, window.innerHeight)
  if (qui) envoyer({ type: 'acteurTouche', cle: qui.cle, place: qui.place })
})

function liberer(scene: THREE.Scene): void {
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.geometry) m.geometry.dispose()
  })
}

function aspect(): number {
  return window.innerWidth / Math.max(1, window.innerHeight)
}

function executer(c: Commande): void {
  switch (c.type) {
    case 'carte': {
      if (courante?.genre === 'decor') liberer(courante.vivante.scene)
      margesDecor = null
      if (!carte) {
        carte = new CarteVivante(toile, {
          reperes: c.reperes,
          joueur: c.joueur,
          position: c.position,
          moment: c.moment,
          ajoutes: c.ajoutes,
          voisins: (c.voisins ?? voisinsEnAttente ?? []) as Voisin[],
          surLieu: (cle) => envoyer({ type: 'lieu', cle }),
          surArrivee: (cle) => envoyer({ type: 'arrive', cle }),
        })
        voisinsEnAttente = null
      } else {
        carte.mettreAJourReperes(c.reperes)
        carte.habillerJoueur(c.joueur)
        // A city sent again without its neighbours keeps the ones it has.
        if (c.voisins) carte.poserVoisins(c.voisins)
        appliquerMoment(carte.scene, c.moment, true)
      }
      carte.activer(true)
      courante = { genre: 'carte', vivante: carte }
      ombresStatiques(rendu, true)
      annoncer()
      break
    }
    case 'reperes':
      carte?.mettreAJourReperes(c.reperes)
      break
    case 'voisins':
      if (carte) carte.poserVoisins(c.voisins)
      else voisinsEnAttente = c.voisins
      break
    case 'aller':
      carte?.aller(c.lieu)
      break
    case 'vue':
      carte?.vue(c.vue, c.lieu, c.largeur)
      break
    case 'marges':
      if (courante?.genre === 'decor') {
        margesDecor = { haut: c.haut, bas: c.bas }
        courante.vivante.definirMarges(c.haut, c.bas)
      } else carte?.definirMarges(c.haut, c.bas)
      break
    case 'decor': {
      if (courante?.genre === 'decor') liberer(courante.vivante.scene)
      carte?.activer(false)
      const vivante = new DecorVivant(c.decor, c.acteurs, c.options ?? {}, aspect(), c.vue)
      // A decor put back mid-scene keeps the panel the host already measured.
      if (margesDecor) vivante.definirMarges(margesDecor.haut, margesDecor.bas, true)
      appliquerMoment(vivante.scene, c.moment, vivante.scene.background instanceof THREE.Color)
      courante = { genre: 'decor', vivante, cle: c.decor }
      ombresStatiques(rendu, false)
      annoncer()
      envoyer({
        type: 'decorPret',
        decor: c.decor,
        places: vivante.places,
        foule: vivante.tailleFoule,
        vues: vivante.nomsVues,
      })
      break
    }
    case 'acteur':
      if (courante?.genre === 'decor') {
        const v = courante.vivante
        v.acteur(c.cle)?.agir(c.action, v.regardable)
      }
      break
    case 'apparence':
      if (courante?.genre === 'decor') courante.vivante.rhabiller(c.cle, c.apparence)
      break
    case 'camera':
      if (courante?.genre === 'decor') courante.vivante.allerVers(c.vue)
      break
    case 'foule':
      if (courante?.genre === 'decor') courante.vivante.foule(c.presents)
      break
    case 'apercu': {
      if (courante?.genre === 'apercu' || courante?.genre === 'decor')
        liberer(courante.vivante.scene)
      carte?.activer(false)
      courante = { genre: 'apercu', vivante: new Apercu(c.reglages, c.acteur) }
      ombresStatiques(rendu, false)
      break
    }
    case 'cadrerSur':
      if (courante?.genre === 'decor') courante.vivante.cadrerSur(c.places, c.yeux === true)
      break
    case 'touchable':
      touchable = c.actif
      break
    case 'marquer':
      if (courante?.genre === 'decor') courante.vivante.marquer(c.place, c.etat)
      break
    case 'signes':
      if (courante?.genre === 'decor') courante.vivante.signes(c.signes)
      break
    case 'pause':
      enPause = true
      break
    case 'reprise':
      enPause = false
      break
  }
}

// Signs are drawn into textures with the app's font: nothing is built before it has loaded, or
// the first sign would be drawn in the system's serif.
const enAttente: Commande[] = []
let policesPretes = false

function executerSur(commande: Commande): void {
  try {
    executer(commande)
  } catch (e) {
    envoyer({ type: 'erreur', message: e instanceof Error ? e.message : String(e) })
  }
}

window.__ville = (commande) => {
  if (!policesPretes) enAttente.push(commande)
  else executerSur(commande)
}
window.addEventListener('message', (e: MessageEvent) => {
  if (e.source !== window.parent || typeof e.data !== 'object' || e.data === null) return
  window.__ville?.(e.data as Commande)
})

window.addEventListener('resize', () => {
  rendu.setSize(window.innerWidth, window.innerHeight, false)
  if (!courante) return
  if (courante.genre === 'carte') courante.vivante.redimensionner()
  else if (courante.genre === 'decor') courante.vivante.redimensionner(aspect())
  else courante.vivante.redimensionner()
})
document.addEventListener('visibilitychange', () => {
  enPause = document.hidden
})

/**
 * Images still to draw before the new scene counts as on screen. The first one compiles the
 * shaders and draws the shadows, which takes a moment on a phone: the host keeps its veil until
 * `visible`, and a scene built while the page sleeps (a tab not shown yet) is still drawn once.
 */
let avantVisible = 0
function annoncer(): void {
  avantVisible = 2
}

let precedent = performance.now()
function image(maintenant: number): void {
  requestAnimationFrame(image)
  const dt = Math.min(0.1, (maintenant - precedent) / 1000)
  precedent = maintenant
  if (!courante || (enPause && avantVisible === 0)) return
  const t = maintenant / 1000
  courante.vivante.avancer(t, dt)
  rendu.render(courante.vivante.scene, courante.vivante.camera)
  if (courante.genre === 'carte') courante.vivante.dessinerReperes()
  if (avantVisible > 0) {
    avantVisible -= 1
    if (avantVisible === 0) envoyer({ type: 'visible' })
  }
}
requestAnimationFrame(image)

void Promise.all([document.fonts.load('800 72px Manrope'), document.fonts.load('700 13px Manrope')])
  .catch(() => undefined)
  .then(() => {
    policesPretes = true
    for (const c of enAttente.splice(0)) executerSur(c)
    envoyer({ type: 'pret', version: VERSION_PROTOCOLE })
  })
