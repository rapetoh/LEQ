import { act, fireEvent, render } from '@testing-library/react-native'
import { ActionSheetIOS, Alert, type AlertButton } from 'react-native'

import { FicheVoisin } from '@/components/ville/FicheVoisin'
import type { MaVille } from '@/services/ville/donnees'
import { bloquerJoueur, signalerJoueur, type VoisinVu } from '@/services/ville/quartier'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// A neighbour's house, read as the person reads it: who lives here said once, what they hold,
// the duel with them, and the menu that reports or blocks. A block closes the sheet; a failed
// one says so and keeps it open.

const mockPousser = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPousser }) }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))
jest.mock('@/services/supabase', () => ({ supabase: {}, useSession: jest.fn() }))
jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn() }))
let mockAnonyme = false
jest.mock('@/services/compte', () => ({
  useEstAnonyme: () => mockAnonyme,
  versCompte: (raison: string) => ({ pathname: '/accueil/compte', params: { raison } }),
}))
jest.mock('@/services/ville/quartier', () => ({
  ...jest.requireActual('@/services/ville/quartier'),
  bloquerJoueur: jest.fn(),
  signalerJoueur: jest.fn(),
  useMaMaison: jest.fn(() => ({ data: mockManque })),
}))
let mockManque: string | null = null

const bloquerMock = bloquerJoueur as unknown as jest.Mock
const signalerMock = signalerJoueur as unknown as jest.Mock

const NB = ' '

const VILLE = {
  lieux: [{ cle: 'tribunal', nom: 'Tribunal' }],
  carrieres: [
    {
      cle: 'avocat',
      nom: 'Avocat·e',
      lieu: 'tribunal',
      reputation: 0,
      rang: 1,
      rangs: [
        { rang: 1, titre_f: 'Stagiaire', titre_m: 'Stagiaire', seuil: 0 },
        { rang: 2, titre_f: 'Collaboratrice', titre_m: 'Collaborateur', seuil: 4 },
      ],
    },
  ],
} as unknown as MaVille

function voisin(extra: Partial<VoisinVu> = {}): VoisinVu {
  return {
    id: 'v1',
    prenom: 'Camille',
    adresse: 14,
    apparence: { peau: '#a0643f', cheveux: { style: 'afro', couleur: '#231c1a' }, tenue: 'pull' },
    accord: 'elle',
    carriere: { cle: 'avocat', rang: 2 },
    victoires: 12,
    competences: [
      { competence: 'Structure', points: 22 },
      { competence: 'Clarté', points: 11 },
      { competence: 'Voix', points: 4 },
    ],
    recentes: [
      {
        scenario_id: 's1',
        titre: 'Le témoin qui hésite',
        lieu: 'tribunal',
        rang: 3,
        joue_le: '2026-11-26T18:00:00Z',
      },
    ],
    duel_en_cours: null,
    ...extra,
  }
}

async function rendre(v: VoisinVu = voisin(), duels = true) {
  const onFermer = jest.fn()
  const ecran = await render(
    <FournisseurTheme>
      <FicheVoisin voisin={v} ville={VILLE} duels={duels} onFermer={onFermer} />
    </FournisseurTheme>,
  )
  return { ecran, onFermer }
}

/** Answers the next action sheet with the option of that label. */
function choisirDansLaFeuille(libelle: string) {
  jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementationOnce((o, rappel) => {
    rappel(o.options.indexOf(libelle))
  })
}

/** Presses the button of that label in the next alert. */
function confirmerAlerte(libelle: string) {
  jest.spyOn(Alert, 'alert').mockImplementationOnce((_t, _m, boutons?: AlertButton[]) => {
    boutons?.find((b) => b.text === libelle)?.onPress?.()
  })
}

beforeEach(() => {
  jest.restoreAllMocks()
  mockPousser.mockReset()
  mockAnonyme = false
  mockManque = null
  bloquerMock.mockReset()
  signalerMock.mockReset()
})

