import { act, fireEvent, render } from '@testing-library/react-native'

import { CarteSceneDuJour } from '@/app/(onglets)/aujourdhui'
import { allerAOnglet } from '@/services/onglets'
import { useMaVille } from '@/services/ville/donnees'
import { VIGNETTE_VILLE, vignetteDuLieu } from '@/services/ville/vignettes'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// The hero of the home with La Ville: the day's scene in its place, one touch into it; the city
// when the day's spoken scenes are played or every open scene is won.

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useIsFocused: () => true,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/services/supabase', () => ({
  supabase: {},
  useSession: () => ({ session: null, pret: true, reessayer: jest.fn() }),
}))
jest.mock('@/services/actualisation', () => ({
  useActualisation: () => ({ enCours: false, actualiser: async () => undefined }),
}))
jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn(() => ({ data: undefined })) }))
jest.mock('@/services/ville/donnees', () => ({ useMaVille: jest.fn() }))
jest.mock('@/services/onglets', () => ({ allerAOnglet: jest.fn() }))

const useMaVilleMock = useMaVille as jest.Mock
const allerMock = allerAOnglet as jest.Mock

const VILLE = {
  lieux: [{ cle: 'tribunal', nom: 'Tribunal' }],
  activites: [{ id: 'a1', titre: 'Plaider', mecanique: 'plaider' }],
  voix_haute: { par_jour: 3, jouees: 0 },
  affaire_du_jour: {
    scenario_id: 's1',
    activite_id: 'a1',
    titre: 'La caution de Léo',
    accroche: 'La propriétaire garde 900 € pour repeindre un studio déjà usé.',
    lieu: 'tribunal',
  },
}

async function rendre() {
  return await render(
    <FournisseurTheme>
      <CarteSceneDuJour />
    </FournisseurTheme>,
  )
}

beforeEach(() => {
  mockPush.mockReset()
  allerMock.mockReset()
})

it('shows the scene in its place and opens it on a touch', async () => {
  useMaVilleMock.mockReturnValue({ isPending: false, data: VILLE })
  const ecran = await rendre()
  expect(ecran.getByText('Tribunal')).toBeTruthy()
  expect(ecran.getByText('La caution de Léo')).toBeTruthy()
  expect(ecran.getByText('Plaider · À voix haute')).toBeTruthy()
  await act(async () => fireEvent.press(ecran.getByText('Je me lance')))
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/ville/scene/[id]', params: { id: 's1' } })
})

const JUGER = { id: 'a1', titre: 'Juger', mecanique: 'juger' }
const sceneDeJuger = (parlee: boolean) => ({
  isPending: false,
  data: { ...VILLE, activites: [JUGER], affaire_du_jour: { ...VILLE.affaire_du_jour, parlee } },
})

it('says aloud a « Juger » scene that ends on a sentence said aloud', async () => {
  useMaVilleMock.mockReturnValue(sceneDeJuger(true))
  const ecran = await rendre()
  expect(ecran.getByText('Juger · À voix haute')).toBeTruthy()
})

it('says « Sans parler » only for a scene with no step said aloud', async () => {
  useMaVilleMock.mockReturnValue(sceneDeJuger(false))
  const ecran = await rendre()
  expect(ecran.getByText('Juger · Sans parler')).toBeTruthy()
})

it("opens the city once the day's spoken scenes are played", async () => {
  useMaVilleMock.mockReturnValue({
    isPending: false,
    data: { ...VILLE, voix_haute: { par_jour: 3, jouees: 3 } },
  })
  const ecran = await rendre()
  expect(ecran.queryByText('Je me lance')).toBeNull()
  await act(async () => fireEvent.press(ecran.getByText('Ouvrir la ville')))
  expect(allerMock).toHaveBeenCalledWith('ville')
  expect(mockPush).not.toHaveBeenCalled()
})

it('shows the whole city when every open scene is won', async () => {
  useMaVilleMock.mockReturnValue({ isPending: false, data: { ...VILLE, affaire_du_jour: null } })
  const ecran = await rendre()
  expect(ecran.getByText('Tu as gagné toutes les scènes ouvertes.')).toBeTruthy()
  await act(async () => fireEvent.press(ecran.getByText('Ouvrir la ville')))
  expect(allerMock).toHaveBeenCalledWith('ville')
})

it('has a picture for every place, the whole city for one Rebecca created', () => {
  for (const cle of ['tribunal', 'cafe', 'telephone', 'chez_toi', 'stade']) {
    expect(vignetteDuLieu(cle)).not.toBe(VIGNETTE_VILLE)
  }
  expect(vignetteDuLieu('lieu_cree_par_rebecca')).toBe(VIGNETTE_VILLE)
  expect(vignetteDuLieu(null)).toBe(VIGNETTE_VILLE)
})
