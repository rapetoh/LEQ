// Rooms seen as a cutaway, the Sims way: a floor and two walls, lit like a stage.
import * as THREE from 'three'
import { a, boite, capsule, cylindre, groupe, mat, maille, sphere, texture } from './kit.js'

function toile(dessin, l = 512, h = 512, repeter = [1, 1]) {
  const c = document.createElement('canvas')
  c.width = l
  c.height = h
  dessin(c.getContext('2d'), l, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeter)
  t.anisotropy = 8
  return t
}

export function parquet(couleur = '#c9a27a', repeter = [3, 3]) {
  return toile((x, l, h) => {
    x.fillStyle = couleur
    x.fillRect(0, 0, l, h)
    const lames = 8
    for (let i = 0; i < lames; i++) {
      for (let j = 0; j < 3; j++) {
        const decal = (i % 2) * (h / 6)
        const y0 = j * (h / 3) + decal
        const v = 0.9 + ((i * 7 + j * 13) % 5) * 0.035
        x.fillStyle = `rgba(${v > 1 ? 255 : 0},${v > 1 ? 240 : 0},${v > 1 ? 220 : 0},${Math.abs(1 - v) * 1.2})`
        x.fillRect(i * (l / lames), y0, l / lames, h / 3)
        x.fillStyle = 'rgba(60,30,10,0.28)'
        x.fillRect(i * (l / lames), y0, l / lames, 3)
      }
      x.fillStyle = 'rgba(60,30,10,0.3)'
      x.fillRect(i * (l / lames), 0, 3, h)
    }
  }, 512, 512, repeter)
}

export function carrelage(c1 = '#f3eee4', c2 = '#2b3550', repeter = [4, 4]) {
  return toile((x, l, h) => {
    const n = 4
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      x.fillStyle = (i + j) % 2 ? c2 : c1
      x.fillRect((i * l) / n, (j * h) / n, l / n, h / n)
    }
  }, 256, 256, repeter)
}

/**
 * A room of l (x) by p (z), walls at the back (z = -p/2) and on the left (x = -l/2).
 * soubassement: the wood panelling height.
 */
export function piece({ l = 11, p = 9, h = 3.6, sol, mur = '#efe2c9', boiserie = '#6b4632', soubassement = 1.2, plinthe = true } = {}) {
  const g = new THREE.Group()
  const ep = 0.25
  const plancher = boite(l, 0.3, p, 0.05, sol ?? new THREE.MeshStandardMaterial({ map: parquet(), roughness: 0.55 }))
  a(plancher, 0, -0.15, 0)
  g.add(plancher)
  // Floor edge seen from the front: a thick slab, like a diorama base.
  g.add(a(boite(l + 0.02, 0.5, p + 0.02, 0.05, '#2a1f1a'), 0, -0.55, 0))
  const murFond = boite(l, h, ep, 0.03, mur)
  a(murFond, 0, h / 2, -p / 2 - ep / 2)
  const murGauche = boite(ep, h, p + ep, 0.03, mur)
  a(murGauche, -l / 2 - ep / 2, h / 2, -ep / 2)
  g.add(murFond, murGauche)
  if (soubassement > 0) {
    g.add(a(boite(l, soubassement, 0.06, 0.02, boiserie), 0, soubassement / 2, -p / 2 + 0.03))
    g.add(a(boite(0.06, soubassement, p, 0.02, boiserie), -l / 2 + 0.03, soubassement / 2, 0))
    // Moulding on the panelling.
    for (let i = 0; i < Math.floor(l / 1.4); i++) {
      g.add(a(boite(1.0, soubassement - 0.35, 0.03, 0.01, mat(boiserie, { roughness: 0.5 })), -l / 2 + 0.85 + i * 1.4, soubassement / 2, -p / 2 + 0.075))
    }
    for (let i = 0; i < Math.floor(p / 1.4); i++) {
      g.add(a(boite(0.03, soubassement - 0.35, 1.0, 0.01, mat(boiserie, { roughness: 0.5 })), -l / 2 + 0.075, soubassement / 2, -p / 2 + 0.85 + i * 1.4))
    }
    g.add(a(boite(l, 0.08, 0.12, 0.02, '#4d3122'), 0, soubassement, -p / 2 + 0.06))
    g.add(a(boite(0.12, 0.08, p, 0.02, '#4d3122'), -l / 2 + 0.06, soubassement, 0))
  }
  // Cornice.
  g.add(a(boite(l, 0.14, 0.2, 0.03, '#fbf6ec'), 0, h - 0.07, -p / 2 + 0.1))
  g.add(a(boite(0.2, 0.14, p, 0.03, '#fbf6ec'), -l / 2 + 0.1, h - 0.07, 0))
  return g
}

