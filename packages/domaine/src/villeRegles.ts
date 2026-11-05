/**
 * The rules of La Ville's spoken mechanics, as pure functions of what was heard: the phone runs
 * them live, the admin's preview runs the same, and every verdict names its causes. Nothing here
 * listens or reads a clock: the host feeds events with their time.
 *
 * One principle holds throughout (docs/VILLE.md): what moved the audience on screen is what
 * decides the verdict. A step never wins or loses on something the person did not see react.
 */
import type { Cible, EtapeDe, Moment, Piece, Rang } from './ville.js'
import { REGLAGES_RANG } from './ville.js'

/** A finished phrase, as judged: which targets it carries. */
export interface PhraseJugee {
  t: number
  cites: string[]
}

/** A silence that ended (or the one going on at the end), with when it started. */
export interface Blanc {
  t: number
  duree: number
}

// ── Plaider ───────────────────────────────────────────────────────────────────────────────

const POIDS: Record<Piece['poids'], number> = { decisive: 18, utile: 10, faible: 4, adverse: 8 }

export interface EtatPlaider {
  /** -50 (leans to the other side) to +50 (leans to the person). */
  balance: number
  citees: string[]
  objection: 'a_venir' | 'en_cours' | 'repondue' | 'sans_reponse' | 'aucune'
  moments: Moment[]
}

export interface EntreePlaider {
  phrases: PhraseJugee[]
  blancs: Blanc[]
  /** When the objection was raised, if it was. */
  objectionLevee: number | null
  /** The time now (or the end). */
  t: number
}

export function etatPlaider(etape: EtapeDe<'plaider'>, rang: Rang, e: EntreePlaider): EtatPlaider {
  const r = REGLAGES_RANG[rang]
  const moments: Moment[] = []
  let balance = 0
  const citees: string[] = []
  const parCle = new Map(etape.pieces.map((p) => [p.cle, p]))
  let objection: EtatPlaider['objection'] = etape.objection ? 'a_venir' : 'aucune'
  const obj = etape.objection
  const finObjection = e.objectionLevee !== null && obj ? e.objectionLevee + obj.delai_s : null

  const evenements: { t: number; faire: () => void }[] = []
  for (const p of e.phrases) {
    evenements.push({
      t: p.t,
      faire: () => {
        for (const cle of p.cites) {
          const piece = parCle.get(cle)
          if (!piece) continue
          // An answer to the objection: one of its pieces, said while it stands.
          if (
            obj &&
            objection === 'en_cours' &&
            obj.repond_avec.includes(cle) &&
            e.objectionLevee !== null &&
            p.t >= e.objectionLevee
          ) {
            objection = 'repondue'
            balance += 12
            moments.push({ t: p.t, genre: 'objection_repondue', detail: cle, effet: 12 })
          }
          if (citees.includes(cle)) continue
          citees.push(cle)
          const effet = POIDS[piece.poids]
          balance += effet
          moments.push({ t: p.t, genre: 'piece', detail: cle, effet })
        }
      },
    })
  }
  for (const b of e.blancs) {
    if (b.duree <= r.blancMaxS) continue
    evenements.push({
      t: b.t + b.duree,
      faire: () => {
        const effet = -Math.round(6 + 2 * (b.duree - r.blancMaxS))
        balance += effet
        moments.push({ t: b.t, genre: 'blanc', detail: b.duree.toFixed(1), effet })
      },
    })
  }
  if (e.objectionLevee !== null && obj) {
    evenements.push({
      t: e.objectionLevee,
      faire: () => (objection = objection === 'a_venir' ? 'en_cours' : objection),
    })
    if (finObjection !== null && e.t >= finObjection) {
      evenements.push({
        t: finObjection,
        faire: () => {
          if (objection === 'en_cours') {
            objection = 'sans_reponse'
            balance -= 20
            moments.push({ t: e.objectionLevee!, genre: 'objection_sans_reponse', effet: -20 })
          }
        },
      })
    }
  }
  evenements.sort((a, b) => a.t - b.t)
  for (const ev of evenements) {
    if (ev.t > e.t) break
    ev.faire()
    balance = Math.max(-50, Math.min(50, balance))
  }
  return { balance, citees, objection, moments }
}

export interface VerdictPlaider {
  gagnee: boolean
  /** The decisive pieces never said. */
  manquees: string[]
  etat: EtatPlaider
}

