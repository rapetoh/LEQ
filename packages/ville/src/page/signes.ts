// The signs above listeners on the easier difficulties of « Lis la salle »: a white badge with an
// icon, drawn with paths, never words, so the room is still read from faces and bodies and the
// sign only confirms what the face says. A moon for someone who has dropped out, a question mark
// for doubt, a lightning bolt for anger, a star for someone won over.
import * as THREE from 'three'

import type { Signe } from '../protocole'

const COTE = 128

const COULEURS: Record<Signe, string> = {
  ennui: '#5d6f99',
  doute: '#FF5E01',
  colere: '#e0313f',
  joie: '#f0a500',
}

function dessiner(c: CanvasRenderingContext2D, signe: Signe): void {
  c.fillStyle = COULEURS[signe]
  c.strokeStyle = COULEURS[signe]
  c.lineCap = 'round'
  c.lineJoin = 'round'
  switch (signe) {
    case 'ennui': {
      // A crescent moon: a disc with a disc taken out of it.
      c.beginPath()
      c.arc(64, 64, 30, 0, Math.PI * 2)
      c.fill()
      c.globalCompositeOperation = 'destination-out'
      c.beginPath()
      c.arc(80, 52, 26, 0, Math.PI * 2)
      c.fill()
      c.globalCompositeOperation = 'source-over'
      break
    }
    case 'doute': {
      c.lineWidth = 13
      c.beginPath()
      c.arc(64, 50, 18, Math.PI * 1.05, Math.PI * 2.35)
      c.quadraticCurveTo(64, 68, 64, 78)
      c.stroke()
      c.beginPath()
      c.arc(64, 98, 7.5, 0, Math.PI * 2)
      c.fill()
      break
    }
    case 'colere': {
      c.beginPath()
      c.moveTo(72, 24)
      c.lineTo(42, 70)
      c.lineTo(62, 70)
      c.lineTo(54, 104)
      c.lineTo(88, 54)
      c.lineTo(67, 54)
      c.closePath()
      c.fill()
      break
    }
    case 'joie': {
      c.beginPath()
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 34 : 15
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const x = 64 + Math.cos(a) * r
        const y = 66 + Math.sin(a) * r
        if (i === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.closePath()
      c.fill()
      break
    }
  }
}

const textures = new Map<Signe, THREE.Texture>()

function texture(signe: Signe): THREE.Texture {
  const deja = textures.get(signe)
  if (deja) return deja
  const toile = document.createElement('canvas')
  toile.width = COTE
  toile.height = COTE
  const c = toile.getContext('2d')!
  // The badge: white, with a soft ring so it holds on a light wall too.
  c.fillStyle = 'rgba(0, 22, 54, 0.22)'
  c.beginPath()
  c.arc(64, 66, 60, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#ffffff'
  c.beginPath()
  c.arc(64, 64, 56, 0, Math.PI * 2)
  c.fill()
  dessiner(c, signe)
  const t = new THREE.CanvasTexture(toile)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  textures.set(signe, t)
  return t
}

/** A sign that keeps its size on screen whatever the distance, drawn over everything. */
export function creerSigne(signe: Signe): THREE.Sprite {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture(signe),
      sizeAttenuation: false,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    }),
  )
  s.renderOrder = 20
  return s
}

/** The height of a sign, as a fraction of the screen's. */
export const TAILLE_SIGNE = 0.044
