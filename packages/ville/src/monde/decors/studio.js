// The TV set: a round stage lit from a truss, the big screen behind, the curved desk where the
// presenter and the columnist sit with the guest at its end, two studio cameras on their
// pedestals, the audience on tiered benches facing the set.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille, seg } from '../kit.js'
import { fond, piece } from '../interieur.js'
import { METAL } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'

const L = 10
const P = 11
const SCENE = 0.15
const NUIT = '#141b2e'
const LED = mat('#FF5E01', { emissive: '#FF5E01', emissiveIntensity: 0.9 })

/** The big screen behind the set: the show's colours, rings and bars, no words. */
function ecranGeant(l, h) {
  const g = new THREE.Group()
  g.add(a(boite(l + 0.2, h + 0.2, 0.12, 0.03, '#0b0f1a'), 0, 0, 0))
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * h) / l)
  const x = c.getContext('2d')
  const d = x.createLinearGradient(0, 0, c.width, c.height)
  d.addColorStop(0, '#16335e')
  d.addColorStop(1, '#3a1f5c')
  x.fillStyle = d
  x.fillRect(0, 0, c.width, c.height)
  const cx = c.width * 0.5
  const cy = c.height * 0.52
  ;[['#FF5E01', 0.34], ['#FFBD59', 0.26], ['#001636', 0.18]].forEach(([couleur, r]) => {
    x.beginPath()
    x.arc(cx, cy, c.height * r, 0, Math.PI * 2)
    x.fillStyle = couleur
    x.fill()
  })
  x.fillStyle = 'rgba(255,255,255,0.12)'
  for (let i = 0; i < 9; i++) x.fillRect(40 + i * 34, c.height - 40 - ((i * 37) % 5) * 22 - 30, 22, ((i * 37) % 5) * 22 + 30)
  for (let i = 0; i < 9; i++) x.fillRect(c.width - 340 + i * 34, c.height - 40 - ((i * 53) % 5) * 22 - 30, 22, ((i * 53) % 5) * 22 + 30)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.7, roughness: 0.4 }))
  a(ecran, 0, 0, 0.065)
  g.add(ecran)
  return g
}

/** A piece of ring in the ground plane: from radius r1 to r2, angles a1 to a2 (0 is +z). */
function anneau(r1, r2, a1, a2, epaisseur, materiau) {
  const forme = new THREE.Shape()
  const n = seg(24)
  for (let i = 0; i <= n; i++) {
    const t = a1 + ((a2 - a1) * i) / n
    const p = [Math.sin(t) * r2, Math.cos(t) * r2]
    if (i === 0) forme.moveTo(...p)
    else forme.lineTo(...p)
  }
  for (let i = n; i >= 0; i--) {
    const t = a1 + ((a2 - a1) * i) / n
    forme.lineTo(Math.sin(t) * r1, Math.cos(t) * r1)
  }
  const geo = new THREE.ExtrudeGeometry(forme, { depth: epaisseur, bevelEnabled: false, curveSegments: 4 })
  // The shape is drawn in x and y with y standing for z: lay it down.
  geo.rotateX(Math.PI / 2)
  geo.translate(0, epaisseur, 0)
  return maille(geo, materiau)
}

/** A curved panel standing on the floor, from angle a1 to a2 at radius r. */
function panneauCourbe(r, a1, a2, h, materiau) {
  const m = maille(new THREE.CylinderGeometry(r, r, h, seg(24), 1, true, a1, a2 - a1), materiau)
  return a(m, 0, h / 2, 0)
}

/** A swivel chair sized for a seated figure. */
function siege(couleur) {
  const g = new THREE.Group()
  g.add(a(boite(0.46, 0.07, 0.44, 0.03, couleur), 0, 0.19, 0))
  g.add(a(boite(0.46, 0.46, 0.07, 0.03, couleur), 0, 0.45, -0.2))
  g.add(a(cylindre(0.03, 0.03, 0.16, METAL, 8), 0, 0.08, 0))
  g.add(a(cylindre(0.2, 0.2, 0.03, METAL, 12), 0, 0.015, 0))
  return g
}