describe('the sheet of a house', () => {
  it('says who lives here once, what they hold and what they won', async () => {
    const { ecran } = await rendre()
    expect(ecran.getAllByText('Camille')).toHaveLength(1)
    expect(ecran.getByText(`4${NB}rue Victor-Hugo`)).toBeTruthy()
    expect(ecran.getByText('Collaboratrice')).toBeTruthy()
    expect(ecran.getByText('Tribunal · 12 scènes gagnées')).toBeTruthy()
    expect(ecran.getByText('Ses compétences')).toBeTruthy()
    expect(ecran.getByText('Structure')).toBeTruthy()
    expect(ecran.getByText('Voix')).toBeTruthy()
    // One win: the label says it in the singular.
    expect(ecran.getByText('Sa dernière victoire')).toBeTruthy()
    expect(ecran.getByText('Le témoin qui hésite')).toBeTruthy()
    expect(ecran.getByText('Tribunal · Difficile')).toBeTruthy()
  })

  it('names a player who shows no first name by the address alone, in their agreement', async () => {
    const { ecran } = await rendre(voisin({ prenom: null, accord: 'il' }))
    expect(ecran.getAllByText(`4${NB}rue Victor-Hugo`)).toHaveLength(1)
    expect(ecran.getByText('Collaborateur')).toBeTruthy()
  })

  it('says that someone is starting out, with no empty sections under it', async () => {
    const { ecran } = await rendre(
      voisin({ carriere: null, victoires: 0, competences: [], recentes: [] }),
    )
    expect(ecran.getByText('Débute dans la ville')).toBeTruthy()
    expect(ecran.queryByText('Ses compétences')).toBeNull()
    expect(ecran.queryByText('Sa dernière victoire')).toBeNull()
  })

  it('counts the scenes won when there is no title yet', async () => {
    const { ecran } = await rendre(voisin({ carriere: null, victoires: 1 }))
    expect(ecran.getByText('1 scène gagnée')).toBeTruthy()
    expect(ecran.queryByText('Débute dans la ville')).toBeNull()
  })
})

describe('the duel from a house', () => {
  it('opens a new duel with that player', async () => {
    const { ecran } = await rendre()
    await act(async () => fireEvent.press(ecran.getByText('Défier')))
    expect(mockPousser).toHaveBeenCalledWith({
      pathname: '/duel/nouveau',
      params: { adversaire: 'v1', nom: 'Camille' },
    })
    expect(ecran.queryByText('Voir le duel')).toBeNull()
  })

  it('tells a guest the duel needs an account, and leads there', async () => {
    mockAnonyme = true
    const { ecran } = await rendre()
    expect(ecran.getByText('Avec un compte')).toBeTruthy()
    await act(async () => fireEvent.press(ecran.getByText('Défier')))
    expect(mockPousser).toHaveBeenCalledWith({
      pathname: '/accueil/compte',
      params: { raison: 'duel' },
    })
  })

  it("says what the person's own house lacks before « Défier » can be tapped", async () => {
    mockManque = 'partie'
    const { ecran } = await rendre()
    expect(ecran.getByText('Termine ta première scène pour défier.')).toBeTruthy()
    await act(async () => fireEvent.press(ecran.getByText('Défier')))
    expect(mockPousser).not.toHaveBeenCalled()
  })

  it('leads a person whose house is hidden to the switch in Réglages', async () => {
    mockManque = 'cachee'
    const { ecran } = await rendre()
    await act(async () =>
      fireEvent.press(
        ecran.getByText(
          'Active «\u202fApparaître dans la ville\u202f» dans les Réglages pour défier.',
        ),
      ),
    )
    expect(mockPousser).toHaveBeenCalledWith('/reglages')
  })

  it('asks a guest for an account first, whatever the house lacks', async () => {
    mockAnonyme = true
    mockManque = 'partie'
    const { ecran } = await rendre()
    expect(ecran.getByText('Avec un compte')).toBeTruthy()
    expect(ecran.queryByText('Termine ta première scène pour défier.')).toBeNull()
  })

  it('goes to the duel already open instead of offering a second one', async () => {
    const { ecran } = await rendre(voisin({ duel_en_cours: 'd9' }))
    expect(ecran.queryByText('Défier')).toBeNull()
    await act(async () => fireEvent.press(ecran.getByText('Voir le duel')))
    expect(mockPousser).toHaveBeenCalledWith('/duel/d9')
  })

  it('offers no duel while duels are off', async () => {
    const { ecran } = await rendre(voisin({ duel_en_cours: 'd9' }), false)
    expect(ecran.queryByText('Défier')).toBeNull()
    expect(ecran.queryByText('Voir le duel')).toBeNull()
  })
})

