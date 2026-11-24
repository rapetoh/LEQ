/**
 * The words of a voice game, as the phone recognises them (modules/leq-ecoute): what was said
 * so far, the expressions to catch (« du coup », a word to place), the progress through a text
 * to read, and the speaking rate. Pure, like ecoute.ts: the native module only delivers texts.
 *
 * The recogniser revises its provisional text as the sentence goes (« en » becomes « en fait »),
 * so everything here is recomputed from the whole list of words, and an expression already seen
 * at the same moment is not counted twice.
 */
import type { TexteReconnu } from '../../modules/leq-ecoute'

export interface Mot {
  /** As recognised, with its punctuation. */
  brut: string
  /** Lower case, no punctuation, typographic apostrophe made straight. */
  norme: string
  debut: number
  fin: number
}

export function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^\p{L}\p{N}' -]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** A recognised piece can hold several words (« du coup » in one run): one Mot per word. */
function decouper(brut: string, debut: number, fin: number): Mot[] {
  const morceaux = normaliser(brut).split(' ').filter(Boolean)
  if (morceaux.length === 0) return []
  const pas = (fin - debut) / morceaux.length
  return morceaux.map((norme, i) => ({
    brut: i === 0 ? brut : norme,
    norme,
    debut: debut + i * pas,
    fin: debut + (i + 1) * pas,
  }))
}

/** The final words, then the provisional ones that follow them. */
export class SuiviMots {
  private definitifs: Mot[] = []
  private provisoires: Mot[] = []

  recevoir(texte: TexteReconnu): void {
    const mots = texte.mots.flatMap((m) => decouper(m.mot, m.debut, m.fin))
    if (texte.definitif) {
      this.definitifs = [...this.definitifs, ...mots]
      this.provisoires = []
    } else {
      this.provisoires = mots
    }
  }

  mots(): Mot[] {
    return [...this.definitifs, ...this.provisoires]
  }

  texte(): string {
    return this.mots()
      .map((m) => m.norme)
      .join(' ')
  }
}

export interface Occurrence {
  expression: string
  debut: number
  fin: number
}

/** Every place where one of the expressions is said, word for word. */
export function trouverExpressions(
  mots: readonly Mot[],
  expressions: readonly string[],
): Occurrence[] {
  const cibles = expressions.map((e) => ({ expression: e, normes: normaliser(e).split(' ') }))
  const trouvees: Occurrence[] = []
  for (let i = 0; i < mots.length; i += 1) {
    for (const { expression, normes } of cibles) {
      if (normes.every((n, k) => mots[i + k]?.norme === n)) {
        trouvees.push({
          expression,
          debut: mots[i]!.debut,
          fin: mots[i + normes.length - 1]!.fin,
        })
      }
    }
  }
  return trouvees
}

/**
 * Counts each expression once, whatever the revisions: an occurrence is new when no occurrence
 * of the same expression was already seen within 0.4 s of it.
 */
export class CompteurExpressions {
  private vues: Occurrence[] = []

  constructor(private readonly expressions: readonly string[]) {}

  /** The occurrences not seen before, in order. */
  examiner(mots: readonly Mot[]): Occurrence[] {
    const nouvelles: Occurrence[] = []
    for (const o of trouverExpressions(mots, this.expressions)) {
      const dejaVue = this.vues.some(
        (v) => v.expression === o.expression && Math.abs(v.debut - o.debut) < 0.4,
      )
      if (!dejaVue) {
        this.vues.push(o)
        nouvelles.push(o)
      }
    }
    return nouvelles
  }

  total(): number {
    return this.vues.length
  }
}

/** Two words are the same word when they match, or differ by one letter past four letters. */
function memeMot(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let ecarts = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1
      j += 1
      continue
    }
    ecarts += 1
    if (ecarts > 1) return false
    if (a.length > b.length) i += 1
    else if (b.length > a.length) j += 1
    else {
      i += 1
      j += 1
    }
  }
  return ecarts + (a.length - i) + (b.length - j) <= 1
}

export interface Lecture {
  /** Index of the next word to read in the text. */
  position: number
  /** The words of the text heard, by index. */
  lus: boolean[]
}

const UNITES = [
  'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze',
  'douze', 'treize', 'quatorze', 'quinze', 'seize',
]
const DIZAINES = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt']

function moinsDeCent(n: number): string[] {
  if (n <= 16) return [UNITES[n]!]
  if (n < 20) return [`dix-${UNITES[n - 10]}`]
  const d = Math.floor(n / 10)
  const u = n % 10
  // 70 to 79 and 90 to 99 count from soixante and quatre-vingt with ten to nineteen.
  const reste = d === 7 || d === 9 ? u + 10 : u
  const base = DIZAINES[d]!
  if (reste === 0) return [d === 8 ? 'quatre-vingts' : base]
  if (reste === 1 && d < 8) return [base, 'et', 'un']
  if (reste === 11 && d === 7) return [base, 'et', 'onze']
  return [`${base}-${moinsDeCent(reste)[0]}`]
}

