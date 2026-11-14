// The written feedback of a take, checked before anyone reads it.
//
// The model writes it (openai/redacteur.ts); this file decides what of it ships, with the two
// rules of the face-à-face debrief (debat/debrief.ts). A quote has to be in the take, word for
// word: a feedback that quotes something the person never said is worse than none, because they
// know what they said. Its second comes from the word times, never from the model. And every
// sentence the model writes goes through the shapes docs/STRINGS.md bans; the quotes are exempt,
// being the person's own words.
//
// It also builds what the model reads: the transcript with a time at the start of each line and
// the held pauses between the lines, and the measures said in plain sentences with their times.
import {
  JeuSchema,
  lireTranscription,
  ReponsesJeuSchema,
  SEUIL_SILENCE_TENU_S,
  type MomentRetour,
  type MotLu,
  type RetourEcrit,
} from '@leq/domaine'
import type { Mesures, Transcription } from '../contrat.js'
import type { LigneSujetPrise, TypeTentative } from '../db.js'
import type { ConsommationTexte } from '../debat/consommation.js'
import { nettoyerCitation, normaliser } from '../debat/debrief.js'
import { contientFormuleInterdite, redresserApostrophes, typographier } from '../openai/client.js'

/** Below this many words there is nothing to quote and nothing to say: no call is made. */
export const MOTS_MIN_RETOUR_ECRIT = 15

/** At most this many moments of each kind reach the screen. */
export const MOMENTS_MAX = 2

/** A quote longer than this is a paragraph, not a moment. The model is asked for twenty. */
export const CITATION_MOTS_MAX = 30

/** What the take answered, when it answered something. Read from the défi, the duel, the week. */
export interface SujetPrise {
  titre: string | null
  consigne: string | null
  /** What the défi's brief promised the feedback would look at (« Le retour regardera : … »). */
  focus: string | null
  /** For a défi of format `texte`: what the person read aloud before answering it. */
  texteLu: string | null
  /** For a game played out loud: the rule, already written as a sentence for the model. */
  jeu: string | null
}

export interface ContexteRetour {
  type: TypeTentative
  transcription: Transcription
  mesures: Mesures
  sujet: SujetPrise | null
  /** What each call consumed, in the provider's units, so the cost of a take can be read. */
  surConsommation?: (partie: ConsommationTexte) => void
}

/** Writes the feedback of one take. Throws on a provider failure; the pipeline catches it. */
export interface Redacteur {
  readonly nom: string
  rediger(contexte: ContexteRetour): Promise<RetourEcrit | null>
}

/** What the model answers, before any check. */
export interface RetourBrut {
  bilan?: unknown
  forces?: Array<MomentBrut>
  a_reprendre?: Array<MomentBrut>
  levier?: { titre?: unknown; conseil?: unknown } | null
  focus?: unknown
}

interface MomentBrut {
  titre?: unknown
  citation?: unknown
  t?: unknown
  explication?: unknown
}

/** What the take answered, from the row `lireSujetDeTentative` reads. Null when nothing. */
export function sujetDepuisLigne(
  type: TypeTentative,
  ligne: LigneSujetPrise | null,
): SujetPrise | null {
  if (!ligne) return null
  const vide: SujetPrise = { titre: null, consigne: null, focus: null, texteLu: null, jeu: null }
  switch (type) {
    case 'etape':
      if (!ligne.titre) return null
      return {
        titre: ligne.titre,
        consigne: ligne.consigne,
        focus: ligne.focus?.trim() ? ligne.focus.trim() : null,
        texteLu: ligne.format === 'texte' ? ligne.texte_a_lire : null,
        jeu: ligne.format === 'jeu' ? regleDuJeu(ligne.jeu, ligne.reponses) : null,
      }
    case 'duel':
      return ligne.sujet_duel ? { ...vide, titre: ligne.sujet_duel } : null
    case 'arene':
      return ligne.sujet_arene
        ? { ...vide, titre: ligne.sujet_arene, consigne: ligne.consigne_arene }
        : null
    default:
      return null
  }
}

