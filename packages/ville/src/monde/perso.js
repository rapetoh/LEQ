// A LEQ character: a toy figure with a big head, built from smooth shapes so it can walk, talk and
// react in real time on a phone. Faces +z, feet at y = 0.
import * as THREE from 'three'
import { a, boite, capsule, groupe, mat, maille, seg, sphere } from './kit.js'

const R = 0.3 // head radius
const TETE_Y = 0.9

export const PEAUX = ['#f6d3b8', '#e9b48f', '#c98b62', '#a0643f', '#7a4528', '#5a321d']
export const CHEVEUX = { noir: '#231c1a', brun: '#4a2f22', chatain: '#7a5034', roux: '#b5562b', blond: '#d9ab62', gris: '#a7a2a0' }

function surFace(x, y, decalage = 0) {
  const z = Math.sqrt(Math.max(0, R * R - x * x - y * y))
  const n = new THREE.Vector3(x, y, z).normalize()
  return { p: n.clone().multiplyScalar(R + decalage), n }
}

function poser(o, x, y, decalage = 0) {
  const { p, n } = surFace(x, y, decalage)
  o.position.copy(p)
  o.lookAt(p.clone().add(n))
  return o
}

function torse(profil, couleur, echelleZ = 0.86) {
  const pts = profil.map(([r, y]) => new THREE.Vector2(r, y))
  const geo = new THREE.LatheGeometry(pts, seg(48))
  const m = maille(geo, couleur)
  m.scale.z = echelleZ
  return m
}

function oeil(peau) {
  const blanc = maille(new THREE.SphereGeometry(1, seg(24), seg(18, 4)), mat('#1c1a2e', { roughness: 0.18 }))
  blanc.scale.set(0.04, 0.058, 0.018)
  const reflet = sphere(0.013, mat('#ffffff', { roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.6 }), 12)
  a(reflet, 0.012, 0.018, 0.016)
  reflet.castShadow = false
  const g = groupe(blanc, reflet)
  // The eyelid: a skin-coloured cap over the eye, its dome outwards (turned inwards, as it was
  // until 2026-11-24, it was never drawn: no blink, no bored eyes). Centred, it closes the eye;
  // raised, it leaves the lower part open.
  const paupiere = maille(new THREE.SphereGeometry(1, seg(24), seg(12, 4), 0, Math.PI * 2, 0, Math.PI / 2), mat(peau))
  paupiere.scale.set(0.046, 0.066, 0.024)
  paupiere.rotation.x = Math.PI / 2
  paupiere.visible = false
  g.add(paupiere)
  const arc = maille(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.036, -0.01, 0.01), new THREE.Vector3(0, 0.04, 0.016), new THREE.Vector3(0.036, -0.01, 0.01),
  ), seg(16), 0.011, seg(8, 4)), mat('#1c1a2e', { roughness: 0.3 }))
  arc.visible = false
  arc.castShadow = false
  g.add(arc)
  g.userData = { paupiere, arc, rond: [blanc, reflet] }
  return g
}

function bouche(couleurLevres, trait = 1) {
  const g = new THREE.Group()
  const l = 0.045 * (1 + (trait - 1) * 0.4)
  const courbe = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-l, 0.012, 0),
    new THREE.Vector3(0, -0.022, 0.004),
    new THREE.Vector3(l, 0.012, 0),
  )
  const sourire = maille(new THREE.TubeGeometry(courbe, seg(20), 0.0085 * trait, seg(8, 4)), mat(couleurLevres, { roughness: 0.5 }))
  sourire.castShadow = false
  const ouverte = maille(new THREE.SphereGeometry(1, seg(24), seg(16, 4)), mat('#5b1a26', { roughness: 0.5 }))
  ouverte.scale.set(0.046, 0.036, 0.016)
  ouverte.castShadow = false
  const langue = maille(new THREE.SphereGeometry(1, seg(16), seg(12, 4)), mat('#d9606b', { roughness: 0.5 }))
  langue.scale.set(0.028, 0.014, 0.01)
  a(langue, 0, -0.016, 0.008)
  const o = groupe(ouverte, langue)
  o.visible = false
  const rire = new THREE.Group()
  const demi = maille(new THREE.CircleGeometry(0.062, seg(32), Math.PI, Math.PI), mat('#5b1a26', { roughness: 0.5 }))
  demi.castShadow = false
  const dents = maille(new THREE.PlaneGeometry(0.1, 0.016), mat('#ffffff', { roughness: 0.4 }))
  a(dents, 0, -0.009, 0.002)
  const l2 = maille(new THREE.CircleGeometry(0.03, seg(20), Math.PI, Math.PI), mat('#d9606b', { roughness: 0.5 }))
  a(l2, 0, -0.03, 0.002)
  rire.add(demi, dents, l2)
  rire.position.y = 0.01
  rire.visible = false
  g.add(sourire, o, rire)
  g.userData = { sourire, ouverte: o, rire }
  return g
}

