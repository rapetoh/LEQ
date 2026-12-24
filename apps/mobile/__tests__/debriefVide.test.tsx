import { render } from '@testing-library/react-native'

import Debrief from '@/app/face-a-face/[debatId]/debrief'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// E4 · A debate ended before anyone spoke. On 2026-12-24 its debrief offered « Relire le débat »,
// which opened on nothing. With no turn to read, there is no reread.

let mockTours: unknown[] = []

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({ debatId: 'd1' }),
  useFocusEffect: jest.fn(),
}))
jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mockTours, isSuccess: true }),
}))
jest.mock('@/services/debat', () => ({
  useDebat: () => ({
    isPending: false,
    isError: false,
    refetch: jest.fn(),
    data: {
      id: 'd1',
      these_texte: 'Le télétravail a tué la vie de bureau.',
      debrief: {
        provisoire: false,
        bilan: '',
        moments: [],
        moments_cites: [],
        axe: '',
        levier: null,
        verdict: null,
      },
    },
  }),
  chargerTranscription: jest.fn(),
  messageRefus: () => 'refus',
}))
jest.mock('@/services/profil', () => ({ useProfil: () => ({ data: null }) }))
jest.mock('@/services/photo', () => ({ urlAvatar: () => null }))
jest.mock('@/services/onglets', () => ({ allerAOnglet: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

async function rendre() {
  return render(
    <FournisseurTheme>
      <Debrief />
    </FournisseurTheme>,
  )
}

it('offers no reread of a debate where nobody spoke', async () => {
  mockTours = []
  const ecran = await rendre()
  expect(ecran.getByText('Le débat était trop court pour être analysé.')).toBeTruthy()
  expect(ecran.queryByText('Relire le débat')).toBeNull()
})

it('offers it as soon as there is a turn to read', async () => {
  mockTours = [{ numero: 1, locuteur: 'retor', texte: 'Le bureau nous manque.' }]
  const ecran = await rendre()
  expect(ecran.getByText('Relire le débat')).toBeTruthy()
})