/** The rule of a game played out loud, with the subject that was drawn. */
function regleDuJeu(jeu: unknown, reponses: unknown): string | null {
  const lu = JeuSchema.safeParse(jeu)
  if (!lu.success) return null
  const envoyees = ReponsesJeuSchema.safeParse(reponses)
  const r = envoyees.success ? envoyees.data : null
  switch (lu.data.mecanique) {
    case 'sans_euh': {
      const sujet = lu.data.sujets[r?.mecanique === 'sans_euh' ? r.sujet : 0] ?? lu.data.sujets[0]
      return sujet ? `C'est un jeu : parler sur « ${sujet} » sans aucun mot béquille.` : null
    }
    case 'mots_imposes': {
      const serie =
        lu.data.series[r?.mecanique === 'mots_imposes' ? r.serie : 0] ?? lu.data.series[0]
      if (!serie) return null
      const [a, b, c] = serie.mots
      return `C'est un jeu : parler sur « ${serie.sujet} » en plaçant les trois mots « ${a} », « ${b} » et « ${c} ».`
    }
    default:
      return null
  }
}

/** True when the take holds enough words for a feedback to quote from. */
export function assezDeMotsPourRetour(transcription: Transcription): boolean {
  return transcription.mots.length >= MOTS_MIN_RETOUR_ECRIT
}

// ------------------------------------------------------------------------------------------
// The quotes
// ------------------------------------------------------------------------------------------

interface Jeton {
  jeton: string
  /** Index of the word it comes from in `lireTranscription`. */
  lu: number
}

function jetonsDe(lus: readonly MotLu[]): Jeton[] {
  return lus.flatMap((lu, i) =>
    normaliser(lu.texte)
      .split(' ')
      .filter((jeton) => jeton !== '')
      .map((jeton) => ({ jeton, lu: i })),
  )
}

/** Every position where `morceau` starts in `jetons`, from `depuis` on. */
function positions(morceau: readonly string[], jetons: readonly Jeton[], depuis = 0): number[] {
  const trouvees: number[] = []
  for (let i = depuis; i + morceau.length <= jetons.length; i += 1) {
    if (morceau.every((jeton, k) => jetons[i + k]?.jeton === jeton)) trouvees.push(i)
  }
  return trouvees
}

/** When the words from `lu` on were said: the first word with a time, or the last one before. */
function instantDe(lus: readonly MotLu[], lu: number): number | null {
  for (let i = lu; i < lus.length; i += 1) {
    const debut = lus[i]?.debut_s
    if (debut !== null && debut !== undefined) return debut
  }
  for (let i = lu - 1; i >= 0; i -= 1) {
    const fin = lus[i]?.fin_s
    if (fin !== null && fin !== undefined) return fin
  }
  return null
}

/** The words of the transcript between two positions, as the text writes them. */
function texteEntre(lus: readonly MotLu[], debut: number, fin: number): string {
  return lus
    .slice(debut, fin + 1)
    .map((lu) => lu.texte)
    .join(' ')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[\s,;:]+$/u, '')
}

/**
 * Finds a quote in the take. Answers the quote as the transcript writes it (the person's own
 * words, with the transcript's punctuation rather than the model's spelling) and the second it
 * starts at, or null when the words were never said. A quote cut with an ellipsis is fine as long
 * as every piece was said, in that order. When the words were said more than once, the moment
 * nearest the second the model named is the one kept.
 */
export function retrouverCitation(
  citation: string,
  transcription: Transcription,
  tPropose: number | null,
): { texte: string; t: number } | null {
  const morceaux = nettoyerCitation(citation)
    .split(/\.\.\.|…|\[\s*\.\.\.\s*\]/u)
    .map((morceau) =>
      normaliser(morceau)
        .split(' ')
        .filter((jeton) => jeton !== ''),
    )
    .filter((morceau) => morceau.length > 0)
  if (morceaux.length === 0) return null
  if (morceaux.reduce((total, morceau) => total + morceau.length, 0) > CITATION_MOTS_MAX) {
    return null
  }

  const lus = lireTranscription(transcription)
  const jetons = jetonsDe(lus)
  const premier = morceaux[0] as string[]
  let meilleur: { texte: string; t: number } | null = null
  for (const depart of positions(premier, jetons)) {
    const etendues: Array<[number, number]> = [[depart, depart + premier.length - 1]]
    let suite = depart + premier.length
    let complet = true
    for (const morceau of morceaux.slice(1)) {
      const position = positions(morceau, jetons, suite)[0]
      if (position === undefined) {
        complet = false
        break
      }
      etendues.push([position, position + morceau.length - 1])
      suite = position + morceau.length
    }
    if (!complet) continue
    const t = instantDe(lus, (jetons[depart] as Jeton).lu)
    if (t === null) continue
    const texte = etendues
      .map(([a, b]) => texteEntre(lus, (jetons[a] as Jeton).lu, (jetons[b] as Jeton).lu))
      .join(' … ')
    const candidat = { texte: redresserApostrophes(texte), t: Math.round(t * 100) / 100 }
    if (
      meilleur === null ||
      (tPropose !== null && Math.abs(candidat.t - tPropose) < Math.abs(meilleur.t - tPropose))
    ) {
      meilleur = candidat
    }
  }
  return meilleur
}

