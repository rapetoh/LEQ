import { renderHook } from '@testing-library/react-native'

import { t } from '@/i18n/fr'
import { useCorpsSansSujet } from '@/services/arene'
import { useDrapeaux } from '@/services/configuration'
import { useMaVille } from '@/services/ville/donnees'

// The line under « Pas de sujet cette semaine. »: the défi of the day while the défis exist, the
// scene of the day once La Ville replaced them, and nothing when there is no scene to point to.

jest.mock('@/services/supabase', () => ({ supabase: {}, useSession: jest.fn() }))
jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn() }))
jest.mock('@/services/ville/donnees', () => ({ useMaVille: jest.fn() }))

const useDrapeauxMock = useDrapeaux as unknown as jest.Mock
const useMaVilleMock = useMaVille as unknown as jest.Mock

const AFFAIRE = {
  scenario_id: 's1',
  activite_id: 'a1',
  titre: 'La pièce de Léa',
  accroche: null,
  lieu: 'cafe',
}

describe('la semaine sans sujet', () => {
  it('garde le défi du jour sans La Ville, sans rien demander à la ville', async () => {
    useDrapeauxMock.mockReturnValue({ data: { ville: false } })
    useMaVilleMock.mockReturnValue({ data: undefined })
    const { result } = await renderHook(() => useCorpsSansSujet())
    expect(result.current).toBe(t('arene.aucunSujetCorps'))
    expect(useMaVilleMock).toHaveBeenLastCalledWith(false)
  })

  it('montre la scène du jour avec La Ville', async () => {
    useDrapeauxMock.mockReturnValue({ data: { ville: true } })
    useMaVilleMock.mockReturnValue({ data: { affaire_du_jour: AFFAIRE } })
    const { result } = await renderHook(() => useCorpsSansSujet())
    expect(result.current).toBe(t('arene.aucunSujetCorpsVille'))
    expect(result.current).not.toMatch(/défi/i)
  })

  it("ne dit rien quand aucune scène n'attend", async () => {
    useDrapeauxMock.mockReturnValue({ data: { ville: true } })
    useMaVilleMock.mockReturnValue({ data: { affaire_du_jour: null } })
    const { result } = await renderHook(() => useCorpsSansSujet())
    expect(result.current).toBeNull()
  })
})
