// What a row of the journal says and where it leads, and how the rows fall into days. Pure,
// tested without React (__tests__/journalVue.test.ts).
import { formaterDureeLongue, type IssueJournal, type LigneJournal } from '@leq/domaine'

import { t, type CleTexte } from '@/i18n/fr'

import { nombreEntier } from './nombres'

const NIVEAUX: Record<number, CleTexte> = {
  1: 'ville.niveaux.n1',
  2: 'ville.niveaux.n2',
  3: 'ville.niveaux.n3',
  4: 'ville.niveaux.n4',
}

/** The défi, the scene, the thesis, the subject; the diagnostic has a name of its own. */
export function titreLigne(ligne: LigneJournal): string {
  const titre = ligne.titre?.trim()
  if (ligne.genre === 'diagnostic' || !titre) {
    switch (ligne.genre) {
      case 'diagnostic':
        return t('journal.genres.diagnostic')
      case 'partie':
        return t('journal.familles.ville')
      default:
        return t(`journal.genres.${ligne.genre}`)
    }
  }
  return titre
}

/** The one measure a row carries: the pace when there is one, the time spoken for a debate. */
function mesureCle(ligne: LigneJournal): string | null {
  if (ligne.genre === 'debat') {
    return ligne.duree_parole_s !== null && ligne.duree_parole_s > 0
      ? t('journal.parole', { duree: formaterDureeLongue(ligne.duree_parole_s) })
      : null
  }
  if (ligne.genre === 'partie' && ligne.parlee === false) return t('journal.sansParler')
  if (ligne.mots_par_minute !== null && ligne.mots_par_minute > 0) {
    return t('journal.motsParMinute', { n: nombreEntier(ligne.mots_par_minute) })
  }
  return null
}

/** « Tribunal · Moyen · 128 mots/min », « Poser sa voix · 138 mots/min », « Contre Bastien ». */
export function sousTitreLigne(ligne: LigneJournal): string {
  const morceaux: string[] = []
  const contexte = ligne.sous_titre?.trim() || null
  switch (ligne.genre) {
    case 'diagnostic':
      break
    case 'defi':
    case 'jeu':
      morceaux.push(contexte ?? t(`journal.genres.${ligne.genre}`))
      break
    case 'arene':
    case 'debat':
      morceaux.push(t(`journal.genres.${ligne.genre}`))
      break
    case 'partie': {
      if (contexte) morceaux.push(contexte)
      const niveau = ligne.rang !== null ? NIVEAUX[ligne.rang] : undefined
      if (niveau) morceaux.push(t(niveau))
      break
    }
    case 'duel':
      morceaux.push(contexte ? t('journal.contre', { nom: contexte }) : t('journal.genres.duel'))
      break
  }
  const mesure = mesureCle(ligne)
  if (mesure) morceaux.push(mesure)
  return morceaux.join(' · ')
}

export type TonIssue = 'succes' | 'attention' | 'neutre' | 'info'

const ISSUES: Record<IssueJournal, { cle: CleTexte; ton: TonIssue }> = {
  gagnee: { cle: 'journal.issues.gagnee', ton: 'succes' },
  reussie: { cle: 'journal.issues.reussie', ton: 'succes' },
  perdue: { cle: 'journal.issues.perdue', ton: 'attention' },
  manquee: { cle: 'journal.issues.manquee', ton: 'attention' },
  egalite: { cle: 'journal.issues.egalite', ton: 'neutre' },
  sans_verdict: { cle: 'journal.issues.sansVerdict', ton: 'neutre' },
  expiree: { cle: 'journal.issues.expiree', ton: 'neutre' },
  echec: { cle: 'journal.issues.echec', ton: 'neutre' },
  en_attente: { cle: 'journal.issues.enAttente', ton: 'info' },
  publiee: { cle: 'journal.issues.publiee', ton: 'info' },
}

/** The outcome as a chip, or nothing when the performance has none to show. */
export function puceIssue(issue: IssueJournal | null): { libelle: string; ton: TonIssue } | null {
  if (!issue) return null
  const { cle, ton } = ISSUES[issue]
  return { libelle: t(cle), ton }
}

/** Where a row opens its feedback. A take whose analysis failed opens the failure screen. */
export function routeLigne(ligne: Pick<LigneJournal, 'genre' | 'id' | 'statut'>): string {
  switch (ligne.genre) {
    case 'partie':
      return `/ville/partie/${ligne.id}`
    case 'debat':
      return `/face-a-face/${ligne.id}/debrief`
    case 'duel':
      return `/duel/${ligne.id}`
    default:
      return ligne.statut === 'abandon_technique' ? `/analyse/${ligne.id}` : `/retour/${ligne.id}`
  }
}

/** What VoiceOver reads for a row: what it is, its line, its outcome. */
export function libelleAccessible(ligne: LigneJournal): string {
  return [titreLigne(ligne), sousTitreLigne(ligne), puceIssue(ligne.issue)?.libelle]
    .filter(Boolean)
    .join(', ')
}

export type JourJournal = { cle: string; titre: string; lignes: LigneJournal[] }

function cleJour(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const j = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${j}`
}

const JOUR_MEME_ANNEE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const JOUR_AUTRE_ANNEE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** « Aujourd'hui », « Hier », « Lundi 10 novembre », « 3 novembre 2025 ». */
export function titreJour(quand: Date, maintenant: Date = new Date()): string {
  const jour = new Date(quand.getFullYear(), quand.getMonth(), quand.getDate())
  const aujourdhui = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate())
  const ecart = Math.round((aujourdhui.getTime() - jour.getTime()) / 86_400_000)
  if (ecart === 0) return t('journal.aujourdhui')
  if (ecart === 1) return t('journal.hier')
  const texte = (
    quand.getFullYear() === maintenant.getFullYear() ? JOUR_MEME_ANNEE : JOUR_AUTRE_ANNEE
  ).format(quand)
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}

/** The rows, newest first, in the days of the phone's calendar. */
export function grouperParJour(
  lignes: readonly LigneJournal[],
  maintenant: Date = new Date(),
): JourJournal[] {
  const jours: JourJournal[] = []
  for (const ligne of lignes) {
    const quand = new Date(ligne.quand)
    if (!Number.isFinite(quand.getTime())) continue
    const cle = cleJour(quand)
    const dernier = jours[jours.length - 1]
    if (dernier && dernier.cle === cle) dernier.lignes.push(ligne)
    else jours.push({ cle, titre: titreJour(quand, maintenant), lignes: [ligne] })
  }
  return jours
}

/** Where the next page starts: the last row read, kept to the microsecond the database wrote. */
export type CurseurJournal = { avant: string; avantId: string }

/** The cursor after a page, or nothing when the page was the last one. */
export function curseurApres(page: readonly LigneJournal[], limite: number): CurseurJournal | null {
  if (page.length < limite) return null
  const derniere = page[page.length - 1]
  return derniere ? { avant: derniere.quand, avantId: derniere.id } : null
}