function coiffure(style, couleur) {
  const m = mat(couleur, { roughness: style === 'plaque' ? 0.32 : 0.62 })
  const g = new THREE.Group()
  const calotte = (rayon = R * 1.07, inclinaison = -0.42, ouverture = 0.52) => {
    const c = maille(new THREE.SphereGeometry(rayon, seg(48), seg(32, 4), 0, Math.PI * 2, 0, Math.PI * ouverture), m)
    c.rotation.x = inclinaison
    return c
  }
  switch (style) {
    case 'court': {
      g.add(calotte(R * 1.07, -0.46, 0.5))
      const meches = [
        [-0.13, 0.2, 0.17, 0.13, 0.08, 0.11, 0.3],
        [0.0, 0.23, 0.18, 0.15, 0.085, 0.12, 0.15],
        [0.13, 0.21, 0.15, 0.13, 0.08, 0.11, -0.2],
        [0.2, 0.12, 0.12, 0.09, 0.09, 0.1, -0.5],
        [-0.21, 0.11, 0.1, 0.08, 0.09, 0.1, 0.5],
      ]
      for (const [x, y, z, sx, sy, sz, rz] of meches) {
        const t = maille(new THREE.SphereGeometry(1, seg(28), seg(18, 4)), m)
        t.scale.set(sx, sy, sz)
        a(t, x, y, z)
        t.rotation.set(-0.3, 0, rz)
        g.add(t)
      }
      for (const cote of [-1, 1]) {
        const tempe = maille(new THREE.SphereGeometry(1, seg(24), seg(16, 4)), m)
        tempe.scale.set(0.05, 0.12, 0.14)
        a(tempe, cote * 0.287, 0.03, -0.03)
        g.add(tempe)
      }
      break
    }
    case 'plaque': {
      g.add(calotte(R * 1.06, -0.5, 0.5))
      // The swept-back mass and the side part.
      const masse = maille(new THREE.SphereGeometry(1, seg(40), seg(24, 4)), m)
      masse.scale.set(0.3, 0.13, 0.3)
      a(masse, 0.02, 0.21, -0.02)
      masse.rotation.set(-0.25, 0, -0.08)
      const vague = maille(new THREE.SphereGeometry(1, seg(32), seg(16, 4)), m)
      vague.scale.set(0.17, 0.09, 0.16)
      a(vague, 0.09, 0.25, 0.12)
      vague.rotation.set(-0.5, 0, -0.35)
      g.add(masse, vague)
      for (const cote of [-1, 1]) {
        const tempe = maille(new THREE.SphereGeometry(1, seg(24), seg(16, 4)), m)
        tempe.scale.set(0.05, 0.12, 0.13)
        a(tempe, cote * 0.285, 0.02, -0.04)
        g.add(tempe)
      }
      break
    }
    case 'afro': {
      g.add(calotte(R * 1.04, -0.55, 0.5))
      const boules = []
      const n = 70
      for (let i = 0; i < n; i++) {
        // Points spread on a sphere (golden angle), kept off the face.
        const y = 1 - (i / (n - 1)) * 2
        const rr = Math.sqrt(1 - y * y)
        const t = i * 2.39996
        const v = new THREE.Vector3(Math.cos(t) * rr, y, Math.sin(t) * rr)
        if (v.z > 0.35 && v.y < 0.25) continue
        if (v.y < -0.45) continue
        boules.push(v)
      }
      for (const v of boules) {
        const b = sphere(0.1 + 0.02 * Math.sin(v.x * 9 + v.y * 7), m, 20)
        a(b, v.x * R * 1.08, 0.1 + v.y * R * 0.95, -0.06 + v.z * R * 1.02)
        g.add(b)
      }
      break
    }
    case 'chignon': {
      g.add(calotte(R * 1.05, -0.36, 0.52))
      const chignon = sphere(0.12, m)
      a(chignon, 0, 0.29, -0.13)
      g.add(chignon)
      break
    }
    case 'long': {
      g.add(calotte(R * 1.08, -0.38, 0.53))
      const dos = maille(new THREE.CapsuleGeometry(0.25, 0.22, seg(12, 3), seg(32)), m)
      dos.scale.set(1.12, 1, 0.62)
      a(dos, 0, -0.1, -0.13)
      g.add(dos)
      for (const cote of [-1, 1]) {
        const cote1 = maille(new THREE.CapsuleGeometry(0.075, 0.3, seg(10, 3), seg(24)), m)
        cote1.scale.set(1, 1, 1.25)
        a(cote1, cote * 0.265, -0.1, 0.02)
        cote1.rotation.z = cote * 0.08
        g.add(cote1)
      }
      const frange = maille(new THREE.SphereGeometry(1, seg(32), seg(18, 4)), m)
      frange.scale.set(0.24, 0.1, 0.12)
      a(frange, -0.05, 0.19, 0.19)
      frange.rotation.set(-0.35, 0, 0.3)
      g.add(frange)
      break
    }
    case 'tresses': {
      g.add(calotte(R * 1.05, -0.4, 0.52))
      for (const cote of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const b = sphere(0.055 - i * 0.004, m, 16)
          a(b, cote * 0.2, -0.05 - i * 0.075, -0.2 + i * 0.01)
          g.add(b)
        }
      }
      break
    }
    case 'queue': {
      g.add(calotte(R * 1.06, -0.36, 0.52))
      const q = capsule(0.07, 0.22, m)
      a(q, 0, 0.0, -0.33)
      q.rotation.x = 0.5
      g.add(q)
      break
    }
    case 'couronne': {
      // Bald on top, a grey crown of hair around the back and over the ears.
      for (let i = 0; i <= 14; i++) {
        const ang = -Math.PI * 0.62 + (i / 14) * Math.PI * 1.24
        const b = sphere(0.075, m, 18)
        b.scale.set(1, 1.2, 1)
        a(b, Math.sin(ang) * R * 0.97, 0.0 + Math.cos(ang) * -0.03, -Math.cos(ang) * R * 0.97)
        g.add(b)
      }
      break
    }
    case 'chauve':
    default:
      break
  }
  return g
}