/** A whole number as French words, one per spoken word (« 2015 » → deux mille quinze). */
export function nombreEnMots(n: number): string[] {
  if (!Number.isFinite(n) || n < 0 || n > 999_999) return [String(n)]
  if (n < 100) return moinsDeCent(n)
  if (n < 1000) {
    const c = Math.floor(n / 100)
    const r = n % 100
    const cents = c === 1 ? ['cent'] : [UNITES[c]!, r === 0 ? 'cents' : 'cent']
    return r === 0 ? cents : [...cents, ...moinsDeCent(r)]
  }
  const m = Math.floor(n / 1000)
  const r = n % 1000
  const milliers = m === 1 ? ['mille'] : [...nombreEnMots(m), 'mille']
  return r === 0 ? milliers : [...milliers, ...nombreEnMots(r)]
}

/**
 * A normalised word as it is spoken: digits become French words, « 6h30 » six heures trente,
 * « h » heures. So a text and what the recogniser writes compare the same way, whatever wrote
 * digits and whatever wrote words.
 */
export function motsDits(norme: string): string[] {
  const heure = /^(\d{1,2})h(\d{2})?$/.exec(norme)
  if (heure) {
    return [...nombreEnMots(Number(heure[1])), 'heures', ...(heure[2] ? nombreEnMots(Number(heure[2])) : [])]
  }
  if (/^\d+$/.test(norme)) return nombreEnMots(Number(norme))
  if (norme === 'h') return ['heures']
  return [norme]
}

/** A text's words for following a reading: normalised, numbers spelt out. */
export function motsALire(texte: string): string[] {
  return normaliser(texte).split(' ').filter(Boolean).flatMap(motsDits)
}

/** How far ahead two words heard in a row may take a reading that lost its place. */
const RATTRAPAGE = 40

/**
 * How far into a text the person has read, karaoke style: each word heard moves the position to
 * the matching word of the text, up to five words ahead (a skipped word stays unread). Numbers
 * match whether they were written or heard in digits or in words.
 *
 * When the recogniser missed or mangled more than five words in a row, the reading had lost its
 * place for good: Rebecca read a whole fable and the prompter stayed on its first word (« lu 0 »,
 * 2026-11-13). Two words heard in a row that match two words in a row further on (one of them of
 * four letters or more, so « de la » never moves it) put it back in place.
 */
export function suivreLecture(texte: string, mots: readonly Mot[]): Lecture {
  const cible = motsALire(texte)
  const lus = cible.map(() => false)
  let position = 0
  const dits = mots.flatMap((m) => motsDits(m.norme))
  dits.forEach((dit, n) => {
    for (let k = 0; k < 6 && position + k < cible.length; k += 1) {
      if (memeMot(cible[position + k]!, dit)) {
        lus[position + k] = true
        position += k + 1
        return
      }
    }
    const suivant = dits[n + 1]
    if (suivant === undefined || Math.max(dit.length, suivant.length) < 4) return
    const fin = Math.min(cible.length - 1, position + RATTRAPAGE)
    for (let j = position + 6; j < fin; j += 1) {
      if (memeMot(cible[j]!, dit) && memeMot(cible[j + 1]!, suivant)) {
        lus[j] = true
        position = j + 1
        return
      }
    }
  })
  return { position, lus }
}

/**
 * A reading followed over a whole step: never behind what was already reached. The recogniser
 * revises and sometimes drops what it heard; a word once read stays read.
 */
export function fusionnerLectures(avant: Lecture | null, maintenant: Lecture): Lecture {
  if (!avant || avant.lus.length !== maintenant.lus.length) return maintenant
  return {
    position: Math.max(avant.position, maintenant.position),
    lus: maintenant.lus.map((lu, i) => lu || avant.lus[i] === true),
  }
}

/** Syllables as spoken in French, near enough to measure a rate: vowel groups, the mute e off. */
export function syllabes(norme: string): number {
  // The u of « gue » and « que » is not a vowel: « collègues » has two syllables.
  const mot = norme.replace(/([gq])u(?=[eiéèêy])/g, '$1')
  const groupes = mot.match(/[aeiouyàâäéèêëîïôöùûüœæ]+/g)?.length ?? 0
  if (groupes <= 1) return Math.max(groupes, mot.length > 0 ? 1 : 0)
  return /[^aeiouyéèêë](e|es|ent)$/.test(mot) ? groupes - 1 : groupes
}