/** A studio camera on its pedestal, the lens towards +z. */
function cameraStudio() {
  const g = new THREE.Group()
  g.add(a(cylindre(0.38, 0.42, 0.12, METAL, 16), 0, 0.06, 0))
  g.add(a(cylindre(0.07, 0.07, 1.0, '#3b3f4a', 10), 0, 0.6, 0))
  g.add(a(boite(0.34, 0.32, 0.6, 0.05, '#2b2f3a'), 0, 1.25, 0))
  const objectif = cylindre(0.11, 0.13, 0.32, '#1b1c22', 14)
  objectif.rotation.x = Math.PI / 2
  g.add(a(objectif, 0, 1.25, 0.44))
  g.add(a(boite(0.36, 0.3, 0.06, 0.03, '#1b1c22'), 0, 1.25, 0.62))
  g.add(a(boite(0.2, 0.14, 0.18, 0.03, '#2b2f3a'), 0.12, 1.47, -0.18))
  g.add(a(sphere(0.035, mat('#e8463a', { emissive: '#ff3b2e', emissiveIntensity: 1 })), 0, 1.44, 0.2))
  return g
}

function sphere(r, materiau) {
  return maille(new THREE.SphereGeometry(r, seg(10), seg(8, 4)), materiau)
}

/** A spotlight hanging from the truss, aimed down towards +z. */
function projecteur() {
  const g = new THREE.Group()
  g.add(a(boite(0.04, 0.3, 0.04, 0.01, METAL), 0, -0.15, 0))
  const corps = cylindre(0.13, 0.17, 0.36, '#1b1c22', 14)
  corps.rotation.x = 0.9
  g.add(a(corps, 0, -0.36, 0.05))
  const verre = cylindre(0.15, 0.15, 0.02, mat('#fff6d6', { emissive: '#ffe9a8', emissiveIntensity: 1 }), 14)
  verre.rotation.x = 0.9
  g.add(a(verre, 0, -0.47, 0.19))
  return g
}

/**
 * Places: `presentatrice` and `chroniqueur` (behind the curved desk, facing the room), `invite`
 * (at the desk's end, turned towards them), `public1` to `public8` (the tiered benches, facing
 * the set).
 */
