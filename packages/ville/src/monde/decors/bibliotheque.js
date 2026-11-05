// The public library: shelves of books, the story corner where the reader sits on a low armchair
// before the children on the rug, the librarian's desk, the reading tables with their green lamps.
import * as THREE from 'three'
import { a, boite, cylindre, mat, maille, seg, sphere } from '../kit.js'
import { fenetreMurGauche, fond, parquet, piece, plante } from '../interieur.js'
import { BOIS, BOIS_SOMBRE, METAL, ordinateur } from '../mobilier.js'
import { lumiereInterieure, place, vue } from './commun.js'

const L = 8
const P = 9.5
const ENFANT = 0.75
const COUVERTURES = ['#a8323a', '#114DA8', '#2f6b55', '#FFBD59', '#e07a5f', '#7a4e8c', '#f4efe6', '#26334f', '#86c3ec', '#c96f8a', '#86c06a', '#d9a441']

/** A repeatable little random, so the shelves look the same on every phone. */
function hasard(graine) {
  let s = graine
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Rows of book spines painted on one canvas: the books of a whole bookcase in one draw. */
function dos(l, h, rangs, graine) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = Math.round((512 * h) / l)
  const x = c.getContext('2d')
  const r = hasard(graine)
  x.fillStyle = '#4a2e1f'
  x.fillRect(0, 0, c.width, c.height)
  const hr = c.height / rangs
  for (let i = 0; i < rangs; i++) {
    const bas = (i + 1) * hr - 6
    let px = 8
    while (px < c.width - 14) {
      if (r() < 0.06) {
        px += 18 + r() * 30
        continue
      }
      const lb = 12 + r() * 16
      const hb = hr * (0.62 + r() * 0.3)
      x.fillStyle = COUVERTURES[Math.floor(r() * COUVERTURES.length)]
      x.fillRect(px, bas - hb, lb, hb)
      x.fillStyle = 'rgba(255,255,255,0.35)'
      x.fillRect(px + 2, bas - hb * 0.78, lb - 4, 3)
      x.fillRect(px + 2, bas - hb * 0.3, lb - 4, 3)
      x.fillStyle = 'rgba(0,0,0,0.18)'
      x.fillRect(px + lb - 2, bas - hb, 2, hb)
      px += lb + 1
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** A bookcase of l by h, full of books, its shelves real boards in front of the painted spines. */
function bibliothequeMurale(l, h, rangs, graine) {
  const g = new THREE.Group()
  const livres = new THREE.Mesh(new THREE.PlaneGeometry(l - 0.08, h - 0.1), new THREE.MeshStandardMaterial({ map: dos(l, h, rangs, graine), roughness: 0.8 }))
  a(livres, 0, h / 2, 0.06)
  livres.receiveShadow = true
  g.add(livres)
  g.add(a(boite(l, h, 0.06, 0.02, BOIS_SOMBRE), 0, h / 2, 0.02))
  for (const cote of [-1, 1]) g.add(a(boite(0.07, h, 0.36, 0.02, BOIS), cote * (l / 2 - 0.035), h / 2, 0.18))
  g.add(a(boite(l, 0.07, 0.38, 0.02, BOIS), 0, h - 0.035, 0.19))
  for (let i = 0; i < rangs; i++) g.add(a(boite(l - 0.1, 0.04, 0.34, 0.01, BOIS), 0, 0.05 + (i * (h - 0.1)) / rangs, 0.19))
  return g
}

/** The reader's armchair: low, deep, upholstered, its seat at a seated figure's height. */
function fauteuil(couleur = '#c96f8a') {
  const g = new THREE.Group()
  g.add(a(boite(0.78, 0.2, 0.62, 0.08, couleur), 0, 0.1, 0))
  g.add(a(boite(0.62, 0.06, 0.5, 0.03, couleur), 0, 0.22, 0.04))
  g.add(a(boite(0.78, 0.62, 0.16, 0.08, couleur), 0, 0.42, -0.25))
  for (const cote of [-1, 1]) g.add(a(boite(0.14, 0.38, 0.6, 0.06, couleur), cote * 0.36, 0.3, 0))
  return g
}

/** A chair sized for a seated figure: seat top at 0.22. */
function chaiseBasse(couleur = BOIS) {
  const g = new THREE.Group()
  g.add(a(boite(0.44, 0.05, 0.4, 0.02, couleur), 0, 0.2, 0))
  g.add(a(boite(0.44, 0.34, 0.05, 0.02, couleur), 0, 0.42, -0.18))
  for (const x of [-0.18, 0.18]) for (const z of [-0.16, 0.16]) g.add(a(cylindre(0.02, 0.02, 0.2, BOIS_SOMBRE, 6), x, 0.1, z))
  return g
}

/** A reading table at a seated figure's height, with its green lamp. */
function tableLecture(l = 1.5, p = 0.9) {
  const g = new THREE.Group()
  g.add(a(boite(l, 0.06, p, 0.02, BOIS), 0, 0.5, 0))
  for (const x of [-l / 2 + 0.1, l / 2 - 0.1]) g.add(a(boite(0.08, 0.48, p - 0.2, 0.02, BOIS_SOMBRE), x, 0.24, 0))
  g.add(a(cylindre(0.07, 0.08, 0.03, '#c9a14a', 12), 0, 0.545, 0))
  g.add(a(cylindre(0.012, 0.012, 0.24, '#c9a14a', 6), 0, 0.66, 0))
  const abat = maille(new THREE.CylinderGeometry(0.06, 0.06, 0.32, seg(12), 1, false, 0, Math.PI), mat('#2f6b55', { roughness: 0.35, emissive: '#1b4a38', emissiveIntensity: 0.3 }))
  abat.rotation.set(0, 0, Math.PI / 2)
  a(abat, 0, 0.8, 0)
  g.add(abat)
  return g
}

/** An open book lying on a table. */
function livreOuvert(couleur = '#a8323a') {
  const g = new THREE.Group()
  g.add(a(boite(0.32, 0.015, 0.22, 0.005, couleur), 0, 0.008, 0))
  for (const cote of [-1, 1]) {
    const page = boite(0.15, 0.02, 0.2, 0.005, '#fbf8f2')
    page.rotation.z = cote * -0.08
    g.add(a(page, cote * 0.078, 0.025, 0))
  }
  return g
}

/**
 * Places: `lecteur` (on the armchair of the story corner, facing the children), `enfant1` to
 * `enfant8` (sitting on the rug, facing the reader), `bibliothecaire` (seated at her desk),
 * `adulte1` to `adulte4` (reading at the two tables).
 */
export function bibliotheque(scene) {
  fond(scene, '#1d2b45', '#0b1220')
  scene.add(piece({ l: L, p: P, h: 3.8, mur: '#f3e3c3', soubassement: 0, sol: new THREE.MeshStandardMaterial({ map: parquet('#c49a6c', [3, 3]), roughness: 0.6 }) }))

  // The back wall: bookcases on both sides, the story corner's round window in the middle.
  const fondZ = -P / 2
  for (const [x, l, g] of [[-2.85, 2.2, 3], [2.4, 3.0, 5]]) {
    const b = bibliothequeMurale(l, 2.5, 5, g)
    a(b, x, 0, fondZ)
    scene.add(b)
  }
  const oculus = cylindre(0.7, 0.7, 0.08, mat('#cfe6ff', { emissive: '#bfdcff', emissiveIntensity: 0.55, roughness: 0.2 }), 32)
  oculus.rotation.x = Math.PI / 2
  a(oculus, -0.6, 2.35, fondZ + 0.02)
  scene.add(oculus)
  scene.add(a(maille(new THREE.TorusGeometry(0.72, 0.06, seg(6, 4), seg(28)), '#fbf6ec'), -0.6, 2.35, fondZ + 0.06))
  scene.add(a(boite(1.44, 0.05, 0.1, 0.01, '#fbf6ec'), -0.6, 2.35, fondZ + 0.08))
  scene.add(a(boite(0.05, 1.44, 0.1, 0.01, '#fbf6ec'), -0.6, 2.35, fondZ + 0.08))
  // A low children's bookcase under the window, picture books face out.
  scene.add(a(boite(1.4, 0.55, 0.32, 0.03, '#FFBD59'), -0.6, 0.275, fondZ + 0.16))
  for (let i = 0; i < 4; i++) {
    const album = boite(0.26, 0.3, 0.02, 0.01, COUVERTURES[(i * 5 + 1) % COUVERTURES.length])
    album.rotation.x = -0.18
    scene.add(a(album, -1.08 + i * 0.32, 0.72, fondZ + 0.22))
  }

  // The left wall: a bookcase at the back, a window, a plant.
  const gauche = bibliothequeMurale(2.6, 2.5, 5, 7)
  gauche.rotation.y = Math.PI / 2
  a(gauche, -L / 2, 0, -2.6)
  scene.add(gauche)
  scene.add(fenetreMurGauche(0.9, 1.9, 1.4, 1.8, -L / 2))
  scene.add(plante(-L / 2 + 0.5, 2.6, 1.3))

  // The story corner: a round rug, the reader's armchair, the easel with the picture book.
  const xR = -1.0
  const zR = -2.6
  const tapis = [[1.75, '#f2c14e'], [1.45, '#e07a5f'], [0.95, '#86c3ec']]
  tapis.forEach(([r, c], i) => scene.add(a(cylindre(r, r, 0.02, mat(c, { roughness: 0.95 }), 40), xR, 0.01 + i * 0.004, zR + 1.55)))
  const f = fauteuil()
  a(f, xR, 0, zR)
  scene.add(f)
  place(scene, 'lecteur', xR, 0.18, zR + 0.06, 0, { assis: true })
  const chevalet = new THREE.Group()
  for (const cote of [-1, 1]) {
    const pied = boite(0.04, 1.2, 0.04, 0.01, BOIS)
    pied.rotation.z = cote * 0.12
    chevalet.add(a(pied, cote * 0.24, 0.58, 0))
  }
  chevalet.add(a(boite(0.62, 0.04, 0.1, 0.01, BOIS), 0, 0.62, 0.04))
  const page = (cote, c) => {
    const p = boite(0.3, 0.42, 0.015, 0.005, c)
    p.rotation.y = cote * 0.22
    return a(p, cote * 0.145, 0.86, 0.05)
  }
  chevalet.add(page(-1, '#86c06a'), page(1, '#fbf8f2'))
  chevalet.add(a(sphere(0.08, '#FFBD59', 12), 0.15, 0.92, 0.07))
  chevalet.rotation.y = 0.45
  a(chevalet, xR - 1.0, 0, zR + 0.35)
  scene.add(chevalet)

  // The children on the rug in three rows, facing the reader.
  const rangs = [
    [1.0, [-0.56, 0, 0.56]],
    [1.55, [-0.3, 0.3]],
    [2.1, [-0.6, 0, 0.6]],
  ]
  let k = 0
  for (const [d, xs] of rangs) {
    for (const dx of xs) {
      k++
      const x = xR + dx
      const z = zR + d
      place(scene, `enfant${k}`, x, 0, z, Math.PI + Math.atan2(dx, d), { assis: true, echelle: ENFANT })
    }
  }

  // The garland of flags over the corner, on its string.
  const guirlande = (t) => [xR - 1.7 + t * 3.4, 3.2 - Math.sin(t * Math.PI) * 0.3]
  for (let i = 0; i < 9; i++) {
    const [x, y] = guirlande(i / 8)
    const drapeau = maille(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 3), COUVERTURES[(i * 3) % 8], { ombre: false })
    drapeau.rotation.x = Math.PI / 2
    scene.add(a(drapeau, x, y - 0.06, fondZ + 0.15))
    if (i < 8) {
      const [x2, y2] = guirlande((i + 1) / 8)
      const fil = boite(Math.hypot(x2 - x, y2 - y) + 0.02, 0.012, 0.012, 0.004, '#5e3a26')
      fil.rotation.z = Math.atan2(y2 - y, x2 - x)
      scene.add(a(fil, (x + x2) / 2, (y + y2) / 2, fondZ + 0.15))
    }
  }

  // The librarian's desk on the right, a screen, the stamp, the books to put back.
  const xD = 2.3
  const zD = -2.6
  scene.add(a(boite(1.9, 0.52, 0.6, 0.04, '#c9a27a'), xD, 0.26, zD))
  scene.add(a(boite(2.0, 0.05, 0.7, 0.02, BOIS_SOMBRE), xD, 0.545, zD))
  const o = ordinateur()
  o.rotation.y = Math.PI
  scene.add(a(o, xD + 0.45, 0.57, zD - 0.02))
  for (let i = 0; i < 4; i++) scene.add(a(boite(0.26, 0.06, 0.2, 0.01, COUVERTURES[(i * 3 + 2) % COUVERTURES.length]), xD - 0.6, 0.6 + i * 0.065, zD + 0.05))
  scene.add(a(cylindre(0.035, 0.05, 0.1, METAL, 10), xD - 0.15, 0.62, zD + 0.12))
  const chaiseD = chaiseBasse('#2f6b55')
  a(chaiseD, xD, 0, zD - 0.65)
  scene.add(chaiseD)
  place(scene, 'bibliothecaire', xD, 0.17, zD - 0.63, 0, { assis: true })
  // The trolley of returned books beside the desk.
  const chariot = new THREE.Group()
  chariot.add(a(boite(0.8, 0.04, 0.36, 0.01, METAL), 0, 0.2, 0), a(boite(0.8, 0.04, 0.36, 0.01, METAL), 0, 0.55, 0))
  for (const x of [-0.37, 0.37]) chariot.add(a(boite(0.03, 0.62, 0.3, 0.01, METAL), x, 0.33, 0))
  for (let i = 0; i < 6; i++) chariot.add(a(boite(0.06, 0.24, 0.18, 0.01, COUVERTURES[(i * 7) % COUVERTURES.length]), -0.28 + i * 0.1, 0.69, 0))
  chariot.rotation.y = 0.35
  a(chariot, xD - 1.45, 0, zD + 0.25)
  scene.add(chariot)

  // The reading tables at the front, two readers at each.
  const lecteurs = [
    ['adulte1', 'adulte2', 1.6, -0.45],
    ['adulte3', 'adulte4', 1.6, 1.15],
  ]
  for (const [n1, n2, x, z] of lecteurs) {
    const t = tableLecture()
    t.rotation.y = Math.PI / 2
    a(t, x, 0, z)
    scene.add(t)
    for (const [nom, cote, couleur] of [[n1, -1, '#114DA8'], [n2, 1, '#a8323a']]) {
      const c = chaiseBasse()
      c.rotation.y = cote * -Math.PI / 2
      a(c, x + cote * 0.68, 0, z + cote * 0.18)
      scene.add(c)
      place(scene, nom, x + cote * 0.66, 0.17, z + cote * 0.18, cote * -Math.PI / 2, { assis: true })
      const livre = livreOuvert(couleur)
      livre.rotation.y = Math.PI / 2
      scene.add(a(livre, x + cote * 0.25, 0.53, z + cote * 0.18))
    }
  }

  lumiereInterieure(scene, { cle: [6, 12, 9], etendue: 9, intensite: 2.4, ciel: '#fff1dd', sol: '#3a2a22' })
  return {
    vue: 'large',
    vues: {
      large: vue([0.9, 8.2, 11.2], [-0.1, 0.8, -1.0], 52),
      lecteur: vue([-0.45, 1.8, 2.6], [-1.0, 0.95, -2.55], 40),
      enfants: vue([-0.2, 4.1, -4.6], [-1.15, 0.35, -0.85], 52),
    },
  }
}
