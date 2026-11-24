// Pure model of a plan offered from the admin (« Les utilisateurs »): when an offer ends, which
// offer a person has now, the tiers that can be offered, and the plan a person keeps once the
// offer is removed. No I/O.

export const DUREES_OFFRE = ['un_mois', 'trois_mois', 'six_mois', 'un_an', 'sans_fin'] as const
export type DureeOffre = (typeof DUREES_OFFRE)[number]

const MOIS: Record<DureeOffre, number | null> = {
  un_mois: 1,
  trois_mois: 3,
  six_mois: 6,
  un_an: 12,
  sans_fin: null,
}

/**
 * When an offer made now ends: the same day so many months later (the month's last day when it
 * has fewer), at the end of that day, so « jusqu'au 24 février » includes the 24th. Null: no end.
 */
export function finOffre(duree: DureeOffre, maintenant: Date): Date | null {
  const mois = MOIS[duree]
  if (mois === null) return null
  const fin = new Date(maintenant.getFullYear(), maintenant.getMonth() + mois, 1, 23, 59, 59, 999)
  const dernierJour = new Date(fin.getFullYear(), fin.getMonth() + 1, 0).getDate()
  fin.setDate(Math.min(maintenant.getDate(), dernierJour))
  return fin
}

const jourMoisAnnee = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/**
 * A date as French writes it in a sentence, never cut across two lines: « 12 mars 2027 »,
 * « 1er mars 2027 ».
 */
export function dateLongue(date: Date): string {
  const texte = jourMoisAnnee.format(date).replace(/\s/g, ' ')
  return date.getDate() === 1 ? texte.replace(/^1(?=\s)/, '1er') : texte
}

export type LigneAbonnement = {
  utilisateur_id: string
  formule: string
  source: 'manuel' | 'revenuecat'
  actif_jusqu_a: string | null
}

export type FormuleOffrable = { cle: string; nom: string; ordre: number; actif: boolean }

const enCours = (ligne: LigneAbonnement, maintenant: Date) =>
  ligne.actif_jusqu_a === null || new Date(ligne.actif_jusqu_a) > maintenant

/** The offer a person has now, if any: an offer that has ended is none. */
export function offreDe(
  lignes: readonly LigneAbonnement[],
  utilisateur: string,
  maintenant: Date,
): { formule: string; jusquA: Date | null } | null {
  const offre = lignes.find(
    (l) => l.utilisateur_id === utilisateur && l.source === 'manuel' && enCours(l, maintenant),
  )
  if (!offre) return null
  return {
    formule: offre.formule,
    jusquA: offre.actif_jusqu_a === null ? null : new Date(offre.actif_jusqu_a),
  }
}

/** The tiers that can be offered: the active ones, in order, the free one (the first) aside. */
export function formulesAOffrir<F extends FormuleOffrable>(formules: readonly F[]): F[] {
  const actives = formules.filter((f) => f.actif).sort((a, b) => a.ordre - b.ordre)
  return actives.slice(1)
}

/**
 * The plan a person keeps once the offer is removed: the best store plan still in force, said
 * as such, or else the free tier.
 */
export function formuleApresRetrait<F extends FormuleOffrable>(
  lignes: readonly LigneAbonnement[],
  utilisateur: string,
  formules: readonly F[],
  maintenant: Date,
): { formule: F; parAbonnement: boolean } | null {
  const actives = formules.filter((f) => f.actif).sort((a, b) => a.ordre - b.ordre)
  const payees = lignes
    .filter(
      (l) => l.utilisateur_id === utilisateur && l.source !== 'manuel' && enCours(l, maintenant),
    )
    .map((l) => actives.find((f) => f.cle === l.formule))
    .filter((f): f is F => f !== undefined)
    .sort((a, b) => b.ordre - a.ordre)
  const gratuite = actives[0]
  const meilleure = payees[0]
  if (meilleure && meilleure !== gratuite) return { formule: meilleure, parAbonnement: true }
  return gratuite ? { formule: gratuite, parAbonnement: false } : null
}