export function studioTv(scene) {
  fond(scene, '#141b2e', '#05070d')
  scene.add(piece({ l: L, p: P, h: 4.6, mur: '#1f2840', soubassement: 0, sol: new THREE.MeshStandardMaterial({ color: '#2a3145', roughness: 0.35, metalness: 0.1 }) }))

  // The screen across the back wall.
  const ecran = ecranGeant(6.4, 2.6)
  a(ecran, -0.2, 2.15, -P / 2 + 0.1)
  scene.add(ecran)

  // The round stage, its edge lit.
  const centre = [-0.2, -4.3]
  scene.add(a(cylindre(3.1, 3.1, SCENE, mat('#1f2a44', { roughness: 0.4 }), 48), centre[0], SCENE / 2, centre[1]))
  const bord = maille(new THREE.TorusGeometry(3.1, 0.03, seg(6, 4), seg(48)), LED, { ombre: false })
  bord.rotation.x = Math.PI / 2
  a(bord, centre[0], SCENE, centre[1])
  scene.add(bord)

  // The desk: a gentle arc, its front towards the room, an orange line along it.
  const O = new THREE.Group()
  a(O, -0.2, SCENE, -7.0)
  scene.add(O)
  const a1 = -0.32
  const a2 = 0.42
  O.add(anneau(3.45, 4.1, a1, a2, 0.06, mat('#f4f1ea', { roughness: 0.4 })))
  O.children[0].position.y = 0.48
  O.add(panneauCourbe(4.0, a1 + 0.015, a2 - 0.015, 0.48, mat('#001636', { roughness: 0.5 })))
  const ligne = panneauCourbe(4.02, a1 + 0.015, a2 - 0.015, 0.04, LED)
  ligne.position.y = 0.3
  O.add(ligne)
  const sieges = [
    ['presentatrice', -0.17, 2.95, '#FF5E01'],
    ['chroniqueur', 0.08, 2.95, '#FFBD59'],
  ]
  for (const [nom, angle, r, couleur] of sieges) {
    const x = Math.sin(angle) * r
    const z = Math.cos(angle) * r
    const s = siege(couleur)
    s.rotation.y = angle
    a(s, x, 0, z)
    O.add(s)
    place(O, nom, x + Math.sin(angle) * 0.04, 0.17, z + Math.cos(angle) * 0.04, angle, { assis: true })
  }
  // The guest at the desk's end, turned towards the presenter.
  const angleInvite = 0.355
  const xI = Math.sin(angleInvite) * 3.0
  const zI = Math.cos(angleInvite) * 3.0
  const capInvite = -1.05
  const fauteuil = siege('#86c3ec')
  fauteuil.rotation.y = capInvite
  a(fauteuil, xI, 0, zI)
  O.add(fauteuil)
  place(O, 'invite', xI + Math.sin(capInvite) * 0.04, 0.17, zI + Math.cos(capInvite) * 0.04, capInvite, { assis: true })
  // Mugs and cards on the desk.
  for (const [ang, c] of [[-0.24, '#FF5E01'], [0.0, '#f4f1ea'], [0.3, '#114DA8']]) O.add(a(cylindre(0.045, 0.04, 0.1, c, 10), Math.sin(ang) * 3.6, 0.59, Math.cos(ang) * 3.6))
  for (const ang of [-0.14, 0.12]) {
    const fiche = boite(0.22, 0.01, 0.15, 0.003, '#fbfbf8')
    fiche.rotation.y = ang
    O.add(a(fiche, Math.sin(ang) * 3.6, 0.545, Math.cos(ang) * 3.6))
  }

  // The truss over the stage with its spotlights, two light stands at the sides.
  scene.add(a(boite(7.2, 0.14, 0.14, 0.02, METAL), -0.2, 4.1, -2.75))
  scene.add(a(boite(7.2, 0.14, 0.14, 0.02, METAL), -0.2, 4.1, -2.45))
  for (const x of [-3.5, 3.1]) scene.add(a(boite(0.06, 1.6, 0.06, 0.01, METAL), x, 4.9, -2.6))
  for (let i = 0; i < 5; i++) {
    const p = projecteur()
    a(p, -2.8 + i * 1.3, 4.05, -2.6)
    p.rotation.y = Math.PI
    scene.add(p)
  }
  for (const x of [-4.0, 3.6]) {
    const pied = new THREE.Group()
    pied.add(a(cylindre(0.03, 0.03, 2.2, METAL, 8), 0, 1.1, 0))
    pied.add(a(cylindre(0.3, 0.3, 0.04, METAL, 3), 0, 0.02, 0))
    pied.add(a(boite(0.7, 0.55, 0.16, 0.05, mat('#fbf8f2', { emissive: '#fff3d6', emissiveIntensity: 0.8 })), 0, 2.25, 0))
    pied.rotation.y = x < 0 ? 0.6 : -0.6
    a(pied, x, 0, -2.3)
    scene.add(pied)
  }

  // The studio cameras on the floor, one on the guest, one on the presenter.
  for (const [x, z, r] of [[-2.5, -1.3, Math.PI - 0.6], [2.4, -1.1, Math.PI + 0.4]]) {
    const c = cameraStudio()
    c.rotation.y = r
    a(c, x, 0, z)
    scene.add(c)
  }

  // The audience: three tiers rising towards the front, facing the set.
  const rangs = [
    [0.6, 0, [-0.75, 0, 0.75]],
    [1.45, 0.32, [-0.4, 0.4]],
    [2.3, 0.64, [-0.8, 0, 0.8]],
  ]
  let k = 0
  for (const [z, y, xs] of rangs) {
    if (y > 0) scene.add(a(boite(3.0, y, 0.85, 0.02, NUIT), 0.2, y / 2, z))
    const banc = new THREE.Group()
    banc.add(a(boite(2.5, 0.06, 0.42, 0.02, '#7a4e8c'), 0, 0.19, 0))
    banc.add(a(boite(2.5, 0.3, 0.06, 0.02, '#7a4e8c'), 0, 0.4, 0.21))
    for (const x of [-1.15, 1.15]) banc.add(a(boite(0.06, 0.18, 0.38, 0.01, METAL), x, 0.08, 0))
    a(banc, 0.2, y, z)
    scene.add(banc)
    for (const x of xs) {
      k++
      place(scene, `public${k}`, 0.2 + x, y + 0.17, z - 0.02, Math.PI, { assis: true })
    }
  }

  lumiereInterieure(scene, { cle: [5, 12, 9], etendue: 9, intensite: 2.3, ciel: '#e9eeff', sol: '#1b1f2e' })
  // The set's lights reach the audience's faces.
  const salle = new THREE.DirectionalLight('#fff1dd', 0.8)
  salle.position.set(0, 1.6, -6)
  scene.add(salle)
  return {
    vue: 'large',
    vues: {
      large: vue([2.2, 7.6, 9.2], [-0.1, 0.9, -1.7], 46),
      invite: vue([-0.3, 1.55, -0.4], [0.85, 1.1, -4.0], 36),
      presentatrice: vue([0.3, 1.6, -0.3], [-0.7, 1.1, -4.0], 38),
      public: vue([0.2, 2.3, -3.9], [0.2, 0.95, 1.35], 50),
    },
  }
}
