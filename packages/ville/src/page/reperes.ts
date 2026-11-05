// The markers above the places: a label in the app's style that follows its building on screen.
// The names and states come from the host; the page only places and draws them.
import * as THREE from 'three'

import type { Repere } from '../protocole'

const STYLE = `
.reperes { position: fixed; inset: 0; pointer-events: none; overflow: hidden; }
.repere { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center;
  transform: translate(-50%, -100%); pointer-events: auto; cursor: pointer; -webkit-tap-highlight-color: transparent;
  will-change: transform; }
.repere span.etiquette { display: flex; align-items: center; gap: 6px; padding: 7px 11px 7px 9px; border-radius: 14px;
  background: #ffffff; color: #001636; font: 800 13px/1 Manrope, -apple-system, sans-serif; white-space: nowrap;
  box-shadow: 0 6px 16px rgba(0,22,54,0.22); }
.repere.ferme span.etiquette { background: rgba(255,255,255,0.84); color: #4a5872; box-shadow: 0 4px 12px rgba(0,22,54,0.16); }
.repere .cadenas { display: none; width: 12px; height: 12px; }
.repere.ferme .cadenas { display: block; }
.repere .queue { width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent;
  border-top: 7px solid #ffffff; }
.repere.ferme .queue { border-top-color: rgba(255,255,255,0.84); }
.repere .signal { width: 8px; height: 8px; border-radius: 8px; background: #FF5E01; box-shadow: 0 0 0 4px rgba(255,94,1,0.25); }
`

const CADENAS =
  '<svg class="cadenas" viewBox="0 0 24 24" fill="none" stroke="#6b7a96" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>'

export class Reperes {
  private readonly couche: HTMLDivElement
  private readonly elements = new Map<string, HTMLDivElement>()
  private readonly ancres = new Map<string, THREE.Vector3>()
  private readonly projete = new THREE.Vector3()

  constructor(private readonly surTap: (cle: string) => void) {
    const style = document.createElement('style')
    style.textContent = STYLE
    document.head.appendChild(style)
    this.couche = document.createElement('div')
    this.couche.className = 'reperes'
    document.body.appendChild(this.couche)
  }

  /** Where each place's marker floats, in the world. */
  ancrer(cle: string, position: THREE.Vector3): void {
    this.ancres.set(cle, position)
  }

  mettreAJour(reperes: Repere[]): void {
    const vus = new Set<string>()
    for (const r of reperes) {
      vus.add(r.cle)
      let el = this.elements.get(r.cle)
      if (!el) {
        el = document.createElement('div')
        el.className = 'repere'
        el.innerHTML = `<span class="etiquette">${CADENAS}<span class="signal"></span><span class="nom"></span></span><span class="queue"></span>`
        el.addEventListener('click', (e) => {
          e.stopPropagation()
          this.surTap(r.cle)
        })
        this.couche.appendChild(el)
        this.elements.set(r.cle, el)
      }
      el.classList.toggle('ferme', !r.ouvert)
      el.querySelector<HTMLSpanElement>('.nom')!.textContent = r.libelle
      el.querySelector<HTMLSpanElement>('.signal')!.style.display = r.signal ? 'block' : 'none'
      el.setAttribute('role', 'button')
      el.setAttribute('aria-label', r.libelle)
    }
    for (const [cle, el] of this.elements) {
      if (!vus.has(cle)) {
        el.remove()
        this.elements.delete(cle)
      }
    }
  }

  /** Follows the camera: each marker over its building, hidden when off screen. */
  placer(camera: THREE.Camera, largeur: number, hauteur: number, echelle: number): void {
    for (const [cle, el] of this.elements) {
      const ancre = this.ancres.get(cle)
      // A place this page does not build yet (published before the next app build): no marker.
      if (!ancre) {
        el.style.display = 'none'
        continue
      }
      this.projete.copy(ancre).project(camera)
      const x = ((this.projete.x + 1) / 2) * largeur
      const y = ((1 - this.projete.y) / 2) * hauteur
      const dehors = x < -60 || x > largeur + 60 || y < -20 || y > hauteur + 60
      el.style.display = dehors ? 'none' : 'flex'
      if (!dehors)
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${echelle})`
    }
  }

  afficher(visible: boolean): void {
    this.couche.style.display = visible ? 'block' : 'none'
  }

  vider(): void {
    for (const el of this.elements.values()) el.remove()
    this.elements.clear()
  }
}