/**
 * options: peau, cheveux { style, couleur }, tenue ('pull' | 'chemise' | 'robe' | 'tablier' | 'tailleur'),
 * haut, bas, chaussures, sourcils ('doux' | 'malin' | 'severe'), lunettes, barbe
 * `accent`: how strongly the face shows a feeling, 1 for everyone; a listener read from across a
 * room (« Lis la salle ») gets 1.5: thicker brows and mouth, every movement of the face wider.
 */
export function personnage(o = {}, { accent = 1 } = {}) {
  const trait = 1 + (accent - 1) * 0.8
  const peau = o.peau ?? PEAUX[1]
  const haut = o.haut ?? '#114DA8'
  const bas = o.bas ?? '#2b3550'
  const chaussures = o.chaussures ?? '#3a2a22'
  const tenue = o.tenue ?? 'pull'
  const robe = tenue === 'robe'
  const racine = new THREE.Group()
  const corps = new THREE.Group()
  racine.add(corps)

  // Legs and shoes, pivoting at the hip.
  const jambes = [-1, 1].map((cote) => {
    const j = new THREE.Group()
    a(j, cote * 0.085, 0.24, 0)
    const cuisse = capsule(0.068, 0.1, robe ? '#1d1d24' : bas)
    a(cuisse, 0, -0.1, 0)
    const chaussure = boite(0.13, 0.08, 0.19, 0.035, chaussures)
    a(chaussure, 0, -0.2, 0.025)
    j.add(cuisse, chaussure)
    corps.add(j)
    return j
  })

  // The torso, a turned profile; the lawyer's robe flares down to the shins.
  const profil = robe
    ? [[0, 0.06], [0.235, 0.07], [0.24, 0.12], [0.215, 0.3], [0.19, 0.48], [0.15, 0.57], [0.09, 0.62], [0, 0.63]]
    : [[0, 0.19], [0.185, 0.2], [0.205, 0.25], [0.2, 0.36], [0.18, 0.5], [0.14, 0.58], [0.09, 0.62], [0, 0.63]]
  const couleurTorse = robe ? '#1b1c22' : haut
  corps.add(torse(profil, couleurTorse))
  if (!robe && tenue !== 'tablier') {
    // Trousers show as a band at the hips.
    const bassin = torse([[0, 0.17], [0.19, 0.18], [0.208, 0.24], [0.206, 0.27], [0, 0.27]], bas)
    corps.add(bassin)
  }
  if (tenue === 'tablier') {
    const bassin = torse([[0, 0.17], [0.19, 0.18], [0.208, 0.24], [0.206, 0.27], [0, 0.27]], bas)
    const couleurT = o.tablier ?? '#2f6b55'
    const jupe = torse([[0, 0.12], [0.215, 0.13], [0.212, 0.2], [0.206, 0.33], [0, 0.33]], couleurT)
    jupe.scale.x = 1.02
    const bavette = boite(0.2, 0.18, 0.03, 0.02, couleurT)
    a(bavette, 0, 0.44, 0.158)
    bavette.rotation.x = -0.12
    corps.add(bassin, jupe, bavette)
    for (const cote of [-1, 1]) {
      const bretelle = boite(0.025, 0.14, 0.02, 0.008, couleurT)
      a(bretelle, cote * 0.085, 0.56, 0.12)
      bretelle.rotation.set(-0.7, 0, cote * -0.25)
      corps.add(bretelle)
    }
  }
  if (tenue === 'tailleur') {
    const v = new THREE.Shape()
    v.moveTo(-0.065, 0.06)
    v.lineTo(0.065, 0.06)
    v.lineTo(0, -0.07)
    v.closePath()
    const chemise = maille(new THREE.ExtrudeGeometry(v, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2 }), '#f4f1ea')
    a(chemise, 0, 0.535, 0.148)
    chemise.rotation.x = -0.32
    corps.add(chemise)
    for (const cote of [-1, 1]) {
      const revers = boite(0.07, 0.2, 0.025, 0.012, o.revers ?? '#1b2640')
      a(revers, cote * 0.06, 0.48, 0.16)
      revers.rotation.set(-0.3, 0, cote * 0.32)
      corps.add(revers)
    }
    const cravate = boite(0.04, 0.15, 0.02, 0.01, o.cravate ?? '#FF5E01')
    a(cravate, 0, 0.47, 0.172)
    cravate.rotation.x = -0.3
    corps.add(cravate)
  }
  if (tenue === 'chemise') {
    for (const cote of [-1, 1]) {
      const col = boite(0.09, 0.05, 0.02, 0.01, o.col ?? '#ffffff')
      a(col, cote * 0.05, 0.585, 0.105)
      col.rotation.set(-0.5, 0, cote * -0.5)
      corps.add(col)
    }
  }
  if (robe) {
    // The white rabat at the neck and the épitoge on the left shoulder.
    for (const cote of [-1, 1]) {
      const r = boite(0.045, 0.1, 0.015, 0.008, '#fbfbf8')
      a(r, cote * 0.026, 0.53, 0.15)
      r.rotation.set(-0.3, 0, cote * -0.08)
      corps.add(r)
    }
    const epitoge = boite(0.075, 0.34, 0.06, 0.03, '#15161b')
    a(epitoge, -0.13, 0.5, 0.06)
    epitoge.rotation.set(0.15, 0, -0.18)
    const hermine = boite(0.08, 0.06, 0.065, 0.025, '#f7f5ee')
    a(hermine, -0.165, 0.33, 0.1)
    hermine.rotation.set(0.15, 0, -0.18)
    corps.add(epitoge, hermine)
    // Buttons down the front.
    for (let i = 0; i < 4; i++) {
      const b = sphere(0.011, '#3a3b44', 10)
      a(b, 0, 0.42 - i * 0.08, 0.185 + i * 0.008)
      corps.add(b)
    }
  }

  // Neck.
  const cou = maille(new THREE.CylinderGeometry(0.05, 0.055, 0.08, seg(20)), peau)
  a(cou, 0, 0.63, 0)
  corps.add(cou)

  // Arms, pivoting at the shoulder.
  const manche = robe ? '#1b1c22' : tenue === 'tablier' ? (o.haut ?? haut) : haut
  const bras = [-1, 1].map((cote) => {
    const b = new THREE.Group()
    a(b, cote * 0.19, 0.55, 0)
    b.rotation.z = cote * 0.16
    const m = capsule(0.054, 0.15, manche)
    a(m, 0, -0.11, 0)
    const main = sphere(0.062, peau, 20)
    a(main, 0, -0.24, 0.005)
    b.add(m, main)
    corps.add(b)
    return b
  })

  // The head.
  const tete = new THREE.Group()
  a(tete, 0, TETE_Y, 0)
  const crane = sphere(R, mat(peau, { roughness: 0.62 }), 48)
  crane.scale.set(1.04, 0.97, 0.98)
  tete.add(crane)
  for (const cote of [-1, 1]) {
    const oreille = sphere(0.058, mat(peau, { roughness: 0.62 }), 16)
    oreille.scale.set(0.55, 1, 0.8)
    a(oreille, cote * 0.305, -0.03, 0.0)
    tete.add(oreille)
  }
  const yeux = [-1, 1].map((cote) => {
    const y = oeil(peau)
    poser(y, cote * 0.1, -0.03, -0.004)
    tete.add(y)
    return y
  })
  const couleurSourcil = o.cheveux?.couleur ?? CHEVEUX.brun
  const sourcils = [-1, 1].map((cote) => {
    const s = boite(0.075 * (1 + (trait - 1) * 0.3), 0.019 * trait, 0.02, 0.009 * trait, couleurSourcil)
    poser(s, cote * 0.105, 0.065, 0.004)
    s.userData.base = s.quaternion.clone()
    const forme = o.sourcils ?? 'doux'
    let rz = cote * -0.12
    let dy = 0
    if (forme === 'malin') {
      rz = cote === -1 ? 0.28 : -0.05
      dy = cote === -1 ? 0.018 : -0.008
    }
    if (forme === 'severe') rz = cote * 0.22
    s.rotateZ(rz)
    s.position.y += dy
    s.userData.rz = rz
    s.userData.y = s.position.y
    tete.add(s)
    return s
  })
  const nez = sphere(0.024, mat(peau, { roughness: 0.6 }), 16)
  poser(nez, 0, -0.085, 0.006)
  tete.add(nez)
  for (const cote of [-1, 1]) {
    const joue = maille(new THREE.CircleGeometry(0.042, seg(24)), new THREE.MeshBasicMaterial({ color: '#ff7c7c', transparent: true, opacity: 0.22, depthWrite: false }))
    poser(joue, cote * 0.175, -0.095, 0.003)
    joue.castShadow = false
    tete.add(joue)
  }
  const b = bouche(o.levres ?? '#7a3b33', trait)
  poser(b, 0, -0.145, 0.004)
  tete.add(b)
  if (o.barbe) {
    const barbe = maille(new THREE.SphereGeometry(R * 1.01, seg(40), seg(24, 4), Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.55, Math.PI * 0.32), mat(o.cheveux?.couleur ?? CHEVEUX.noir, { roughness: 0.7 }))
    barbe.rotation.y = 0
    tete.add(barbe)
  }
  if (o.lunettes) {
    const mLun = mat(o.lunettes, { roughness: 0.3 })
    for (const cote of [-1, 1]) {
      const cercle = maille(new THREE.TorusGeometry(0.058, 0.009, seg(10, 4), seg(32)), mLun)
      poser(cercle, cote * 0.1, -0.03, 0.02)
      tete.add(cercle)
    }
    const pont = boite(0.06, 0.012, 0.012, 0.005, mLun)
    poser(pont, 0, -0.02, 0.03)
    tete.add(pont)
  }
  tete.add(coiffure(o.cheveux?.style ?? 'court', o.cheveux?.couleur ?? CHEVEUX.brun))
  corps.add(tete)

  /** The face shown now: a blink closes the eyes and gives back this face's eyelids after. */
  let visage = 'neutre'
  /** Where a bored eyelid rests, half over the eye; lower on a listener read from afar. */
  const paupiereEnnui = 0.04 - (accent - 1) * 0.02
  const paupieres = (ferme) => {
    for (const y of yeux) {
      const p = y.userData.paupiere
      const ennui = visage === 'ennui'
      p.visible = ferme || ennui
      p.position.y = ferme ? 0 : ennui ? paupiereEnnui : 0
    }
  }
  /** A phone held in both hands, its screen lit (« tête baissée »), built the first time. */
  let telephone = null

  racine.userData = {
    corps,
    tete,
    jambes,
    bras,
    yeux,
    sourcils,
    bouche: b,
    /** Walking: phase in turns of the cycle. */
    marcher(phase) {
      const s = Math.sin(phase * Math.PI * 2)
      jambes[0].rotation.x = s * 0.55
      jambes[1].rotation.x = -s * 0.55
      bras[0].rotation.x = -s * 0.6
      bras[1].rotation.x = s * 0.6
      corps.position.y = Math.abs(Math.cos(phase * Math.PI * 2)) * 0.035
      tete.rotation.z = s * 0.04
    },
    repos() {
      for (const j of jambes) j.rotation.x = 0
      for (const br of bras) br.rotation.x = 0
      corps.position.y = 0
      tete.rotation.z = 0
    },
    parler(ouvert) {
      b.userData.sourire.visible = !ouvert
      b.userData.ouverte.visible = ouvert
    },
    cligner(ferme) {
      paupieres(ferme)
    },
    /** neutre, joie, doute, ennui, colere: what the face shows, `accent` times wider. */
    expression(nom) {
      visage = nom
      const k = accent
      const { sourire, ouverte, rire } = b.userData
      sourire.visible = nom === 'neutre' || nom === 'ennui' || nom === 'doute' || nom === 'colere'
      ouverte.visible = false
      rire.visible = nom === 'joie'
      rire.scale.setScalar(1 + (k - 1) * 0.3)
      for (const y of yeux) {
        const u = y.userData
        u.arc.visible = nom === 'joie'
        for (const r of u.rond) r.visible = nom !== 'joie'
      }
      paupieres(false)
      sourcils.forEach((sc, i) => {
        const cote = i === 0 ? -1 : 1
        let rz = sc.userData.rz
        let dy = 0
        if (nom === 'doute') {
          rz = cote * -0.3 * k
          dy = 0.012 * (k - 1)
        }
        if (nom === 'colere') {
          rz = cote * 0.34 * k
          dy = -0.012 * (k - 1)
        }
        if (nom === 'joie') {
          rz = cote * -0.08 * k
          dy = 0.008 * (k - 1)
        }
        if (nom === 'ennui') {
          rz = cote * 0.04 * k
          dy = -0.008 * (k - 1)
        }
        sc.quaternion.copy(sc.userData.base)
        sc.rotateZ(rz)
        sc.position.y = sc.userData.y + dy
      })
      if (nom === 'doute') sourire.scale.set(0.7, -0.6 * k, 1)
      else if (nom === 'colere') sourire.scale.set(0.8, -1 * k, 1)
      else if (nom === 'ennui') sourire.scale.set(0.8, 0.15 - 0.3 * (k - 1), 1)
      else sourire.scale.set(1, 1, 1)
    },
    /** Shows or hides the phone in the hands. */
    telephone(visible) {
      if (visible && !telephone) {
        telephone = new THREE.Group()
        const coque = boite(0.12, 0.2, 0.02, 0.014, '#20263a')
        const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.17), new THREE.MeshBasicMaterial({ color: '#9fdcff' }))
        ecran.position.z = 0.011
        telephone.add(coque, ecran)
        // Between the hands at the chest, the screen up towards the bowed face and the room.
        a(telephone, 0, 0.4, 0.21)
        telephone.rotation.x = -1.3
        corps.add(telephone)
      }
      if (telephone) telephone.visible = visible
    },
    /** Raises one forearm, as when pleading or waving. */
    geste(cote, angle) {
      const br = bras[cote === 'droit' ? 1 : 0]
      br.rotation.x = -angle
      br.rotation.z = (cote === 'droit' ? 1 : -1) * 0.3
    },
    /** Raises an arm out to the side, clear of the big head: victory, objection, waving. */
    lever(cote, angle = 2.3, avant = 0, etirement = 1.6) {
      const s = cote === 'droit' ? 1 : -1
      const br = bras[cote === 'droit' ? 1 : 0]
      br.rotation.set(avant, 0, s * angle)
      // A toy's arm stretches when it reaches up, so the hand clears the head.
      br.scale.set(1, etirement, 1)
      br.children[1].scale.set(1, 1 / etirement, 1)
    },
  }
  return racine
}
