import { act, fireEvent, render } from '@testing-library/react-native'

import Questions from '@/app/accueil/questions'
import { CLES, ecrireJson } from '@/services/stockage'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// A3: one touch per answer, the next question comes by itself; the chevron goes back with the
// answer kept; the last answer stores the three and opens the first take.

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}))
jest.mock('@/components/BarreEtat', () => ({ useBarreEtatClaire: () => undefined }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/services/stockage', () => ({
  ...jest.requireActual('@/services/stockage'),
  ecrireJson: jest.fn(async () => undefined),
}))
jest.mock('@/services/vibrations', () => ({ vibrerLeger: jest.fn() }))

const ecrireMock = ecrireJson as jest.Mock

async function rendre() {
  return await render(
    <FournisseurTheme>
      <Questions />
    </FournisseurTheme>,
  )
}

async function toucher(ecran: Awaited<ReturnType<typeof rendre>>, libelle: string) {
  await act(async () => fireEvent.press(ecran.getByText(libelle)))
  await act(async () => {
    jest.advanceTimersByTime(500)
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  mockPush.mockReset()
  ecrireMock.mockClear()
})
afterEach(() => jest.useRealTimers())

it('moves on by itself after each answer and opens the take after the third', async () => {
  const ecran = await rendre()
  await toucher(ecran, "Dans mes études, à l'oral")
  expect(ecran.getByText("Qu'est-ce qui te bloque le plus, quand il faut parler ?")).toBeTruthy()
  await toucher(ecran, 'Le regard des autres sur moi')
  expect(ecran.getByText("Qu'est-ce que tu veux améliorer en premier ?")).toBeTruthy()
  await toucher(ecran, 'Mon rythme et mes silences')
  expect(ecrireMock).toHaveBeenCalledWith(CLES.reponsesAccueil, {
    contexte: 'etudes',
    blocage: 'regard',
    objectif: 'rythme',
  })
  expect(mockPush).toHaveBeenCalledWith('/accueil/prise')
})

it('goes back one question with the answer kept', async () => {
  const ecran = await rendre()
  await toucher(ecran, 'Dans la vie de tous les jours')
  await act(async () => fireEvent.press(ecran.getByLabelText('Retour')))
  expect(ecran.getByText('Où prends-tu la parole, le plus souvent ?')).toBeTruthy()
  const choisi = ecran.getByRole('radio', { selected: true })
  expect(choisi).toBeTruthy()
  expect(mockPush).not.toHaveBeenCalled()
})