// ------------------------------------------------------------------------------------------
// The sentences the model wrote
// ------------------------------------------------------------------------------------------

/**
 * Words that only make sense to us. The person never asked for a transcript or a model: the
 * feedback talks about what they did, and the screen already says it comes from the analysis.
 */
const VOCABULAIRE_INTERNE =
  /\b(?:la transcription|transcrit|le modèle|l'IA|intelligence artificielle|l'application)\b|(?:^|[.?!]\s+)(?:Je|J'ai)\b/iu

/**
 * The French a person reads, set the way the app sets it: typography first (dashes, exclamation
 * marks, the spaces before « : » and around guillemets), then a no-break space between a number
 * and its unit.
 */
export function phrase(valeur: unknown): string {
  if (typeof valeur !== 'string') return ''
  return typographier(valeur)
    .replace(/(\d) (s|min|%|mots)(?=[\s.,;:)]|$)/gu, '$1\u00a0$2')
    .trim()
}

function propre(valeur: string): boolean {
  return valeur !== '' && !contientFormuleInterdite(valeur) && !VOCABULAIRE_INTERNE.test(valeur)
}

/** Every sentence of the answer the model wrote itself, quotes left out. */
function phrasesEcrites(brut: RetourBrut): string[] {
  const phrases = [phrase(brut.bilan), phrase(brut.focus)]
  for (const moment of [...(brut.forces ?? []), ...(brut.a_reprendre ?? [])]) {
    phrases.push(phrase(moment.titre), phrase(moment.explication))
  }
  phrases.push(phrase(brut.levier?.titre), phrase(brut.levier?.conseil))
  return phrases.filter((p) => p !== '')
}

/**
 * True when one of the model's own sentences carries a shape that typography cannot fix: a
 * contrastive pair, a « Voici », a conversational opener, our own vocabulary. Worth one rewrite.
 */
export function aReecrire(brut: RetourBrut): boolean {
  return phrasesEcrites(brut).some((p) => !propre(p))
}

function moments(
  liste: readonly MomentBrut[] | undefined,
  transcription: Transcription,
  dejaCitees: Set<string>,
): MomentRetour[] {
  const gardes: MomentRetour[] = []
  for (const moment of liste ?? []) {
    if (gardes.length >= MOMENTS_MAX) break
    const titre = phrase(moment.titre).replace(/\.$/u, '')
    const explication = phrase(moment.explication)
    if (!propre(titre) || !propre(explication)) continue
    if (typeof moment.citation !== 'string') continue
    const tPropose = typeof moment.t === 'number' && Number.isFinite(moment.t) ? moment.t : null
    const citation = retrouverCitation(moment.citation, transcription, tPropose)
    if (citation === null) continue
    const cle = normaliser(citation.texte)
    if (dejaCitees.has(cle)) continue
    dejaCitees.add(cle)
    gardes.push({ titre, citation: citation.texte, t: citation.t, explication })
  }
  return gardes
}

/**
 * Builds the feedback that ships. A moment whose quote is nowhere in the take, or whose title or
 * explanation still carries a banned shape, is dropped; the same words are never quoted twice.
 * The levier ships even when its rewrite failed, as the debrief's does: a missing next step
 * costs more than an imperfect one. Null when nothing survived.
 */
export function assemblerRetour(
  brut: RetourBrut,
  contexte: { transcription: Transcription; focusAttendu: boolean },
  provenance: { modele: string; genereLe: Date },
): RetourEcrit | null {
  const dejaCitees = new Set<string>()
  const forces = moments(brut.forces, contexte.transcription, dejaCitees)
  const aReprendre = moments(brut.a_reprendre, contexte.transcription, dejaCitees)
  const titreLevier = phrase(brut.levier?.titre).replace(/\.$/u, '')
  const conseil = phrase(brut.levier?.conseil)
  const levier = titreLevier !== '' && conseil !== '' ? { titre: titreLevier, conseil } : null
  const bilan = phrase(brut.bilan)
  const focus = contexte.focusAttendu ? phrase(brut.focus) : ''

  const retour: RetourEcrit = {
    version: 1,
    bilan: propre(bilan) ? bilan : '',
    forces,
    a_reprendre: aReprendre,
    levier,
    ...(propre(focus) ? { focus } : {}),
    modele: provenance.modele,
    genere_le: provenance.genereLe.toISOString(),
  }
  const vide =
    retour.bilan === '' &&
    forces.length === 0 &&
    aReprendre.length === 0 &&
    levier === null &&
    retour.focus === undefined
  return vide ? null : retour
}

