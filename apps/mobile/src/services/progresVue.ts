// Pure presentation of the progress page (D1, D1b): what the JSON of resume_progres() becomes
// on screen. Tested without React.
import type { ResumeProgres } from '@leq/domaine'

/**
 * The first-day screen (X1) is for someone who has done nothing yet: no analysed take, no scene
 * played, no debate. A person who only plays La Ville reads their month like anyone else.
 */
export function estPremierJour(resume: ResumeProgres): boolean {
  if (resume.premiere || resume.derniere) return false
  const e = resume.ensemble
  return e === null || e.prises + e.parties + e.debats === 0
}

/** The pace shown once on the page: the most recent one, from a take or a spoken scene. */
export function debitAffiche(resume: ResumeProgres): { valeur: number; quand: string } | null {
  if (resume.debit_recent) return resume.debit_recent
  const derniere = resume.derniere
  return derniere && derniere.debit !== null
    ? { valeur: derniere.debit, quand: derniere.enregistre_le }
    : null
}

/** The crutch-word card needs a take in the six weeks: a scene does not name its words. */
export function aDesPrisesRecentes(semaines: ResumeProgres['bequilles_semaines']): boolean {
  return semaines.some((s) => s.prises > 0)
}

/** One axis of Rebecca's grid: its mean share of the maximum this month and last month. */
export type AxeGrille = { cle: string; nom: string; mois: number | null; precedent: number | null }

export type SensAxe = 'hausse' | 'baisse' | 'stable' | 'nouveau'

export type LectureGrille = {
  /** `mois`: this month's takes; `moisDernier`: none this month yet, last month is shown. */
  periode: 'mois' | 'moisDernier'
  /** Every axis is new this month: the card says it once, no line says it again. */
  toutNouveau: boolean
  lignes: { cle: string; nom: string; valeur: number; sens: SensAxe | null; delta: number }[]
}

/**
 * What the grid card draws. An axis with no take this month is never shown as « stable » at last
 * month's value: either the month has scores and only its axes are drawn, or it has none yet and
 * the card shows last month for what it is.
 */
export function lireGrille(axes: readonly AxeGrille[]): LectureGrille | null {
  const duMois = axes.filter((a) => a.mois !== null)
  if (duMois.length > 0) {
    const lignes = duMois.map((a) => {
      const valeur = a.mois ?? 0
      const delta = a.precedent === null ? 0 : valeur - a.precedent
      const sens: SensAxe =
        a.precedent === null ? 'nouveau' : delta >= 2 ? 'hausse' : delta <= -2 ? 'baisse' : 'stable'
      return { cle: a.cle, nom: a.nom, valeur, sens, delta }
    })
    return { periode: 'mois', toutNouveau: lignes.every((l) => l.sens === 'nouveau'), lignes }
  }
  const passes = axes.filter((a) => a.precedent !== null)
  if (passes.length === 0) return null
  return {
    periode: 'moisDernier',
    toutNouveau: false,
    lignes: passes.map((a) => ({
      cle: a.cle,
      nom: a.nom,
      valeur: a.precedent ?? 0,
      sens: null,
      delta: 0,
    })),
  }
}

/** `avant` is null while every take sits in one week: there is no before to compare with yet. */
export type EvolutionAppui = { mot: string; avant: number | null; apres: number }

/**
 * The crutch words over the six weeks: for each of the three most used words, the average per
 * take in the first week that has takes and in the last one. "14 → 5" reads per take.
 */
export function evolutionAppuis(
  semaines: ResumeProgres['bequilles_semaines'],
  maximum = 3,
): EvolutionAppui[] {
  const avecPrises = semaines.filter((s) => s.prises > 0)
  if (avecPrises.length === 0) return []
  const premiere = avecPrises[0]!
  const derniere = avecPrises[avecPrises.length - 1]!
  const totaux = new Map<string, number>()
  for (const semaine of avecPrises) {
    for (const [mot, total] of Object.entries(semaine.par_type)) {
      totaux.set(mot, (totaux.get(mot) ?? 0) + total)
    }
  }
  const parPrise = (semaine: typeof premiere, mot: string) =>
    Math.round((semaine.par_type[mot] ?? 0) / semaine.prises)
  return [...totaux.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maximum)
    .map(([mot]) => ({
      mot,
      avant: premiere === derniere ? null : parPrise(premiere, mot),
      apres: parPrise(derniere, mot),
    }))
}

/** True when the person places fewer crutch words per take than at the start. */
export function moinsDAppuis(evolutions: readonly EvolutionAppui[]): boolean {
  if (evolutions.some((e) => e.avant === null)) return false
  const avant = evolutions.reduce((t, e) => t + (e.avant ?? 0), 0)
  const apres = evolutions.reduce((t, e) => t + e.apres, 0)
  return evolutions.length > 0 && apres < avant
}

export type ZoneDebit = 'pose' | 'zone' | 'presse'

/** The zone that carries is 130 to 150 words a minute (A6 says so to the person). */
export const DEBIT_ZONE_MIN = 130
export const DEBIT_ZONE_MAX = 150

export function zoneDebit(debit: number): ZoneDebit {
  if (debit < DEBIT_ZONE_MIN) return 'pose'
  if (debit > DEBIT_ZONE_MAX) return 'presse'
  return 'zone'
}

/** Where the marker sits on a bar from 80 to 200 words a minute, as a ratio 0..1. */
export function positionDebit(debit: number, min = 80, max = 200): number {
  return Math.min(1, Math.max(0, (debit - min) / (max - min)))
}

const INITIALES = ['D', 'L', 'M', 'M', 'J', 'V', 'S'] as const

/** "L" for a Monday: the initial of the day, from a YYYY-MM-DD string. */
export function initialeJour(jour: string): string {
  const date = new Date(`${jour}T12:00:00Z`)
  return INITIALES[date.getUTCDay()] ?? ''
}

/** "12 juin" for the first take's date; the last one reads through ilYA. */
export function dateCourte(iso: string): string {
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(date)
}

export function arrondir(valeur: number, decimales = 0): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimales }).format(valeur)
}
