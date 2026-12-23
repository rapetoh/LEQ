/**
 * The rules of La Ville's spoken mechanics, as pure functions of what was heard: the phone runs
 * them live, the admin's preview runs the same, and every verdict names its causes. Nothing here
 * listens or reads a clock: the host feeds events with their time.
 *
 * One principle holds throughout (docs/VILLE.md): what moved the audience on screen is what
 * decides the verdict. A step never wins or loses on something the person did not see react.
 */
import type { Cible, EtapeDe, Moment, Piece, Rang, RegistreTon } from './ville.js'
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

// ── What a difficulty changes (2026-11-24) ────────────────────────────────────────────────

/*
 * Rebecca lost 13 of her first 19 plays at Facile (2026-11-13). The rule since: Facile is won on
 * a first try by someone who gets the gist, Expert stays as demanding as it was. A step's own
 * numbers (`max_erreurs`, `minimum`) are its Moyen and Difficile; Facile forgives one mistake
 * more, never under half right, and Expert one fewer. docs/VILLE.md, « What a rank changes ».
 */

/** Mistakes a step forgives at a difficulty: one more at Facile, one fewer at Expert, never under 0. */
export function erreursAuRang(base: number, rang: Rang): number {
  if (rang === 1) return base + 1
  if (rang === 4) return Math.max(0, base - 1)
  return base
}

/**
 * Right answers a step needs at a difficulty, out of `total`: one fewer at Facile but never under
 * half, one more at Expert but never over the total.
 */
