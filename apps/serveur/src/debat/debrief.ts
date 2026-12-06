// The note at the end of a face-à-face, checked before anyone reads it.
//
// The model writes it; this file decides what of it ships. Two things are never taken on trust.
// A quote has to be in the debate, word for word: a moment that quotes something nobody said is
// worse than no moment, because the person knows what they said. And every sentence the model
// writes goes through the shapes docs/STRINGS.md bans; the quotes are exempt, being the
// person's own words or Rétor's.
import type { Debrief, MomentDebrief, TourDebrief } from './fournisseurs.js'
import {
  contientFormuleInterdite,
  contientVocabulaireInterne,
  redresserApostrophes,
  typographier,
} from '../openai/client.js'

/** Below this many turns of the person, there is not enough said to name a winner. */
export const TOURS_MIN_VERDICT = 2

/** At most this many moments reach the screen. */
export const MOMENTS_MAX = 3

const GENRES = new Set(['force', 'a_reprendre'])
const VAINQUEURS = new Set(['personne', 'retor', 'egalite'])

/** What the model answers, before any check. */
export interface DebriefBrut {
  bilan?: unknown
  verdict?: { vainqueur?: unknown; raison?: unknown } | null
  moments?: Array<{
    genre?: unknown
    titre?: unknown
    tour?: unknown
    citation?: unknown
    explication?: unknown
  }>
  levier?: { titre?: unknown; conseil?: unknown } | null
}

/** Lowercase, no accents, no punctuation, single spaces: two spellings of one phrase meet. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’‘']/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** The quote without the guillemets or quotation marks the model sometimes wraps it in. */
export function nettoyerCitation(citation: string): string {
  return redresserApostrophes(citation.trim())
    .replace(/^[«"“\s  ]+/u, '')
    .replace(/[»"”\s  ]+$/u, '')
    .trim()
}

function contient(tour: TourDebrief, citation: string): boolean {
  // A cut quote ("Je ne dis pas… je dis") is fine as long as every piece is in the turn.
  const morceaux = citation
    .split(/\.\.\.|…|\[\s*\.\.\.\s*\]/u)
    .map(normaliser)
    .filter((morceau) => morceau !== '')
  if (morceaux.length === 0) return false
  const texte = normaliser(tour.texte)
  return morceaux.every((morceau) => texte.includes(morceau))
}

/**
 * The number of the turn the quote comes from: the one the model named when it is right, or the
 * one that really holds it, or null when no turn does.
 */
export function retrouverTour(
  citation: string,
  tours: readonly TourDebrief[],
  tourPropose: number | null,
): number | null {
  const propose = tours.find((tour) => tour.numero === tourPropose)
  if (propose && contient(propose, citation)) return propose.numero
  return tours.find((tour) => contient(tour, citation))?.numero ?? null
}

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? redresserApostrophes(valeur.trim()) : ''
}

/** A sentence the model wrote, set in the app's typography: no dash, no « ! », French spaces. */
function phrase(valeur: unknown): string {
  return typographier(texte(valeur))
}

/** Free of the shapes docs/STRINGS.md bans, of our own vocabulary and of « Je ». */
function propre(valeur: string): boolean {
  return valeur !== '' && !contientFormuleInterdite(valeur) && !contientVocabulaireInterne(valeur)
}

/** Every sentence of the answer the model wrote itself, quotes left out. */
function phrasesEcrites(brut: DebriefBrut): string[] {
  const phrases = [texte(brut.bilan), texte(brut.verdict?.raison)]
  for (const moment of brut.moments ?? []) {
    phrases.push(texte(moment.titre), texte(moment.explication))
  }
  phrases.push(texte(brut.levier?.titre), texte(brut.levier?.conseil))
  return phrases.filter((phrase) => phrase !== '')
}

/**
 * True when one of the model's own sentences, as written, carries a shape that must be rewritten
 * or a word of ours. A dash counts here: it is often where a contrastive pair hides.
 */
export function aReecrire(brut: DebriefBrut): boolean {
  return phrasesEcrites(brut).some(
    (p) => contientFormuleInterdite(p) || contientVocabulaireInterne(p),
  )
}

/**
 * Builds the note that ships. A moment whose quote is nowhere in the debate, or whose title or
 * explanation still carries a banned shape, is dropped. The verdict is dropped when the person
 * said too little for one to mean anything, and when its reason does not survive the checks:
 * a winner with no reason reads as arbitrary.
 */
export function assemblerDebrief(brut: DebriefBrut, tours: readonly TourDebrief[]): Debrief {
  const moments: MomentDebrief[] = []
  for (const moment of brut.moments ?? []) {
    if (moments.length >= MOMENTS_MAX) break
    const genre = typeof moment.genre === 'string' && GENRES.has(moment.genre) ? moment.genre : null
    const titre = phrase(moment.titre)
    const explication = phrase(moment.explication)
    // The quote stays as it was said: only its apostrophes are straightened.
    const citation = nettoyerCitation(texte(moment.citation))
    if (genre === null || !propre(titre) || !propre(explication) || citation === '') continue
    const tourPropose = typeof moment.tour === 'number' ? moment.tour : null
    const tour = retrouverTour(citation, tours, tourPropose)
    if (tour === null) continue
    moments.push({ genre: genre as MomentDebrief['genre'], titre, tour, citation, explication })
  }

  const toursPersonne = tours.filter(
    (tour) => tour.locuteur === 'utilisateur' && tour.texte.trim() !== '',
  ).length
  const vainqueur = brut.verdict?.vainqueur
  const raison = phrase(brut.verdict?.raison)
  const verdict =
    toursPersonne >= TOURS_MIN_VERDICT &&
    typeof vainqueur === 'string' &&
    VAINQUEURS.has(vainqueur) &&
    propre(raison)
      ? { vainqueur: vainqueur as NonNullable<Debrief['verdict']>['vainqueur'], raison }
      : null

  const titreLevier = phrase(brut.levier?.titre)
  const conseil = phrase(brut.levier?.conseil)
  // The thing to work on is what the person keeps from the note. It ships even when its
  // rewrite failed, as before: a missing levier costs more than an imperfect one. The
  // typography has already taken out a dash or an exclamation mark the rewrite left.
  const levier = titreLevier !== '' && conseil !== '' ? { titre: titreLevier, conseil } : null

  const bilan = phrase(brut.bilan)
  return {
    bilan: propre(bilan) ? bilan : '',
    verdict,
    moments,
    levier,
    provisoire: false,
  }
}

/**
 * The note as the row stores it. The moments and the levier are also written as the plain
 * sentences of the first shape (`moments`, `axe`), so a phone on a build that predates the
 * second one reads a plain note instead of failing on fields it does not know.
 */
export function versStockage(debrief: Debrief): Record<string, unknown> {
  return {
    bilan: debrief.bilan,
    verdict: debrief.verdict,
    moments: debrief.moments.map((moment) => moment.explication),
    moments_cites: debrief.moments,
    axe: debrief.levier?.conseil ?? '',
    levier: debrief.levier,
    provisoire: debrief.provisoire,
  }
}