/** Won when every decisive piece was said, the objection answered, and the scales lean over. */
export function verdictPlaider(
  etape: EtapeDe<'plaider'>,
  rang: Rang,
  e: EntreePlaider,
): VerdictPlaider {
  const etat = etatPlaider(etape, rang, e)
  const decisives = etape.pieces.filter((p) => p.poids === 'decisive').map((p) => p.cle)
  const manquees = decisives.filter((c) => !etat.citees.includes(c))
  const objectionOk = etat.objection !== 'sans_reponse' && etat.objection !== 'en_cours'
  return { gagnee: manquees.length === 0 && objectionOk && etat.balance >= 10, manquees, etat }
}

// ── Répondre ──────────────────────────────────────────────────────────────────────────────

export interface ReponseEntendue {
  /** Seconds between the end of the question and the first word. */
  demarrageS: number | null
  /** Seconds of speech in the answer. */
  paroleS: number
  /** Expected elements the phrases carried. */
  elements: string[]
}

export interface VerdictReponse {
  compte: boolean
  /** Why it does not count, when it does not. */
  raison: 'silence' | 'demarrage' | 'trop_court' | 'element' | null
}

/** One answer counts when it starts within 5 s, lasts a few seconds and carries an element. */
export function verdictReponse(reponse: ReponseEntendue): VerdictReponse {
  if (reponse.demarrageS === null || reponse.paroleS < 1)
    return { compte: false, raison: 'silence' }
  if (reponse.demarrageS > 5) return { compte: false, raison: 'demarrage' }
  if (reponse.paroleS < 4) return { compte: false, raison: 'trop_court' }
  if (reponse.elements.length === 0) return { compte: false, raison: 'element' }
  return { compte: true, raison: null }
}

export function verdictRepondre(etape: EtapeDe<'repondre'>, reponses: ReponseEntendue[]) {
  const verdicts = reponses.map(verdictReponse)
  const comptees = verdicts.filter((v) => v.compte).length
  return { gagnee: comptees >= Math.min(etape.minimum, etape.questions.length), comptees, verdicts }
}

// ── Tenir ─────────────────────────────────────────────────────────────────────────────────

export interface SignauxFoule {
  parle: boolean
  /** The silence going on, 0 while speaking. */
  silenceS: number
  /** dBFS of the voice, or null. */
  volumeDb: number | null
  /** Pitch movement in semitones, or null. */
  melodie: number | null
}

/** The loudness band where a voice carries without shouting (JEUX.md, « Le vumètre »). */
export const VOLUME_PORTE = { min: -38, max: -12 }

/**
 * One step of the crowd, `dt` seconds: a voice that carries and moves brings people in, a silence
 * longer than the rank allows sends them away, a flat or too quiet voice loses them slowly. Answers
 * the new share of the crowd listening, 0 to 1.
 */
export function avancerFoule(part: number, s: SignauxFoule, dt: number, rang: Rang): number {
  const r = REGLAGES_RANG[rang]
  let derive = 0
  if (s.parle) {
    const porte =
      s.volumeDb !== null && s.volumeDb >= VOLUME_PORTE.min && s.volumeDb <= VOLUME_PORTE.max
    const vivante = s.melodie === null || s.melodie >= 3
    derive = porte ? (vivante ? 0.06 : 0.02) : -0.02
  } else if (s.silenceS > r.blancMaxS) {
    derive = -0.12 * r.foule
  } else if (s.silenceS > 1.2) {
    derive = -0.02
  }
  return Math.max(0, Math.min(1, part + derive * dt))
}

/** A word said: a filler sends people away at once, a word to place brings them in. */
export function choqueFoule(part: number, genre: 'bequille' | 'mot_impose', rang: Rang): number {
  const r = REGLAGES_RANG[rang]
  return Math.max(0, Math.min(1, part + (genre === 'bequille' ? -0.05 * r.foule : 0.08)))
}

// ── Improviser, raconter, dire ────────────────────────────────────────────────────────────

/** The connectors that announce a plan and walk through it. */
export const CONNECTEURS = [
  "d'abord",
  'premièrement',
  'pour commencer',
  'ensuite',
  'deuxièmement',
  'puis',
  'enfin',
  'pour finir',
  'pour conclure',
  'en conclusion',
  'finalement',
]

export interface EntreeImproviser {
  dureeS: number
  paroleS: number
  blancs: Blanc[]
  connecteurs: string[]
  interdits: string[]
  elements: string[]
}