describe('the menu of a house', () => {
  it('blocks after a confirmation, then closes the sheet', async () => {
    bloquerMock.mockResolvedValue(undefined)
    const { ecran, onFermer } = await rendre()
    choisirDansLaFeuille('Bloquer')
    confirmerAlerte('Bloquer')
    await act(async () => fireEvent.press(ecran.getByLabelText('Signaler ou bloquer')))
    expect(Alert.alert).toHaveBeenCalledWith(
      'Bloquer Camille ?',
      'Vous ne vous verrez plus dans la ville et ne pourrez plus vous défier.',
      expect.any(Array),
    )
    expect(bloquerMock).toHaveBeenCalledWith('v1', expect.anything())
    expect(onFermer).toHaveBeenCalled()
  })

  it('says before blocking that the duel open between them ends', async () => {
    const { ecran } = await rendre(voisin({ duel_en_cours: 'd9' }))
    choisirDansLaFeuille('Bloquer')
    jest.spyOn(Alert, 'alert').mockImplementationOnce(() => undefined)
    await act(async () => fireEvent.press(ecran.getByLabelText('Signaler ou bloquer')))
    expect(Alert.alert).toHaveBeenCalledWith(
      'Bloquer Camille\u202f?',
      "Vous ne vous verrez plus dans la ville et ne pourrez plus vous défier. Le duel en cours entre vous s'arrête.",
      expect.any(Array),
    )
    expect(bloquerMock).not.toHaveBeenCalled()
  })

  it('keeps the sheet open and says so when the block failed', async () => {
    bloquerMock.mockRejectedValue(new Error('network'))
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { ecran, onFermer } = await rendre()
    choisirDansLaFeuille('Bloquer')
    confirmerAlerte('Bloquer')
    await act(async () => fireEvent.press(ecran.getByLabelText('Signaler ou bloquer')))
    expect(onFermer).not.toHaveBeenCalled()
    expect(
      ecran.getByText("Le blocage n'a pas été enregistré. Vérifie ta connexion, puis réessaie."),
    ).toBeTruthy()
  })

  it('reports with a reason after a confirmation, then keeps only the block', async () => {
    signalerMock.mockResolvedValue(undefined)
    const { ecran } = await rendre()
    const feuille = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    choisirDansLaFeuille('Signaler')
    choisirDansLaFeuille('Harcèlement')
    confirmerAlerte('Signaler')
    await act(async () => fireEvent.press(ecran.getByLabelText('Signaler ou bloquer')))
    expect(feuille.mock.calls[1]?.[0].options).toEqual([
      'Prénom inapproprié',
      'Harcèlement',
      'Autre raison',
      'Annuler',
    ])
    expect(signalerMock).toHaveBeenCalledWith({ joueur: 'v1', motif: 'harcelement', detail: null })
    expect(ecran.getByText('Ton signalement est envoyé. Rebecca va le relire.')).toBeTruthy()

    feuille.mockImplementationOnce(() => undefined)
    await act(async () => fireEvent.press(ecran.getByLabelText('Signaler ou bloquer')))
    expect(feuille.mock.lastCall?.[0].options).toEqual(['Bloquer', 'Annuler'])
  })

  it('never offers to report a first name on a house that shows none', async () => {
    const { ecran } = await rendre(voisin({ prenom: null }))
    const feuille = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    choisirDansLaFeuille('Signaler')
    feuille.mockImplementationOnce(() => undefined)
    await act(async () => fireEvent.press(ecran.getByLabelText('Signaler ou bloquer')))
    expect(feuille.mock.calls[1]?.[0]).toMatchObject({
      title: 'Pourquoi signales-tu cette personne ?',
      options: ['Harcèlement', 'Autre raison', 'Annuler'],
    })
  })
})
