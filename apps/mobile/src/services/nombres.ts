/**
 * Numbers as a French reader expects them (« 1 150 spectateurs »). Intl gives the narrow no-break
 * space (U+202F) as the thousands separator, and Manrope, the app's typeface, has no glyph for it:
 * on iOS « 1 150 » was drawn « 1150 » in the semibold weight (2026-10-24, the goals of « En
 * direct »). The plain no-break space (U+00A0) is in the font and keeps the number on one line.
 */
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const unChiffre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

function lisible(texte: string): string {
  return texte.replace(/ /g, ' ')
}

export function nombreEntier(valeur: number): string {
  return lisible(entier.format(valeur))
}

export function nombreDecimal(valeur: number): string {
  return lisible(unChiffre.format(valeur))
}
