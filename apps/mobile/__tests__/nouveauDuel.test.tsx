import { act, fireEvent, render } from '@testing-library/react-native'

import NouveauDuel from '@/app/duel/nouveau'
import { creerDuel, ErreurArene, messageRefus } from '@/services/arene'
import { defierJoueur, useVoisins, type VoisinVu } from '@/services/ville/quartier'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// C5 · A new duel. Without a name it is the invitation by link; from a neighbour's house it
// names who is challenged and goes straight to them through `defier_joueur`.

const NB = ' '

let mockParams: Record<string, string> = {}
const mockRemplacer = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: mockRemplacer }),
  useFocusEffect: jest.fn(),
}))
jest.mock('@/services/profil', () => ({ useProfil: () => ({ data: null }) }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/hooks/useEcranDevant', () => ({ useEcranDevant: () => () => true }))
jest.mock('@/services/usage', () => ({ compter: jest.fn() }))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
jest.mock('@/services/supabase', () => ({ supabase: {}, useSession: jest.fn() }))
jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn() }))
jest.mock('@/services/arene', () => ({
  ...jest.requireActual('@/services/arene'),
  creerDuel: jest.fn(),
  invaliderArene: jest.fn(),
}))
jest.mock('@/services/ville/quartier', () => ({
  ...jest.requireActual('@/services/ville/quartier'),
  useVoisins: jest.fn(),
  defierJoueur: jest.fn(),
}))

const useVoisinsMock = useVoisins as unknown as jest.Mock
const defierMock = defierJoueur as unknown as jest.Mock
const creerMock = creerDuel as unknown as jest.Mock

function voisin(extra: Partial<VoisinVu> = {}): VoisinVu {
  return {
    id: 'v1',
    prenom: 'Camille',
    adresse: 14,
    apparence: { peau: '#a0643f', cheveux: { style: 'afro', couleur: '#231c1a' }, tenue: 'pull' },
    accord: 'elle',
    carriere: null,
    victoires: 3,
    competences: [],
    recentes: [],
    duel_en_cours: null,
    ...extra,
  }
}

async function rendre(params: Record<string, string>, voisins: VoisinVu[] = []) {
  mockParams = params
  useVoisinsMock.mockReturnValue({ actif: true, voisins })
  return render(
    <FournisseurTheme>
      <NouveauDuel />
    </FournisseurTheme>,
  )
}

async function creer(ecran: Awaited<ReturnType<typeof rendre>>, sujet: string) {
  await act(async () => fireEvent.changeText(ecran.getByLabelText('Le sujet'), sujet))
  await act(async () => fireEvent.press(ecran.getByText('Créer le duel')))
}

beforeEach(() => {
  defierMock.mockReset()
  creerMock.mockReset()
  mockRemplacer.mockReset()
})

describe('a new duel', () => {
  it('is an invitation by link without an opponent', async () => {
    creerMock.mockResolvedValue({ id: 'd1' })
    const ecran = await rendre({})
    expect(ecran.getByText('Défier un ami')).toBeTruthy()
    await creer(ecran, '  Faut-il tout dire ?  ')
    expect(creerMock).toHaveBeenCalledWith('Faut-il tout dire ?')
    expect(defierMock).not.toHaveBeenCalled()
    expect(mockRemplacer).toHaveBeenCalledWith('/duel/d1')
  })

  it('names the player of the house and challenges them directly', async () => {
    defierMock.mockResolvedValue('d2')
    const ecran = await rendre({ adversaire: 'v1', nom: 'Camille' }, [voisin()])
    expect(ecran.getByText('Défier Camille')).toBeTruthy()
    await creer(ecran, 'Faut-il tout dire ?')
    expect(defierMock).toHaveBeenCalledWith('v1', 'Faut-il tout dire ?', expect.anything())
    expect(creerMock).not.toHaveBeenCalled()
    expect(mockRemplacer).toHaveBeenCalledWith('/duel/d2')
  })

  it('names a player who shows no first name by their house', async () => {
    const ecran = await rendre({ adversaire: 'v1', nom: `4${NB}rue Victor-Hugo` }, [
      voisin({ prenom: null }),
    ])
    expect(ecran.getByText(`Défier le 4${NB}rue Victor-Hugo`)).toBeTruthy()
  })

  it('keeps the name the house gave when the neighbourhood was read again meanwhile', async () => {
    const ecran = await rendre({ adversaire: 'v1', nom: 'Camille' }, [])
    expect(ecran.getByText('Défier Camille')).toBeTruthy()
  })

  it('says why the database refused, in the words of the duel', async () => {
    defierMock.mockRejectedValue(new ErreurArene(null, 'duel_en_cours'))
    const ecran = await rendre({ adversaire: 'v1', nom: 'Camille' }, [voisin()])
    await creer(ecran, 'Faut-il tout dire ?')
    expect(ecran.getByText('Un duel est déjà en cours entre vous.')).toBeTruthy()
    expect(mockRemplacer).not.toHaveBeenCalled()
  })
})

describe('the refusals of a duel from a house', () => {
  it('has a sentence for each a person can meet', () => {
    // The database's message is the code, as `defier_joueur` raises it.
    const lire = (code: string) => messageRefus(new ErreurArene(null, code))
    expect(lire('joueur_introuvable')).toBe("Cette personne n'est plus dans ta ville.")
    expect(lire('quartier_eteint')).toBe("Ce duel n'est plus possible pour le moment.")
    expect(lire('hors_du_quartier')).toBe(
      "Ta maison n'est pas encore dans la ville. Termine une scène et active «\u202fApparaître dans la ville\u202f» dans les Réglages.",
    )
    expect(messageRefus(new ErreurArene('duels_eteints', 'duels_eteints'))).toBe(
      'Les duels sont fermés pour le moment.',
    )
    expect(messageRefus(new ErreurArene('duel_sur_soi', 'duel_sur_soi'))).toBe(
      'Tu ne peux pas te défier toi-même.',
    )
    expect(lire('autre chose')).toBe("Ça n'a pas marché. Réessaie dans un instant.")
  })
})
