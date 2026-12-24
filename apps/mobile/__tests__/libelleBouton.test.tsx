import { fireEvent, render } from '@testing-library/react-native'

import { Bouton } from '@/components/ui/Bouton'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// On 2026-12-24 « Commencer le débat » showed at a third of its size in the Arène: iOS had fitted
// the label to a width it no longer had and never grew it back. The button measures its label
// itself now: full size when it fits, shrunk just enough when it does not, never under 0.8.

/** The font size a text renders with, whatever depth its style array has. */
function tailleDe(element: { props: Record<string, unknown> }): number | undefined {
  const styles = [element.props['style']].flat(3) as Array<
    { fontSize?: number } | false | undefined
  >
  return styles.reduce<number | undefined>((t, s) => (s ? (s.fontSize ?? t) : t), undefined)
}

const disposition = (width: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width, height: 20 } },
})

async function rendre(libelle: string) {
  return render(
    <FournisseurTheme>
      <Bouton libelle={libelle} onPress={() => undefined} />
    </FournisseurTheme>,
  )
}

/** The room the label has (its box, the visible text's nearest layout handler) and its width
 * at full size (the hidden copy's own handler). */
async function mesurer(
  ecran: Awaited<ReturnType<typeof rendre>>,
  libelle: string,
  place: number,
  plein: number,
) {
  await fireEvent(ecran.getByText(libelle), 'layout', disposition(place))
  const copies = ecran.getAllByText(libelle, { includeHiddenElements: true })
  await fireEvent(copies[copies.length - 1]!, 'layout', disposition(plein))
}

it('keeps a label that fits at full size, and reads it once', async () => {
  const ecran = await rendre('Commencer le débat')
  await mesurer(ecran, 'Commencer le débat', 296, 170)
  expect(tailleDe(ecran.getByText('Commencer le débat'))).toBe(16)
  expect(ecran.getAllByText('Commencer le débat')).toHaveLength(1)
  expect(ecran.getAllByText('Commencer le débat', { includeHiddenElements: true })).toHaveLength(2)
})

it('shrinks a long label just enough, never under four fifths', async () => {
  const libelle = 'Un libellé beaucoup trop long pour ce bouton'
  const ecran = await rendre(libelle)
  await mesurer(ecran, libelle, 270, 300)
  expect(tailleDe(ecran.getByText(libelle))).toBeCloseTo(14.4)
  await mesurer(ecran, libelle, 270, 600)
  expect(tailleDe(ecran.getByText(libelle))).toBeCloseTo(12.8)
})