// ------------------------------------------------------------------------------------------
// What the model reads
// ------------------------------------------------------------------------------------------

/** « 12,4 » : a French decimal for the sentences the model reads. */
function nombre(valeur: number, decimales = 1): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimales }).format(valeur)
}

/** « [12.4] » : a time marker the model copies into `t`, so a JSON number. */
function repere(secondes: number): string {
  return (Math.round(secondes * 10) / 10).toFixed(1)
}

const FIN_DE_PHRASE = /[.!?…]["»)]*$/u
/** A line ends with a sentence once it has this many words, so short sentences share a line. */
const MOTS_AVANT_FIN_DE_LIGNE = 12
/**
 * Past this, a sentence that never ends (a take Whisper left unpunctuated) is cut anyway, and the
 * line that carries on opens with « … ». A line used to be cut at 24 words wherever it fell, and
 * the model read « …des trois problèmes qui » then « [29.8] bloquent. » as a pause in the middle
 * of a sentence that had none (2026-11-14).
 */
const MOTS_MAX_PAR_LIGNE = 60

/**
 * The transcript as the model reads it: one line per stretch of speech, each starting with the
 * second its first word was said, and every pause of at least a second on its own line between
 * the two stretches it separates. A line ends where a sentence ends, never in the middle of one
 * unless the sentence is far too long. The quotes it gives back are checked against the words,
 * and their times are read on the words, so the markers only have to be close.
 */
export function transcriptionHorodatee(transcription: Transcription, mesures: Mesures): string {
  const lus = lireTranscription(transcription)
  const silences = mesures.silences.positions
    .filter((silence) => silence.duree_s >= SEUIL_SILENCE_TENU_S)
    .slice()
    .sort((a, b) => a.debut_s - b.debut_s)
  const lignes: string[] = []
  let courante: string[] = []
  let debut: number | null = null
  let suite = false
  const fermer = () => {
    if (courante.length > 0) {
      lignes.push(`[${repere(debut ?? 0)}] ${suite ? '… ' : ''}${courante.join(' ')}`)
    }
    courante = []
    debut = null
    suite = false
  }
  let s = 0
  for (const lu of lus) {
    if (lu.debut_s !== null) {
      while (s < silences.length) {
        const silence = silences[s] as { debut_s: number; duree_s: number }
        if (silence.debut_s + silence.duree_s > lu.debut_s + 0.002) break
        fermer()
        lignes.push(`[silence de ${nombre(silence.duree_s)} s]`)
        s += 1
      }
      debut ??= lu.debut_s
    }
    courante.push(lu.texte)
    if (courante.length >= MOTS_AVANT_FIN_DE_LIGNE && FIN_DE_PHRASE.test(lu.texte)) {
      fermer()
    } else if (courante.length >= MOTS_MAX_PAR_LIGNE) {
      fermer()
      suite = true
    }
  }
  fermer()
  return lignes.join('\n')
}

const PLACE_SILENCE: Record<Mesures['silences']['positions'][number]['place'], string> = {
  debut: 'avant le premier mot',
  fin_de_phrase: 'entre deux phrases',
  milieu_de_phrase: "au milieu d'une phrase",
}

/** At most this many times listed for one measure: enough to point at moments, bounded. */
const INSTANTS_MAX = 25

function instants(valeurs: readonly number[]): string {
  const liste = valeurs.slice(0, INSTANTS_MAX).map((v) => `${nombre(v)} s`)
  const reste = valeurs.length - INSTANTS_MAX
  // A semicolon between the times: « 9,3 s, 9,7 s » reads as four numbers.
  return reste > 0 ? `${liste.join(' ; ')} ; et ${reste} autres` : liste.join(' ; ')
}

/** What the analysis measured, in plain sentences with their times, for the model to point at. */
export function resumerMesures(mesures: Mesures): string {
  const lignes: string[] = [
    `Durée de la prise : ${nombre(mesures.duree_totale_s)} s, dont ${nombre(mesures.duree_parole_s)} s de parole.`,
  ]
  if (mesures.temps_avant_demarrage_s !== null) {
    lignes.push(`Silence avant le premier mot : ${nombre(mesures.temps_avant_demarrage_s)} s.`)
  }
  const debit = mesures.debit
  if (debit.mots_par_minute !== null) {
    let ligne = `Débit moyen : ${Math.round(debit.mots_par_minute)} mots par minute.`
    if (debit.fenetres.length >= 2) {
      ligne += ` Par tranche de dix secondes : ${debit.fenetres
        .slice(0, INSTANTS_MAX)
        .map((f) => `${Math.round(f.mots_par_minute)} à partir de ${nombre(f.debut_s)} s`)
        .join(' ; ')}.`
    }
    lignes.push(ligne)
  }
  const bequilles = mesures.mots_bequilles
  if (bequilles.total === 0) {
    lignes.push('Mots béquilles : aucun.')
  } else {
    const parType = Object.entries(bequilles.par_type)
      .sort((a, b) => b[1] - a[1])
      .map(([mot, fois]) => `« ${mot} » ${fois} fois`)
      .join(', ')
    lignes.push(
      `Mots béquilles : ${bequilles.total} (${parType}), à ${instants(bequilles.occurrences.map((o) => o.debut_s))}.`,
    )
  }
  const tenus = mesures.silences.positions.filter((p) => p.duree_s >= SEUIL_SILENCE_TENU_S)
  if (tenus.length === 0) {
    lignes.push("Silences d'une seconde ou plus : aucun.")
  } else {
    // Where each pause falls is the engine's `place`, read on Whisper's punctuated text since
    // 2026-11-12. Said for each one, because a model left to guess treats every pause as a fault
    // and told a person to cut the pauses she held between her sentences (2026-11-14).
    lignes.push(
      `Silences d'une seconde ou plus : ${tenus.length} (${tenus
        .slice(0, INSTANTS_MAX)
        .map((p) => `${nombre(p.duree_s)} s à ${nombre(p.debut_s)} s, ${PLACE_SILENCE[p.place]}`)
        .join(' ; ')}).`,
    )
  }
  if (mesures.repetitions.occurrences.length > 0) {
    lignes.push(
      `Mots répétés aussitôt : ${mesures.repetitions.occurrences
        .slice(0, INSTANTS_MAX)
        .map((o) => `« ${o.texte} » à ${nombre(o.debut_s)} s`)
        .join(' ; ')}.`,
    )
  }
  if (mesures.souffle.longueur_max_s !== null) {
    lignes.push(`Plus long passage sans pause : ${nombre(mesures.souffle.longueur_max_s)} s.`)
  }
  if (mesures.volume.ratio_chutes !== null && mesures.phrases.nombre > 0) {
    lignes.push(
      `Fins de phrase dites nettement moins fort que le reste de la phrase : ${mesures.volume.chutes_fin_phrase} sur ${mesures.phrases.nombre}.`,
    )
  }
  return lignes.map((ligne) => `- ${ligne}`).join('\n')
}

/** What the take was for, said to the model. */
export function decrireSujet(type: TypeTentative, sujet: SujetPrise | null): string {
  const lignes: string[] = []
  switch (type) {
    case 'diagnostic':
      lignes.push(
        "Prise de départ : la toute première prise de la personne, un récit libre sur la dernière fois où elle a dû parler devant d'autres.",
      )
      break
    case 'etape':
      lignes.push(
        sujet?.titre ? `Défi du jour : « ${sujet.titre} ».` : 'Défi du jour de son parcours.',
      )
      break
    case 'arene':
      lignes.push(
        "Prise pour l'Arène : d'autres personnes l'écouteront sur le même sujet et voteront pour celle qu'elles préfèrent.",
      )
      if (sujet?.titre) lignes.push(`Sujet de la semaine : « ${sujet.titre} ».`)
      break
    case 'duel':
      lignes.push(
        'Réponse à un duel : une autre personne parle sur le même sujet, et les deux prises seront comparées.',
      )
      if (sujet?.titre) lignes.push(`Sujet du duel : « ${sujet.titre} ».`)
      break
  }
  if (sujet?.consigne) lignes.push(`Consigne qu'elle a reçue : « ${sujet.consigne} »`)
  if (sujet?.jeu) lignes.push(sujet.jeu)
  if (sujet?.texteLu) {
    lignes.push(
      `Au début de la prise, elle lit ce texte à voix haute, puis elle dit ce qu'elle en pense : « ${sujet.texteLu} ». Ne cite pas le texte lu comme si c'étaient ses idées ; juge surtout ce qu'elle dit après l'avoir lu.`,
    )
  }
  if (sujet?.focus) {
    lignes.push(`Le défi lui annonçait que le retour regarderait : ${sujet.focus}.`)
  }
  return lignes.join('\n')
}
