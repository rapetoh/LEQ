// What Rebecca types, as a French text the app shows. No I/O.
import { typographieVille } from '@leq/domaine'

/**
 * A text she typed, trimmed and with French typography: a narrow space before « ? ! ; », a
 * no-break space before « : », spaces inside « ». Her keyboard types a plain space, which
 * the phone is free to break: a question mark then starts the next line on its own. Only the
 * Ville content had it; the subjects, theses, défis, rewards, workshops, announcements and the
 * grid were saved as typed (found on 2026-12-15, five of the seven grid criteria). Never for a
 * link, a key or an email.
 */
export function texteFr(texte: string): string {
  return typographieVille(texte.trim())
}

/** The same, or null when nothing is left. */
export function texteFrOuNull(texte: string): string | null {
  const propre = texteFr(texte)
  return propre === '' ? null : propre
}
