// Pure logic of the daily loop, shared by B1, B3 and H1 and covered by tests: what the
// step of the day means for the person, how a défi introduces itself, and where a node
// of the map leads. No React, no network.
import {
  NOMS_FORMAT,
  SousNotesSchema,
  type EtapeDuJour,
  type FormatDefi,
  type ResultatTentative,
} from '@leq/domaine'

import { t } from '@/i18n/fr'

export type EtatAujourdhui =
  /** A step waits; `rattrapage` says the short exercise comes first (X5). */
  | { etat: 'defi'; rattrapage: boolean }
  /** The day's step is done on the free rhythm (H5, H5b). */
  | { etat: 'limite_jour' }
  /** The tries on the current step are spent for today. */
  | { etat: 'limite_essais' }
  /** The path has no step yet (empty bank, or acte III before Rebecca's content). */
  | { etat: 'aucune_etape' }
  /** Every step is validated. */
  | { etat: 'parcours_termine' }

export function etatAujourdhui(jour: EtapeDuJour): EtatAujourdhui {
  const { rythme, etape } = jour
  if (!rythme.peut_enregistrer) {
    switch (rythme.raison) {
      case 'limite_jour':
        return { etat: 'limite_jour' }
      case 'limite_essais':
        return { etat: 'limite_essais' }
      case 'parcours_termine':
        return { etat: 'parcours_termine' }
      case 'aucune_etape':
      case 'ok':
        return { etat: 'aucune_etape' }
    }
  }
  if (!etape || !jour.defi || !jour.acte) return { etat: 'aucune_etape' }
  return { etat: 'defi', rattrapage: etape.rattrapage_propose }
}

const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'] as const

/** Acts are numbered I, II, III as in the mockup. Beyond ten, the digit is kept. */
export function chiffreRomain(n: number): string {
  return ROMAINS[n - 1] ?? String(n)
}

/**
 * An act's number is its place in the person's path. Its stored order is its identity in the
 * bank and keeps a gap when Rebecca deletes an act; nobody reading the map should see the gap.
 * Without the list of acts (still loading), the stored order is the best guess.
 */
export function numeroActe(actes: readonly { ordre: number }[] | undefined, ordre: number): number {
  if (!actes) return ordre
  const place = [...new Set(actes.map((a) => a.ordre))].sort((a, b) => a - b).indexOf(ordre)
  return place === -1 ? ordre : place + 1
}

/** "2 min" for 120 s, "3 min" for 170 s: the brief rounds up to whole minutes. */
export function minutesDe(secondes: number): number {
  return Math.max(1, Math.ceil(secondes / 60))
}

/** "Défi · 2 min", "Défi texte · 3 min", "Grand format · 5 min". */
export function surtitreFormat(format: FormatDefi, dureeMaxS: number): string {
  return `${NOMS_FORMAT[format]} · ${minutesDe(dureeMaxS)} min`
}

export type PositionDefi =
  | { genre: 'courante'; acte: string; titre: string; ordre: number; total: number }
  | { genre: 'derniere'; acte: string; titre: string }

/** The line under the title: "Acte II · Les crêtes du rythme · défi 3 sur 5", or the closing one. */
export function positionDefi(
  acte: { ordre: number; titre: string; sous_titre: string | null; numero?: number },
  ordre: number,
  total: number,
): PositionDefi {
  const base = {
    acte: chiffreRomain(acte.numero ?? acte.ordre),
    titre: acte.sous_titre ?? acte.titre,
  }
  if (total > 1 && ordre === total) return { genre: 'derniere', ...base }
  return { genre: 'courante', ...base, ordre, total }
}

/**
 * The day's rhythm, read from the number alone. It used to ask the tier as well and answer
 * « sans limite » for Complet whatever its number said; the tiers are rows now and a third one
 * would have fallen through to « plusieurs par jour » whatever Rebecca had set.
 */
export function rythmeDeFormule(
  limiteEtapes: number,
): 'unParJour' | 'sansLimite' | 'plusieursParJour' {
  if (limiteEtapes === 0) return 'sansLimite'
  if (limiteEtapes === 1) return 'unParJour'
  return 'plusieursParJour'
}

export type NoeudCarte = {
  statut: 'verrouillee' | 'disponible' | 'validee'
  rattrapage_propose: boolean
}

/** Where a tap on a node of the map goes: the brief, the remediation first, or nowhere. */
export function destinationNoeud(noeud: NoeudCarte): 'brief' | 'rattrapage' | 'aucune' {
  if (noeud.statut !== 'disponible') return 'aucune'
  return noeud.rattrapage_propose ? 'rattrapage' : 'brief'
}

/**
 * "il y a 3 semaines", "hier", "aujourd'hui": dates of past results. Written by hand from
 * fr.ts: Hermes on iOS has no Intl.RelativeTimeFormat, and the constructor threw on the Moi tab
 * of build 19 the moment a person with an analysed take opened it, which closed the app.
 */
export function ilYA(iso: string, maintenant: Date = new Date()): string {
  const instant = Date.parse(iso)
  if (!Number.isFinite(instant)) return ''
  const jours = Math.max(0, Math.round((maintenant.getTime() - instant) / 86_400_000))
  if (jours === 0) return t('temps.aujourdhui')
  if (jours === 1) return t('temps.hier')
  if (jours < 7) return t('temps.jours', { n: jours })
  if (jours < 30) {
    const semaines = Math.round(jours / 7)
    return semaines <= 1 ? t('temps.semaine') : t('temps.semaines', { n: semaines })
  }
  if (jours < 365) {
    const mois = Math.round(jours / 30)
    return mois <= 1 ? t('temps.mois') : t('temps.moisPlusieurs', { n: mois })
  }
  const ans = Math.round(jours / 365)
  return ans <= 1 ? t('temps.an') : t('temps.ans', { n: ans })
}

/** Counts of the map header: validated steps over all steps of the visible acts. */
export function compterReleves(actes: readonly { etapes: readonly { statut: string }[] }[]): {
  faits: number
  total: number
} {
  let faits = 0
  let total = 0
  for (const acte of actes) {
    for (const etape of acte.etapes) {
      total += 1
      if (etape.statut === 'validee') faits += 1
    }
  }
  return { faits, total }
}

/** What a note is out of. Null when there is no grid. */
export function noteMax(sousNotes: unknown, ecrit?: number | string | null): number | null {
  // What the note is out of, written by the worker with it (evaluations.note_max). The sum of the
  // axes is only for a note written before 2026-12-06: it equals 30 for six axes of five points,
  // and is wrong for any other grid.
  if (ecrit !== null && ecrit !== undefined && Number(ecrit) > 0) return Number(ecrit)
  const lues = SousNotesSchema.safeParse(sousNotes)
  if (!lues.success) return null
  const entrees = Object.values(lues.data)
  if (entrees.length === 0) return null
  return entrees.reduce((total, sousNote) => total + sousNote.max, 0)
}

export interface PriseDeResultat {
  id: string
  resultat: ResultatTentative | null
  etape: {
    ordre: number
    nb_etapes_acte: number
    tentative_validante_id: string | null
    acte: { statut: string }
  } | null
}

/** The act is closed by this take when it validated the act's last step (H3 instead of H2). */
export function fermeLActe(prise: PriseDeResultat): boolean {
  const etape = prise.etape
  if (!etape || prise.resultat !== 'etape_validee') return false
  return (
    etape.acte.statut === 'traverse' &&
    etape.tentative_validante_id === prise.id &&
    etape.ordre === etape.nb_etapes_acte
  )
}
