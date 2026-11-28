// The markers above the places: a label in the app's style that follows its building on screen.
// The names and states come from the host; the page only places and draws them. The players'
// houses have lighter ones (« Le quartier »): in the neighbourhood, a house and the name over the
// player's head, flying away from the twin house so neither name covers the other player; when the
// whole town is on screen, the house alone, where 24 names would bury the places.
import * as THREE from 'three'

import type { Repere } from '../protocole'

/** A player's house on the map: its key, the name the host wrote, where its marker floats. */
export interface RepereVoisin {
  cle: string
  libelle: string
  ancre: THREE.Vector3
  /** The lot's side in its block: the name flies to the left (-1) or to the right (1). */
  cote: -1 | 1
}

/** The room a name keeps from the screen's sides, in pixels. */
const BORD = 8

/** Where a marker's tip sits in it, for each way it is drawn. */
const POINTE = {
  centre: 'translate(-50%, -100%)',
  gauche: 'translate(calc(-100% + 16px), -100%)',
  droite: 'translate(-16px, -100%)',
}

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
.repere { z-index: 2; }
.repere.voisin { z-index: 1; }
.repere.voisin span.etiquette { gap: 5px; padding: 5px 9px 5px 6px; border-radius: 12px; font: 700 12px/1 Manrope, -apple-system, sans-serif;
  color: #001636; box-shadow: 0 4px 12px rgba(0,22,54,0.18); }
.repere.voisin .nom { max-width: 132px; overflow: hidden; text-overflow: ellipsis; }
.repere.voisin .maison { width: 14px; height: 14px; flex: none; }
.repere.voisin .queue { border-left-width: 5px; border-right-width: 5px; border-top-width: 5px; }
.repere.voisin.gauche { align-items: flex-end; transform-origin: calc(100% - 16px) 100%; }
.repere.voisin.gauche .queue { margin-right: 11px; }
.repere.voisin.droite { align-items: flex-start; transform-origin: 16px 100%; }
.repere.voisin.droite .queue { margin-left: 11px; }
.repere.voisin.loin { align-items: center; transform-origin: 50% 100%; }
.repere.voisin.loin .queue { margin: 0; }
.repere.voisin.loin span.etiquette { padding: 3px; border-radius: 9px; box-shadow: 0 2px 8px rgba(0,22,54,0.18); }
.repere.voisin.loin .maison { width: 12px; height: 12px; }
.repere.voisin.loin .queue { border-left-width: 4px; border-right-width: 4px; border-top-width: 4px; }
.repere.voisin.loin .nom { display: none; }
`

const MAISON =
  '<svg class="maison" viewBox="0 0 24 24" fill="#114DA8"><path d="M12 3.2 2.6 11a1.2 1.2 0 0 0 1.5 1.9l.9-.8V19a2 2 0 0 0 2 2h3.5v-5.2h3V21H17a2 2 0 0 0 2-2v-6.9l.9.8a1.2 1.2 0 0 0 1.5-1.9z"/></svg>'

const CADENAS =
  '<svg class="cadenas" viewBox="0 0 24 24" fill="none" stroke="#6b7a96" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>'

export class Reperes {
  private readonly couche: HTMLDivElement
  private readonly elements = new Map<string, HTMLDivElement>()
  private readonly ancres = new Map<string, THREE.Vector3>()
  private readonly voisins = new Map<
    string,
    {
      el: HTMLDivElement
      etiquette: HTMLSpanElement
      ancre: THREE.Vector3
      /** Its width on screen before scaling, measured once it shows; 0 until then. */
      largeur: number
      /** How far the name slid back inside the screen, its tip still over the player. */
      decale: number
    }
  >()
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

  /** The players' houses, in place of the ones shown. */
  poserVoisins(liste: RepereVoisin[]): void {
    const vus = new Set<string>()
    for (const v of liste) {
      vus.add(v.cle)
      let entree = this.voisins.get(v.cle)
      if (!entree) {
        const el = document.createElement('div')
        el.className = 'repere voisin'
        el.innerHTML = `<span class="etiquette">${MAISON}<span class="nom"></span></span><span class="queue"></span>`
        el.addEventListener('click', (e) => {
          e.stopPropagation()
          this.surTap(v.cle)
        })
        el.setAttribute('role', 'button')
        this.couche.appendChild(el)
        const etiquette = el.querySelector<HTMLSpanElement>('.etiquette')!
        entree = { el, etiquette, ancre: v.ancre, largeur: 0, decale: 0 }
        this.voisins.set(v.cle, entree)
      }
      entree.ancre = v.ancre
      entree.largeur = 0
      entree.el.classList.toggle('gauche', v.cote < 0)
      entree.el.classList.toggle('droite', v.cote > 0)
      entree.el.querySelector<HTMLSpanElement>('.nom')!.textContent = v.libelle
      entree.el.setAttribute('aria-label', v.libelle)
    }
    for (const [cle, { el }] of this.voisins) {
      if (!vus.has(cle)) {
        el.remove()
        this.voisins.delete(cle)
      }
    }
  }

  /**
   * Follows the camera: each marker over its building, hidden when off screen. `loin`: the whole
   * town is on screen, the houses' markers lose their names, but for `visite`, the house the
   * person's character walks to or stands at: its sheet is open, and the map says whose it is.
   */
  placer(
    camera: THREE.Camera,
    largeur: number,
    hauteur: number,
    echelle: number,
    loin = false,
    visite: string | null = null,
  ): void {
    for (const [cle, el] of this.elements) {
      // A place this page does not build yet (published before the next app build): no marker.
      this.suivre(el, this.ancres.get(cle), camera, largeur, hauteur, echelle, POINTE.centre)
    }
    for (const [cle, v] of this.voisins) {
      const { el, etiquette, ancre } = v
      const petit = loin && cle !== visite
      if (el.classList.contains('loin') !== petit) {
        el.classList.toggle('loin', petit)
        v.largeur = 0
      }
      const gauche = el.classList.contains('gauche')
      const pointe = petit ? POINTE.centre : gauche ? POINTE.gauche : POINTE.droite
      const x = this.suivre(el, ancre, camera, largeur, hauteur, echelle, pointe)
      // A name that would run off a side of the screen slides back in, as long as it still covers
      // its tip, which stays over the player.
      let decale = 0
      if (x !== null && !petit) {
        if (v.largeur === 0) v.largeur = el.offsetWidth
        const w = v.largeur * echelle
        const gaucheNom = gauche ? x + 16 * echelle - w : x - 16 * echelle
        const droiteNom = gaucheNom + w
        let d = 0
        if (droiteNom > largeur - BORD) d = largeur - BORD - droiteNom
        if (gaucheNom + d < BORD) d = BORD - gaucheNom
        const tip = 14 * echelle
        d = THREE.MathUtils.clamp(d, x + tip - droiteNom, x - tip - gaucheNom)
        decale = Math.round(d / echelle)
      }
      if (decale !== v.decale) {
        v.decale = decale
        etiquette.style.transform = decale ? `translateX(${decale}px)` : ''
      }
    }
  }

  /** Places a marker over its anchor; answers its x on screen, or null when it is off screen. */
  private suivre(
    el: HTMLDivElement,
    ancre: THREE.Vector3 | undefined,
    camera: THREE.Camera,
    largeur: number,
    hauteur: number,
    echelle: number,
    pointe: string,
  ): number | null {
    if (!ancre) {
      el.style.display = 'none'
      return null
    }
    this.projete.copy(ancre).project(camera)
    const x = ((this.projete.x + 1) / 2) * largeur
    const y = ((1 - this.projete.y) / 2) * hauteur
    // A name flying sideways shows from further off the edge than a centred one.
    const marge = pointe === POINTE.centre ? 60 : 160
    const dehors = x < -marge || x > largeur + marge || y < -20 || y > hauteur + 60
    el.style.display = dehors ? 'none' : 'flex'
    if (dehors) return null
    el.style.transform = `translate(${x}px, ${y}px) ${pointe} scale(${echelle})`
    return x
  }

  afficher(visible: boolean): void {
    this.couche.style.display = visible ? 'block' : 'none'
  }

  vider(): void {
    for (const el of this.elements.values()) el.remove()
    this.elements.clear()
    for (const { el } of this.voisins.values()) el.remove()
    this.voisins.clear()
  }
}