export function minimumAuRang(minimum: number, total: number, rang: Rang): number {
  const m = Math.max(1, Math.min(minimum, total))
  if (rang === 1) return Math.max(1, Math.min(m, Math.max(m - 1, Math.ceil(total / 2))))
  if (rang === 4) return Math.max(1, Math.min(total, m + 1))
  return m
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

/**
 * When « J'ai fini » may end a plea: after its first twenty seconds, and once the other side has
 * raised its objection. Before 2026-12-23 the button came at twenty seconds and the objection at
 * thirty-five, so a plea could end before the objection and win without the half of the brief
 * that says « Réponds à l'objection ». The button does not wait for the answer to be read: the
 * person who has answered stops talking, and a wait there would be counted as their silence. A
 * plea ended with the objection still standing is a plea that left it unanswered.
 */
export function plaidoirieFinissable(
  etat: Pick<EtatPlaider, 'objection'>,
  tempsS: number,
): boolean {
  return tempsS > PLAIDOIRIE_MIN_S && etat.objection !== 'a_venir'
}

/** The objection as the result reports it: a plea that ended with it standing left it unanswered. */
export function objectionAuBilan(
  objection: EtatPlaider['objection'],
): 'repondue' | 'sans_reponse' | null {
  if (objection === 'repondue') return 'repondue'
  if (objection === 'sans_reponse' || objection === 'en_cours') return 'sans_reponse'
  return null
}

/** Seconds of plea before « J'ai fini » can show. */
export const PLAIDOIRIE_MIN_S = 20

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

/**
 * What an answer is held to at a difficulty: the seconds to start it, the seconds of speech it
 * needs. « Réponse trop courte » cost Rebecca a scene at Facile on two answers that carried their
 * point: speech is counted while the voice is heard, so a sentence of three seconds counts about
 * two. The point itself is the judge of phrases' to see, at every difficulty.
 */
export function reglagesReponse(rang: Rang): { demarrageMaxS: number; paroleMinS: number } {
  switch (rang) {
    case 1:
      return { demarrageMaxS: 7, paroleMinS: 2 }
    case 2:
      return { demarrageMaxS: 6, paroleMinS: 3 }
    case 3:
      return { demarrageMaxS: 5, paroleMinS: 4 }
    case 4:
      return { demarrageMaxS: 4, paroleMinS: 4 }
  }
}

/** One answer counts when it starts in time, lasts long enough and carries an element. */
export function verdictReponse(reponse: ReponseEntendue, rang: Rang): VerdictReponse {
  const r = reglagesReponse(rang)
  if (reponse.demarrageS === null || reponse.paroleS < 1)
    return { compte: false, raison: 'silence' }
  if (reponse.demarrageS > r.demarrageMaxS) return { compte: false, raison: 'demarrage' }
  if (reponse.paroleS < r.paroleMinS) return { compte: false, raison: 'trop_court' }
  if (reponse.elements.length === 0) return { compte: false, raison: 'element' }
  return { compte: true, raison: null }
}

/** The answers that must count to win « Répondre » at a difficulty. */
export function minimumRepondre(etape: EtapeDe<'repondre'>, rang: Rang): number {
  return minimumAuRang(etape.minimum, etape.questions.length, rang)
}

export function verdictRepondre(
  etape: EtapeDe<'repondre'>,
  rang: Rang,
  reponses: ReponseEntendue[],
) {
  const verdicts = reponses.map((r) => verdictReponse(r, rang))
  const comptees = verdicts.filter((v) => v.compte).length
  const minimum = minimumRepondre(etape, rang)
  return { gagnee: comptees >= minimum, comptees, minimum, verdicts }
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

/** How the crowd of « Tenir la foule » moves at a difficulty. Shares of the crowd per second. */
export interface ReglagesFoule {
  /** The loudness band where the voice carries, dBFS. */
  porte: { min: number; max: number }
  /** Pitch movement, in semitones, from which a voice sounds alive. */
  vivante: number
  /** While speaking: a voice that carries and moves, one that carries flat, one that does not carry. */
  vivant: number
  plat: number
  horsPortee: number
  /** A silence past 1.2 s, then past the difficulty's limit (`REGLAGES_RANG.blancMaxS`). */
  silenceCourt: number
  silenceLong: number
  /** At once, on a filler word and on a word to place. */
  bequille: number
  motImpose: number
}

/**
 * Rebecca kept 1 person of 20 and 3 of 17 at Facile (2026-11-13): a voice under the band lost
 * people the whole time it spoke. At Facile a quiet voice holds the crowd, the band reaches 6 dB
 * lower, a pause to think costs nothing and a long silence half; Difficile and Expert are
 * unchanged.
 */
export function reglagesFoule(rang: Rang): ReglagesFoule {
  const r = REGLAGES_RANG[rang]
  switch (rang) {
    case 1:
      return {
        porte: { min: -44, max: VOLUME_PORTE.max },
        vivante: 2,
        vivant: 0.07,
        plat: 0.04,
        horsPortee: 0,
        silenceCourt: 0,
        silenceLong: -0.06,
        bequille: -0.03,
        motImpose: 0.1,
      }
    case 2:
      return {
        porte: { min: -41, max: VOLUME_PORTE.max },
        vivante: 2.5,
        vivant: 0.065,
        plat: 0.03,
        horsPortee: -0.01,
        silenceCourt: -0.01,
        silenceLong: -0.1,
        bequille: -0.045,
        motImpose: 0.08,
      }
    default:
      return {
        porte: VOLUME_PORTE,
        vivante: 3,
        vivant: 0.06,
        plat: 0.02,
        horsPortee: -0.02,
        silenceCourt: -0.02,
        silenceLong: -0.12 * r.foule,
        bequille: -0.05 * r.foule,
        motImpose: 0.08,
      }
  }
}

/**
 * One step of the crowd, `dt` seconds: a voice that carries and moves brings people in, a silence
 * longer than the rank allows sends them away, a flat or too quiet voice loses them slowly. Answers
 * the new share of the crowd listening, 0 to 1.
 */
export function avancerFoule(part: number, s: SignauxFoule, dt: number, rang: Rang): number {
  const r = REGLAGES_RANG[rang]
  const f = reglagesFoule(rang)
  let derive = 0
  if (s.parle) {
    const porte = s.volumeDb !== null && s.volumeDb >= f.porte.min && s.volumeDb <= f.porte.max
    const vivante = s.melodie === null || s.melodie >= f.vivante
    derive = porte ? (vivante ? f.vivant : f.plat) : f.horsPortee
  } else if (s.silenceS > r.blancMaxS) {
    derive = f.silenceLong
  } else if (s.silenceS > 1.2) {
    derive = f.silenceCourt
  }
  return Math.max(0, Math.min(1, part + derive * dt))
}

/** A word said: a filler sends people away at once, a word to place brings them in. */
export function choqueFoule(part: number, genre: 'bequille' | 'mot_impose', rang: Rang): number {
  const f = reglagesFoule(rang)
  return Math.max(0, Math.min(1, part + (genre === 'bequille' ? f.bequille : f.motImpose)))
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

/**
 * What a reading is held to at a difficulty: the share of the text followed, how far from the
 * time aimed at, the share of the marks where a pause was made.
 */
export function reglagesDire(rang: Rang): { lu: number; ecart: number; pauses: number } {
  switch (rang) {
    case 1:
      return { lu: 0.8, ecart: 0.4, pauses: 1 / 3 }
    case 2:
      return { lu: 0.9, ecart: 0.3, pauses: 1 / 2 }
    case 3:
      return { lu: 0.95, ecart: 0.25, pauses: 1 / 2 }
    case 4:
      return { lu: 0.95, ecart: 0.2, pauses: 2 / 3 }
  }
}

/** The seconds aimed at for a text: its own until Moyen, faster from Difficile. */
export function cibleDire(etape: EtapeDe<'dire'>, rang: Rang): number {
  return etape.duree_cible_s * (rang >= 3 ? REGLAGES_RANG[rang].duree + 0.1 : 1)
}

export function verdictDire(etape: EtapeDe<'dire'>, rang: Rang, e: EntreeDire) {
  const r = reglagesDire(rang)
  const marques = pausesDuTexte(etape.texte)
  const cible = cibleDire(etape, rang)
  const fini = e.lu >= r.lu
  const rythme = Math.abs(e.dureeS - cible) <= cible * r.ecart
  const respire = marques === 0 || e.pauses >= Math.ceil(marques * r.pauses - 1e-9)
  return { gagnee: fini && rythme && respire, fini, rythme, respire, cible }
}

// ── Échauffer ─────────────────────────────────────────────────────────────────────────────

export interface ReglagesEchauffer {
  /** Tongue twister: the share of its words heard, and how many of its last words may be missed. */
  lu: number
  finManquee: number
  /** Held sound: the share of the seconds asked, and the break that starts it over. */
  souffle: number
  coupureS: number
  /** Loudness: dB between one « bonjour » and the next, louder. */
  paliersDb: number
  /** Siren: the semitones from the lowest to the highest note. */
  sireneDemiTons: number
  /** Seconds before a drill is missed. */
  delaiS: number
}

/**
 * Rebecca reached one drill of four at Facile (2026-11-13). A drill is a gesture, and Facile
 * counts the gesture made: most of the words of a tongue twister, most of a held sound with a
 * short break, three « bonjour » that each rise a little.
 */
export function reglagesEchauffer(rang: Rang): ReglagesEchauffer {
  switch (rang) {
    case 1:
      return {
        lu: 0.6,
        finManquee: 2,
        souffle: 0.7,
        coupureS: 1,
        paliersDb: 1.5,
        sireneDemiTons: 7,
        delaiS: 30,
      }
    case 2:
      return {
        lu: 0.7,
        finManquee: 1,
        souffle: 0.85,
        coupureS: 0.6,
        paliersDb: 2,
        sireneDemiTons: 8,
        delaiS: 25,
      }
    case 3:
      return {
        lu: 0.8,
        finManquee: 0,
        souffle: 1,
        coupureS: 0.35,
        paliersDb: 3,
        sireneDemiTons: 10,
        delaiS: 25,
      }
    case 4:
      return {
        lu: 0.85,
        finManquee: 0,
        souffle: 1,
        coupureS: 0.35,
        paliersDb: 3,
        sireneDemiTons: 12,
        delaiS: 20,
      }
  }
}

/** The seconds a held sound is asked for at a difficulty. */
export function secondesSouffle(dureeS: number, rang: Rang): number {
  return Math.max(4, Math.round(dureeS * reglagesEchauffer(rang).souffle))
}

/** A tongue twister is said when enough of its words were heard, up to its end or near it. */
export function virelangueDit(
  rang: Rang,
  lecture: { position: number; lus: readonly boolean[] },
): boolean {
  const r = reglagesEchauffer(rang)
  const total = lecture.lus.length
  if (total === 0) return false
  const entendus = lecture.lus.filter(Boolean).length
  return lecture.position >= total - r.finManquee && entendus >= total * r.lu
}

/** The drills to reach: half at Facile, all but one (of four or more) until Difficile, all at Expert. */
export function minimumEchauffer(n: number, rang: Rang): number {
  if (rang === 1) return Math.ceil(n / 2)
  if (rang === 4) return n
  return n - (n >= 4 ? 1 : 0)
}

export function verdictEchauffer(n: number, rang: Rang, reussis: readonly boolean[]) {
  const faits = reussis.filter(Boolean).length
  const minimum = minimumEchauffer(n, rang)
  return { gagnee: faits >= minimum, faits, minimum }
}

// ── Silent mechanics ──────────────────────────────────────────────────────────────────────

/** The right picks « Choisir » needs at a difficulty, out of every pick asked for. */
export function minimumChoisir(etape: EtapeDe<'choisir'>, rang: Rang): number {
  const total = etape.manches.reduce((s, m) => s + m.nombre, 0)
  return minimumAuRang(etape.minimum, total, rang)
}

export function verdictChoisir(etape: EtapeDe<'choisir'>, rang: Rang, choix: number[][]) {
  let justes = 0
  etape.manches.forEach((m, i) => {
    const pris = choix[i] ?? []
    justes += pris.filter((k) => m.options[k]?.juste).length
  })
  const minimum = minimumChoisir(etape, rang)
  return { gagnee: justes >= minimum, justes, minimum }
}

/** « Juger »: the tries to find the weak argument, two at Facile (the first wrong one explained). */
export function essaisJuger(rang: Rang): number {
  return rang === 1 ? 2 : 1
}

/** `choix`: the options picked, in order, one per try. */
export function verdictJuger(etape: EtapeDe<'juger'>, rang: Rang, choix: readonly number[]) {
  const essais = choix.slice(0, essaisJuger(rang))
  const trouve = essais.findIndex((i) => etape.options[i]?.faible === true)
  return { gagnee: trouve >= 0, essai: trouve >= 0 ? trouve + 1 : null }
}

export function verdictOrdonner(etape: EtapeDe<'ordonner'>, rang: Rang, erreurs: number) {
  const permises = erreursAuRang(etape.max_erreurs, rang)
  return { gagnee: erreurs <= permises, erreurs, permises }
}

/**
 * When a tap catches a filler, around the moment it starts in the recording (estimated from the
 * text), and the taps beside every filler that are forgiven. Rebecca caught 2 of 8 with 5 taps
 * around them at Facile (2026-11-13): a tap comes after the word is heard, and the estimate
 * drifts by a few tenths over a long recording.
 */
export function reglagesReperer(
  rang: Rang,
  occurrences: number,
): { avantS: number; apresS: number; faussesPermises: number } {
  switch (rang) {
    case 1:
      return { avantS: 0.6, apresS: 2, faussesPermises: Math.max(2, Math.ceil(occurrences * 0.75)) }
    case 2:
      return { avantS: 0.4, apresS: 1.6, faussesPermises: Math.max(1, Math.floor(occurrences / 2)) }
    case 3:
      return { avantS: 0.2, apresS: 1.2, faussesPermises: Math.max(1, Math.floor(occurrences / 2)) }
    case 4:
      return { avantS: 0.2, apresS: 1, faussesPermises: Math.max(1, Math.floor(occurrences / 3)) }
  }
}

/** A tap in the window around a filler catches it; each tap catches one filler at most. */
export function verdictReperer(
  etape: EtapeDe<'reperer'>,
  rang: Rang,
  occurrences: { t: number }[],
  taps: number[],
) {
  const r = reglagesReperer(rang, occurrences.length)
  const restants = [...taps].sort((a, b) => a - b)
  let attrapees = 0
  for (const o of occurrences) {
    const i = restants.findIndex((t) => t >= o.t - r.avantS && t <= o.t + r.apresS)
    if (i >= 0) {
      attrapees += 1
      restants.splice(i, 1)
    }
  }
  const fausses = restants.length
  const minimum = minimumAuRang(etape.minimum, occurrences.length, rang)
  return {
    gagnee: attrapees >= minimum && fausses <= r.faussesPermises,
    attrapees,
    fausses,
    minimum,
  }
}

/** The targets a step's phrases are judged against: pieces, expected elements, cards. */
export function ciblesDe(etape: EtapeDe<'plaider'> | EtapeDe<'improviser'>): Cible[] {
  if (etape.mecanique === 'plaider')
    return etape.pieces.map((p) => ({ cle: p.cle, description: p.fait }))
  return etape.attendu
}

// ── The silent mechanics of 2026-11-05 ───────────────────────────────────────────────────

/**
 * « Va à l'essentiel »: `retires[p]` are the segments removed in passage p. A mistake is a
 * superfluous piece left or a needed one removed; at least half the superfluous pieces are found
 * to win, whatever the difficulty forgives.
 */
export function verdictCouper(
  etape: EtapeDe<'couper'>,
  rang: Rang,
  retires: readonly (readonly number[])[],
) {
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
  const permises = erreursAuRang(etape.max_erreurs, rang)
  return {
    gagnee: erreurs <= permises && superflusRetires >= Math.ceil(superflusTotal / 2),
    superflusTotal,
    superflusRetires,
    utilesRetires,
    oublies,
    erreurs,
    permises,
  }
}

/**
 * Seconds to answer card `i` of « Du tac au tac » at a difficulty: the time to read what is on it
 * (2.5 s, and a second for every fifteen characters of the situation and both answers), never
 * under the step's own seconds, then shortened by the difficulty. « 7 ou 8 secondes, pas le temps
 * de lire » (Rebecca, 2026-11-13): a card of 155 characters had 7 s at Facile, it has 12.8 s.
 */
export function secondesCarte(etape: EtapeDe<'reflexe'>, i: number, rang: Rang): number {
  const c = etape.cartes[i]
  const lecture = c ? 2.5 + (c.situation + c.bonne + c.mauvaise).length / 15 : 0
  const base = Math.max(etape.secondes, lecture)
  return Math.max(2, Math.round(base * REGLAGES_RANG[rang].duree * 10) / 10)
}

/** The shortest and the longest time a card of the step gets at a difficulty. */
export function secondesReflexe(
  etape: EtapeDe<'reflexe'>,
  rang: Rang,
): { min: number; max: number } {
  const toutes = etape.cartes.map((_, i) => secondesCarte(etape, i, rang))
  return { min: Math.min(...toutes), max: Math.max(...toutes) }
}

/**
 * For each card, whether the right answer comes first: at random, the same for a given seed, so
 * a play never moves its answers and two plays rarely place them alike. It strictly alternated
 * before 2026-11-24, and a player could learn the side instead of the answer.
 */
export function bonnesEnPremier(graine: number, n: number): boolean[] {
  const alea = aleaDe(graine)
  return Array.from({ length: n }, () => alea() < 0.5)
}

/**
 * The order to show `n` options in: at random, the same for a given seed, the content's own order
 * included. In the bank the right option of « Choisir » was written first in 88 rounds of 128
 * (2026-11-24): shown in that order, « the first one » won most rounds. The verdict keeps reading
 * the content's indexes; only the screen uses this order.
 */
export function ordreAuHasard(graine: number, n: number): number[] {
  const alea = aleaDe(graine)
  const ordre = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(alea() * (i + 1))
    ;[ordre[i], ordre[j]] = [ordre[j]!, ordre[i]!]
  }
  return ordre
}

/** mulberry32: a small generator, numbers in [0, 1), that spreads consecutive seeds well. */
function aleaDe(graine: number): () => number {
  let s = Math.floor(graine) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let x = s
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    x = (x ^ (x >>> 14)) >>> 0
    return x / 4294967296
  }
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

/**
 * Where each register of « Le ton juste » sits: how much the voice moves, how fast it comes. The
 * distances follow what the takes measure (apps/serveur/src/ville/registres.ts): a calm version
 * is furthest from a lively one, a flat one furthest from a lively one too.
 */
const POSITION_REGISTRE: Record<RegistreTon, readonly [number, number]> = {
  plat: [0, 0.5],
  pose: [1, 0],
  vif: [2, 2],
}

/** Versions of a round heard at each difficulty: Facile two, Moyen three, Difficile and Expert all. */
const VERSIONS_PAR_RANG: Record<Rang, number> = { 1: 2, 2: 3, 3: Infinity, 4: Infinity }

/**
 * The versions of a round played at a difficulty, by their index in the round, in the round's
 * order: the right one, and among the others the ones whose registers are furthest from it.
 * Versions without a register count as closest, so they go first; ties keep the round's order.
 */
export function versionsJouees(
  manche: EtapeDe<'ecouter_ton'>['manches'][number],
  rang: Rang,
): number[] {
  const toutes = manche.versions.map((_, i) => i)
  const n = VERSIONS_PAR_RANG[rang]
  if (toutes.length <= n) return toutes
  const juste = manche.versions.findIndex((v) => v.juste)
  if (juste < 0) return toutes.slice(0, n)
  const ref = manche.versions[juste]!.registre
  const distance = (i: number) => {
    const r = manche.versions[i]!.registre
    if (!ref || !r) return 0
    const [a, b] = POSITION_REGISTRE[ref]
    const [c, d] = POSITION_REGISTRE[r]
    return Math.hypot(a - c, b - d)
  }
  const autres = toutes
    .filter((i) => i !== juste)
    .sort((x, y) => distance(y) - distance(x) || x - y)
    .slice(0, n - 1)
  return [juste, ...autres].sort((x, y) => x - y)
}

/** « Le ton juste »: `choix[m]` is the version picked in round m (its index in the round). */
export function verdictEcouterTon(etape: EtapeDe<'ecouter_ton'>, choix: readonly number[]) {
  const justes = etape.manches.filter((m, i) => m.versions[choix[i] ?? -1]?.juste === true).length
  return { gagnee: justes >= Math.min(etape.minimum, etape.manches.length), justes }
}

/**
 * « Lis la salle »: whether the signs above the listeners show (an icon over each face that is
 * not neutral). Facile from the start, Moyen after a first wrong tap, never on Difficile and
 * Expert, where only the rings that show the answer after three wrong taps remain.
 */
export function signesVisibles(rang: Rang, erreurs: number): boolean {
  return rang === 1 || (rang === 2 && erreurs >= 1)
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

/** Words of slack around a pause at a difficulty: the step's own, one fewer at Expert. */
export function tolerancePauses(etape: EtapeDe<'pauses'>, rang: Rang): number {
  return rang === 4 ? Math.max(0, etape.tolerance - 1) : etape.tolerance
}

/** « Place les pauses »: `posees` are the word indexes after which the person put a pause. */
export function verdictPauses(etape: EtapeDe<'pauses'>, rang: Rang, posees: readonly number[]) {
  const { marques } = decouperPauses(etape.texte)
  const tolerance = tolerancePauses(etape, rang)
  const restantes = [...new Set(posees)].sort((a, b) => a - b)
  let trouvees = 0
  for (const m of marques) {
    const i = restantes.findIndex((p) => Math.abs(p - m) <= tolerance)
    if (i >= 0) {
      trouvees += 1
      restantes.splice(i, 1)
    }
  }
  const manquees = marques.length - trouvees
  const enTrop = restantes.length
  const erreurs = manquees + enTrop
  const part = rang === 1 ? 0.5 : 0.6
  return {
    gagnee:
      erreurs <= erreursAuRang(etape.max_erreurs, rang) &&
      trouvees >= Math.ceil(marques.length * part),
    attendues: marques.length,
    trouvees,
    manquees,
    enTrop,
    erreurs,
    tolerance,
  }
}

/** Seconds to read the plan of « Sans notes » at a difficulty. */
export function secondesMemoire(etape: EtapeDe<'memoire'>, rang: Rang): number {
  return Math.max(4, Math.round(etape.secondes * REGLAGES_RANG[rang].duree))
}

/** « Sans notes »: the wrong taps forgiven, two at Facile, one at Moyen, none after. */
export function erreursMemoire(rang: Rang): number {
  return rang === 1 ? 2 : rang === 2 ? 1 : 0
}

/** « Sans notes »: a wrong tap (out of order, or a point that was not there) is an error. */
export function verdictMemoire(rang: Rang, erreurs: number) {
  return { gagnee: erreurs <= erreursMemoire(rang), erreurs }
}

/** « Trie les idées »: a wrong box is an error. */
export function verdictTri(etape: EtapeDe<'tri'>, rang: Rang, erreurs: number) {
  const permises = erreursAuRang(etape.max_erreurs, rang)
  return { gagnee: erreurs <= permises, erreurs, permises }
}
