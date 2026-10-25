/**
 * Numbers as a French reader expects them (« 1 150 spectateurs », « 2,4 s »), through Intl under
 * fr-FR (docs/STRINGS.md). The thousands separator is the narrow no-break space, which the app's
 * Manrope carries since 2026-10-24 (assets/polices).
 */
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const unChiffre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

export function nombreEntier(valeur: number): string {
  return entier.format(valeur)
}

export function nombreDecimal(valeur: number): string {
  return unChiffre.format(valeur)
}
