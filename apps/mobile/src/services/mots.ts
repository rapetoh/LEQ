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

/**
 * How far into a text the person has read, karaoke style: each word heard moves the position to
 * the matching word of the text, up to three words ahead (a skipped word stays unread).
 */
export function suivreLecture(texte: string, mots: readonly Mot[]): Lecture {
  const cible = normaliser(texte).split(' ').filter(Boolean)
  const lus = cible.map(() => false)
  let position = 0
  for (const mot of mots) {
    for (let k = 0; k < 4 && position + k < cible.length; k += 1) {
      if (memeMot(cible[position + k]!, mot.norme)) {
        lus[position + k] = true
        position += k + 1
        break
      }
    }
  }
  return { position, lus }
}

/** Syllables as spoken in French, near enough to measure a rate: vowel groups, the mute e off. */
export function syllabes(norme: string): number {
  // The u of « gue » and « que » is not a vowel: « collègues » has two syllables.
  const mot = norme.replace(/([gq])u(?=[eiéèêy])/g, '$1')
  const groupes = mot.match(/[aeiouyàâäéèêëîïôöùûüœæ]+/g)?.length ?? 0
  if (groupes <= 1) return Math.max(groupes, mot.length > 0 ? 1 : 0)
  return /[^aeiouyéèêë](e|es|ent)$/.test(mot) ? groupes - 1 : groupes
}
