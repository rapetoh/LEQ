// The renderer as the phone uses it (measured on an iPhone 15, 2026-11-01): pixel ratio 2 at most,
// soft shadows, neutral tone mapping. The city draws its shadows once; a decor, small and alive,
// redraws them every image.
import * as THREE from 'three'

import { CIEL, type Moment } from '../protocole'

export function creerRendu(toile: HTMLCanvasElement, fond = '#F6F3EF'): THREE.WebGLRenderer {
  const rendu = new THREE.WebGLRenderer({
    canvas: toile,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  rendu.setSize(window.innerWidth, window.innerHeight, false)
  rendu.shadowMap.enabled = true
  rendu.shadowMap.type = THREE.PCFSoftShadowMap
  rendu.toneMapping = THREE.NeutralToneMapping
  rendu.toneMappingExposure = 1
  rendu.outputColorSpace = THREE.SRGBColorSpace
  rendu.setClearColor(fond, 1)
  return rendu
}

/** Shadows drawn once (the city) or every image (a decor). */
export function ombresStatiques(rendu: THREE.WebGLRenderer, statiques: boolean): void {
  rendu.shadowMap.autoUpdate = !statiques
  rendu.shadowMap.needsUpdate = true
}

const LUMIERE: Record<
  Moment,
  { ciel: number; soleil: number; teinte: string; fond: string; lanternes: number }
> = {
  matin: { ciel: 1.0, soleil: 0.9, teinte: '#ffe1c4', fond: CIEL.matin, lanternes: 0.25 },
  jour: { ciel: 1.0, soleil: 1.0, teinte: '#ffe8c8', fond: CIEL.jour, lanternes: 0.25 },
  soir: { ciel: 0.8, soleil: 0.75, teinte: '#ffc89a', fond: CIEL.soir, lanternes: 0.9 },
  nuit: { ciel: 0.5, soleil: 0.35, teinte: '#9fb4ff', fond: CIEL.nuit, lanternes: 1.6 },
}

/**
 * The light of the moment on a scene already lit: the sky and the sun dimmed or tinted, the
 * street lamps glowing at dusk and at night. `exterieur` also tints the sky behind.
 */
export function appliquerMoment(scene: THREE.Scene, moment: Moment, exterieur: boolean): void {
  const l = LUMIERE[moment]
  scene.traverse((o) => {
    const lumiere = o as THREE.Light & { userData: { base?: number } }
    if (lumiere.isLight) {
      lumiere.userData.base ??= lumiere.intensity
      const base = lumiere.userData.base
      if ((lumiere as THREE.HemisphereLight).isHemisphereLight) lumiere.intensity = base * l.ciel
      else if ((lumiere as THREE.DirectionalLight).isDirectionalLight) {
        lumiere.intensity = base * l.soleil
        if (exterieur && lumiere.castShadow) lumiere.color.set(l.teinte)
      }
    }
    const m = o as THREE.Mesh
    if (m.isMesh && !Array.isArray(m.material)) {
      const materiau = m.material as THREE.MeshStandardMaterial
      if (materiau.name === 'lanterne') materiau.emissiveIntensity = l.lanternes
    }
  })
  if (exterieur && scene.background instanceof THREE.Color) scene.background.set(l.fond)
}

/** The local hour as a moment of the day. */
export function momentDe(heure: number): Moment {
  if (heure >= 6 && heure < 10) return 'matin'
  if (heure >= 10 && heure < 18) return 'jour'
  if (heure >= 18 && heure < 21) return 'soir'
  return 'nuit'
}