export function verdictImproviser(etape: EtapeDe<'improviser'>, rang: Rang, e: EntreeImproviser) {
  const r = REGLAGES_RANG[rang]
  const longs = e.blancs.filter((b) => b.duree > r.blancMaxS).length
  const tenu =
    e.paroleS >= etape.duree_s * r.duree * 0.6 && e.dureeS >= etape.duree_s * r.duree * 0.9
  const structure = !etape.structure || new Set(e.connecteurs).size >= 2
  const propre = e.interdits.length <= (rang <= 2 ? 1 : 0)
  const fond =
    etape.attendu.length === 0 || e.elements.length >= Math.ceil(etape.attendu.length / 2)
  const gagnee = tenu && longs <= (rang <= 2 ? 2 : 1) && structure && propre && fond
  return { gagnee, longs, tenu, structure, propre, fond }
}

export interface EntreeRaconter {
  dureeS: number
  blancs: Blanc[]
  /** The cards drawn, as targets; the phrases that carried them. */
  cartes: string[]
  /** Whether the last sentence came after a pause of 0.8 to 2.5 s. */
  pauseFinale: boolean
}

export function verdictRaconter(
  etape: EtapeDe<'raconter'>,
  rang: Rang,
  tirees: number,
  e: EntreeRaconter,
) {
  const r = REGLAGES_RANG[rang]
  const longs = e.blancs.filter((b) => b.duree > r.blancMaxS).length
  const toutes = e.cartes.length >= tirees
  const tenu = e.dureeS >= etape.duree_s * r.duree * 0.8
  const chute = !etape.pause_finale || e.pauseFinale
  return { gagnee: toutes && tenu && chute && longs <= 2, toutes, tenu, chute, longs }
}