/** A tall window on the left wall, with daylight in the glass. */
export function fenetreMurGauche(z, y, l = 1.3, h = 2.0, xMur = -5.5) {
  const g = new THREE.Group()
  g.add(a(boite(0.1, h + 0.2, l + 0.2, 0.03, '#fbf6ec'), 0, 0, 0))
  g.add(a(boite(0.12, h, l, 0.02, mat('#cfe6ff', { emissive: '#bfdcff', emissiveIntensity: 0.55, roughness: 0.2 })), 0.01, 0, 0))
  g.add(a(boite(0.14, h, 0.05, 0.01, '#fbf6ec'), 0.02, 0, 0))
  g.add(a(boite(0.14, 0.05, l, 0.01, '#fbf6ec'), 0.02, h * 0.2, 0))
  return a(g, xMur + 0.06, y, z)
}

export function plante(x, z, taille = 1) {
  const g = new THREE.Group()
  g.add(a(cylindre(0.2 * taille, 0.15 * taille, 0.35 * taille, '#d9825b', 20), 0, 0.175 * taille, 0))
  for (let i = 0; i < 7; i++) {
    const f = sphere(0.16 * taille, mat(i % 2 ? '#5fae4e' : '#4e9a44', { roughness: 0.8 }), 14)
    f.scale.set(1, 1.5, 0.6)
    const ang = (i / 7) * Math.PI * 2
    a(f, Math.cos(ang) * 0.15 * taille, (0.55 + (i % 3) * 0.12) * taille, Math.sin(ang) * 0.15 * taille)
    f.rotation.set(Math.sin(ang) * 0.6, 0, -Math.cos(ang) * 0.6)
    g.add(f)
  }
  return a(g, x, 0, z)
}

/** The rooster of the case, in its cage, as evidence. */
export function coq() {
  const g = new THREE.Group()
  const corps = sphere(0.2, '#c0502c', 24)
  corps.scale.set(0.85, 0.85, 1.15)
  a(corps, 0, 0.3, 0)
  const poitrail = sphere(0.14, '#e39b3c', 20)
  a(poitrail, 0, 0.32, 0.12)
  const cou = capsule(0.07, 0.12, '#e39b3c')
  a(cou, 0, 0.47, 0.13)
  cou.rotation.x = 0.3
  const tete = sphere(0.085, '#e8a33c', 20)
  a(tete, 0, 0.6, 0.18)
  const bec = maille(new THREE.ConeGeometry(0.03, 0.08, 12), '#f2c14e')
  bec.rotation.x = Math.PI / 2
  a(bec, 0, 0.59, 0.28)
  g.add(corps, poitrail, cou, tete, bec)
  for (let i = 0; i < 3; i++) g.add(a(sphere(0.035, '#e3342f', 12), 0, 0.68 + (i === 1 ? 0.02 : 0), 0.13 + i * 0.045))
  g.add(a(sphere(0.03, '#e3342f', 12), 0, 0.52, 0.25))
  for (const cote of [-1, 1]) {
    const o = sphere(0.016, mat('#14141a', { roughness: 0.2 }), 10)
    a(o, cote * 0.06, 0.62, 0.24)
    g.add(o)
  }
  // The tail feathers.
  const vert = mat('#1f4a3a', { roughness: 0.35 })
  for (let i = 0; i < 4; i++) {
    const plume = capsule(0.04, 0.32 - i * 0.03, vert)
    a(plume, (i - 1.5) * 0.04, 0.48 + i * 0.02, -0.22)
    plume.rotation.x = -0.75 + i * 0.12
    g.add(plume)
  }
  for (const cote of [-1, 1]) {
    const patte = cylindre(0.015, 0.015, 0.16, '#f2c14e', 8)
    a(patte, cote * 0.06, 0.08, 0)
    g.add(patte)
  }
  return g
}

export function cage() {
  const g = new THREE.Group()
  g.add(a(cylindre(0.42, 0.42, 0.05, '#c9a14a', 32), 0, 0.025, 0))
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2
    g.add(a(cylindre(0.008, 0.008, 0.9, '#c9a14a', 6), Math.cos(ang) * 0.4, 0.47, Math.sin(ang) * 0.4))
  }
  const dome = maille(new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c9a14a', { wireframe: true }))
  a(dome, 0, 0.92, 0)
  g.add(dome)
  g.add(a(maille(new THREE.TorusGeometry(0.08, 0.012, 8, 20), '#c9a14a'), 0, 1.38, 0))
  const c = coq()
  c.rotation.y = 0.5
  g.add(c)
  return g
}

export function fond(scene, haut = '#0b2547', bas = '#001636') {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 512
  const x = c.getContext('2d')
  const d = x.createLinearGradient(0, 0, 0, 512)
  d.addColorStop(0, haut)
  d.addColorStop(1, bas)
  x.fillStyle = d
  x.fillRect(0, 0, 4, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  scene.background = t
}

export { texture }