/** A text's pauses: the marks « / » in it. */
export function pausesDuTexte(texte: string): number {
  return (texte.match(/\//g) ?? []).length
}

export interface EntreeDire {
  dureeS: number
  /** The share of the text read, 0 to 1. */
  lu: number
  /** Pauses made at the marks. */
  pauses: number
}

export function verdictDire(etape: EtapeDe<'dire'>, rang: Rang, e: EntreeDire) {
  const r = REGLAGES_RANG[rang]
  const marques = pausesDuTexte(etape.texte)
  const cible = etape.duree_cible_s * (rang >= 3 ? r.duree + 0.1 : 1)
  const fini = e.lu >= 0.95
  const rythme = Math.abs(e.dureeS - cible) <= cible * 0.25
  const respire = marques === 0 || e.pauses >= Math.ceil(marques / 2)
  return { gagnee: fini && rythme && respire, fini, rythme, respire, cible }
}

// ── Silent mechanics ──────────────────────────────────────────────────────────────────────

export function verdictChoisir(etape: EtapeDe<'choisir'>, choix: number[][]) {
  let justes = 0
  etape.manches.forEach((m, i) => {
    const pris = choix[i] ?? []
    justes += pris.filter((k) => m.options[k]?.juste).length
  })
  return { gagnee: justes >= etape.minimum, justes }
}

export function verdictOrdonner(etape: EtapeDe<'ordonner'>, erreurs: number) {
  return { gagnee: erreurs <= etape.max_erreurs, erreurs }
}

/** A tap within 1.2 s after a filler starts catches it. */
export function verdictReperer(
  etape: EtapeDe<'reperer'>,
  occurrences: { t: number }[],
  taps: number[],
) {
  const restants = [...taps].sort((a, b) => a - b)
  let attrapees = 0
  for (const o of occurrences) {
    const i = restants.findIndex((t) => t >= o.t - 0.2 && t <= o.t + 1.2)
    if (i >= 0) {
      attrapees += 1
      restants.splice(i, 1)
    }
  }
  const fausses = restants.length
  return {
    gagnee:
      attrapees >= etape.minimum && fausses <= Math.max(1, Math.floor(occurrences.length / 2)),
    attrapees,
    fausses,
  }
}

/** The targets a step's phrases are judged against: pieces, expected elements, cards. */
export function ciblesDe(etape: EtapeDe<'plaider'> | EtapeDe<'improviser'>): Cible[] {
  if (etape.mecanique === 'plaider')
    return etape.pieces.map((p) => ({ cle: p.cle, description: p.fait }))
  return etape.attendu
}

// ── The silent mechanics of 2026-11-05 ───────────────────────────────────────────────────

/** « Va à l'essentiel »: `retires[p]` are the segments removed in passage p. */
export function verdictCouper(etape: EtapeDe<'couper'>, retires: readonly (readonly number[])[]) {
  let superflusTotal = 0
  let superflusRetires = 0
  let utilesRetires = 0
  etape.passages.forEach((passage, i) => {
    const r = new Set(retires[i] ?? [])
    passage.segments.forEach((s, k) => {
      if (s.superflu) {
        superflusTotal += 1
        if (r.has(k)) superflusRetires += 1
      } else if (r.has(k)) utilesRetires += 1
    })
  })
  const oublies = superflusTotal - superflusRetires
  const erreurs = oublies + utilesRetires
  return {
    gagnee: erreurs <= etape.max_erreurs,
    superflusTotal,
    superflusRetires,
    utilesRetires,
    oublies,
    erreurs,
  }
}

/** Seconds per card of « Du tac au tac » at a difficulty. */
export function secondesReflexe(etape: EtapeDe<'reflexe'>, rang: Rang): number {
  return Math.max(2, Math.round(etape.secondes * REGLAGES_RANG[rang].duree * 10) / 10)
}

/** `reponses[i]`: true for the right answer, false for the wrong one, null when time ran out. */
export function verdictReflexe(etape: EtapeDe<'reflexe'>, reponses: readonly (boolean | null)[]) {
  const justes = reponses.filter((r) => r === true).length
  return {
    gagnee: justes >= Math.min(etape.minimum, etape.cartes.length),
    justes,
    fausses: reponses.filter((r) => r === false).length,
    ratees: reponses.filter((r) => r === null).length,
  }
}

/** « Le ton juste »: `choix[m]` is the version picked in round m. */
export function verdictEcouterTon(etape: EtapeDe<'ecouter_ton'>, choix: readonly number[]) {
  const justes = etape.manches.filter((m, i) => m.versions[choix[i] ?? -1]?.juste === true).length
  return { gagnee: justes >= Math.min(etape.minimum, etape.manches.length), justes }
}

/** « Lis la salle »: one flag per round, read the room right (targets found, the right move). */
export function verdictLireSalle(etape: EtapeDe<'lire_salle'>, reussies: readonly boolean[]) {
  const n = reussies.filter(Boolean).length
  return { gagnee: n >= Math.min(etape.minimum, etape.manches.length), reussies: n }
}

/** A text with « / » marks: its words, and after which word each pause comes. */
export function decouperPauses(texte: string): { mots: string[]; marques: number[] } {
  const mots: string[] = []
  const marques: number[] = []
  // French spaces its punctuation: « : », « ? » and a closing guillemet belong to the word
  // before them, an opening guillemet to the word after it. None is a word of its own to tap.
  let ouvrant = ''
  for (const jeton of texte.split(/\s+/).filter(Boolean)) {
    const pause = jeton.includes('/')
    const propre = jeton.replace(/\//g, '')
    if (propre === '«') ouvrant = '«\u00a0'
    else if (propre && /^[:;!?»…]+$/u.test(propre) && mots.length > 0)
      mots[mots.length - 1] = `${mots[mots.length - 1]}\u00a0${propre}`
    else if (propre) {
      mots.push(ouvrant + propre)
      ouvrant = ''
    }
    if (pause && mots.length > 0 && marques[marques.length - 1] !== mots.length - 1)
      marques.push(mots.length - 1)
  }
  // A mark after the last word is the end of the text, not a pause to place.
  return { mots, marques: marques.filter((m) => m < mots.length - 1) }
}

/** « Place les pauses »: `posees` are the word indexes after which the person put a pause. */
export function verdictPauses(etape: EtapeDe<'pauses'>, posees: readonly number[]) {
  const { marques } = decouperPauses(etape.texte)
  const restantes = [...new Set(posees)].sort((a, b) => a - b)
  let trouvees = 0
  for (const m of marques) {
    const i = restantes.findIndex((p) => Math.abs(p - m) <= etape.tolerance)
    if (i >= 0) {
      trouvees += 1
      restantes.splice(i, 1)
    }
  }
  const manquees = marques.length - trouvees
  const enTrop = restantes.length
  const erreurs = manquees + enTrop
  return {
    gagnee: erreurs <= etape.max_erreurs && trouvees >= Math.ceil(marques.length * 0.6),
    attendues: marques.length,
    trouvees,
    manquees,
    enTrop,
    erreurs,
  }
}

/** Seconds to read the plan of « Sans notes » at a difficulty. */
export function secondesMemoire(etape: EtapeDe<'memoire'>, rang: Rang): number {
  return Math.max(4, Math.round(etape.secondes * REGLAGES_RANG[rang].duree))
}

/** « Sans notes »: a wrong tap (out of order, or a point that was not there) is an error. */
export function verdictMemoire(rang: Rang, erreurs: number) {
  return { gagnee: erreurs <= (rang <= 2 ? 1 : 0), erreurs }
}

/** « Trie les idées »: a wrong box is an error. */
export function verdictTri(etape: EtapeDe<'tri'>, erreurs: number) {
  return { gagnee: erreurs <= etape.max_erreurs, erreurs }
}
