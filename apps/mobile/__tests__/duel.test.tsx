import type { DuelVue } from '@leq/domaine'
import { act, fireEvent, render } from '@testing-library/react-native'

import EcranDuel from '@/app/duel/[id]/index'
import { creerDuel, useMesDuels } from '@/services/arene'
import { defierJoueur } from '@/services/ville/quartier'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// C6 · What a person reads on a duel, state by state. The screen went wrong twice: it offered
// « Écouter sa réponse » on a take the storage refused, and it never said that the other answer
// opens once yours is in. Both are read here.

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }))
const mockRemplacer = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'd1' }),
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: mockRemplacer }),
  useFocusEffect: (effet: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react')
    useEffect(effet, [effet])
  },
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/services/actualisation', () => ({
  useActualisation: () => ({ enCours: false, actualiser: async () => undefined }),
}))
jest.mock('@/services/lecture', () => ({
  lecteur: { jouer: jest.fn(), arreter: jest.fn() },
  urlSignee: jest.fn(),
}))
jest.mock('@/services/photo', () => ({ urlAvatar: () => null }))
jest.mock('@/services/profil', () => ({
  useProfil: () => ({ data: { prenom: 'Roch', avatar_chemin: null, publier_sous_prenom: false } }),
}))
jest.mock('@/services/usage', () => ({ compter: jest.fn() }))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
jest.mock('@/services/arene', () => ({
  useMesDuels: jest.fn(),
  creerDuel: jest.fn(),
  invaliderArene: jest.fn(),
  messageRefus: () => 'refus',
}))
jest.mock('@/services/ville/quartier', () => ({ defierJoueur: jest.fn() }))
jest.mock('@/services/supabase', () => ({ supabase: {}, useSession: jest.fn() }))
jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn() }))

const useMesDuelsMock = useMesDuels as unknown as jest.Mock
const defierMock = defierJoueur as unknown as jest.Mock
const creerMock = creerDuel as unknown as jest.Mock

/** A player of the person's city, the other side of a duel from their house. */
const VOISIN = '00000000-0000-4000-8000-0000000000aa'

function cote(a_parle: boolean, extra: Partial<DuelVue['moi']> = {}): DuelVue['moi'] {
  return {
    a_parle,
    prise_id: a_parle ? 'p' : null,
    chemin_audio: null,
    retenue: false,
    duree_s: a_parle ? 69 : null,
    mesures: null,
    ...extra,
  }
}

async function rendre(duel: Partial<DuelVue> = {}) {
  useMesDuelsMock.mockReturnValue({
    data: [
      {
        id: 'd1',
        sujet: 'Est-ce que le silence est une réponse ?',
        statut: 'ouvert',
        verdict: null,
        echeance: new Date(Date.now() + 41.5 * 3_600_000).toISOString(),
        cree_le: new Date().toISOString(),
        clos_le: null,
        duree_max_s: 90,
        origine: 'lien',
        role: 'inviteur',
        jeton: 'abc',
        adversaire: { prenom: 'Rebecca', avatar: null, id: null, adresse: null },
        moi: cote(false),
        lui: cote(false),
        ...duel,
      },
    ],
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  })
  return render(
    <FournisseurTheme>
      <EcranDuel />
    </FournisseurTheme>,
  )
}

describe('le duel, écran par état', () => {
  it('names the empty seat and offers the invitation while nobody has joined', async () => {
    const ecran = await rendre({ adversaire: null })
    expect(ecran.getAllByText('Place libre').length).toBeGreaterThan(0)
    expect(ecran.getByText('La personne invitée peut répondre sans installer LEQ.')).toBeTruthy()
    expect(ecran.getByText("Envoyer l'invitation")).toBeTruthy()
  })

  it('closes the other answer until mine is in, on the control itself', async () => {
    const ecran = await rendre({ lui: cote(true, { chemin_audio: null }) })
    expect(ecran.getByText('Après ta réponse')).toBeTruthy()
    expect(ecran.queryByText('Écouter sa réponse')).toBeNull()
    expect(ecran.getByText('À toi de répondre')).toBeTruthy()
    expect(ecran.getByText('Tu entendras la réponse de Rebecca après la tienne.')).toBeTruthy()
  })

  it('says the wait, and its deadline, once I have answered alone', async () => {
    const ecran = await rendre({ moi: cote(true, { chemin_audio: 'a/1.m4a' }) })
    expect(ecran.getByText('Le verdict arrive dès que Rebecca aura répondu.')).toBeTruthy()
    expect(ecran.getByText('41 h restantes')).toBeTruthy()
    expect(ecran.getByText('Écouter ma réponse')).toBeTruthy()
    expect(ecran.queryByText('Écouter sa réponse')).toBeNull()
  })

  it('plays both answers once the duel is closed, and reads the measures side by side', async () => {
    const ecran = await rendre({
      statut: 'clos',
      verdict: 'inviteur',
      clos_le: new Date().toISOString(),
      moi: cote(true, {
        chemin_audio: 'a/1.m4a',
        mesures: { mots_par_minute: 76, bequilles: 2, silences_tenus: 4 },
      }),
      lui: cote(true, {
        chemin_audio: 'b/2.m4a',
        mesures: { mots_par_minute: 124, bequilles: 1, silences_tenus: 7 },
      }),
    })
    expect(ecran.getByText('Écouter ma réponse')).toBeTruthy()
    expect(ecran.getByText('Écouter sa réponse')).toBeTruthy()
    expect(ecran.getByText('Tu gagnes.')).toBeTruthy()
    expect(ecran.getByText('Vainqueur')).toBeTruthy()
    // The subject's card wears the end state; the seats say who faced whom.
    expect(ecran.getByText('Terminé')).toBeTruthy()
    expect(ecran.getAllByText('Rebecca').length).toBeGreaterThan(0)
    // The two sides are named once, in the legend; never as a column header over the numbers.
    expect(ecran.getByText('Les mesures')).toBeTruthy()
    expect(ecran.getByText('76')).toBeTruthy()
    expect(ecran.getByText('124')).toBeTruthy()
    expect(ecran.getByText('mots/min')).toBeTruthy()
  })

  it('shows no player for a take nobody may play any more, and says nothing about it', async () => {
    const ecran = await rendre({
      statut: 'clos',
      verdict: 'sans_verdict',
      clos_le: new Date().toISOString(),
      moi: cote(true, { chemin_audio: 'a/1.m4a' }),
      lui: cote(true, { chemin_audio: null, retenue: true }),
    })
    expect(ecran.queryByText(/plus disponible/)).toBeNull()
    expect(ecran.queryByText('Écouter sa réponse')).toBeNull()
    expect(ecran.getByText('Écouter ma réponse')).toBeTruthy()
  })

  it('says there is no winner, explains nothing about the grid, and invents no verdict', async () => {
    const ecran = await rendre({
      statut: 'clos',
      verdict: 'sans_verdict',
      clos_le: new Date().toISOString(),
      moi: cote(true, { chemin_audio: 'a/1.m4a' }),
      lui: cote(true, { chemin_audio: 'b/2.m4a' }),
    })
    expect(ecran.getByText('Sans verdict')).toBeTruthy()
    expect(ecran.getByText('Écoute les deux réponses pour comparer.')).toBeTruthy()
    expect(ecran.queryByText(/grille/i)).toBeNull()
    expect(ecran.queryByText('Vainqueur')).toBeNull()
    expect(ecran.queryByText('Tu gagnes.')).toBeNull()
  })

  it('says who stayed silent when the duel expired, once, and offers to play it again', async () => {
    const ecran = await rendre({
      statut: 'expire',
      clos_le: new Date().toISOString(),
      moi: cote(true, { chemin_audio: 'a/1.m4a' }),
      lui: cote(false),
    })
    expect(ecran.getByText('Expiré')).toBeTruthy()
    expect(ecran.getByText('Pas de réponse')).toBeTruthy()
    expect(ecran.queryByText(/encore/)).toBeNull()
    expect(ecran.queryByText(/a expiré/)).toBeNull()
    expect(ecran.getByText('Relancer le duel')).toBeTruthy()
  })

  it('an expired invitation nobody took says so in the empty seat', async () => {
    const ecran = await rendre({
      statut: 'expire',
      adversaire: null,
      clos_le: new Date().toISOString(),
      moi: cote(false),
      lui: cote(false),
    })
    expect(ecran.getByText("Personne n'a rejoint")).toBeTruthy()
    expect(ecran.queryByText('Place libre')).toBeNull()
    expect(ecran.getByText('Relancer le duel')).toBeTruthy()
  })
})

// A duel from a neighbour's house: the opponent is known from the start, from both sides. There
// is no link to send; the challenger waits for that person, the challenged person answers here.
describe("le duel venu d'une maison du quartier", () => {
  const NB = '\u00a0'

  /** The duel from Camille's house, or from a house that keeps its first name private. */
  const duQuartier = (prenom: string | null): Partial<DuelVue> => ({
    origine: 'quartier',
    jeton: null,
    adversaire: { prenom, avatar: null, id: VOISIN, adresse: 14 },
  })

  beforeEach(() => {
    defierMock.mockReset()
    creerMock.mockReset()
    mockRemplacer.mockReset()
  })

  it('waits for the challenged person by name, with no invitation to send', async () => {
    const ecran = await rendre({
      ...duQuartier('Camille'),
      moi: cote(true, { chemin_audio: 'a/1.m4a' }),
    })
    expect(ecran.getByText('Le verdict arrive dès que Camille aura répondu.')).toBeTruthy()
    expect(ecran.queryByText("Envoyer l'invitation")).toBeNull()
    expect(ecran.queryByText('Copier le lien')).toBeNull()
  })

  it('lets the challenged person answer in the app', async () => {
    const ecran = await rendre({ ...duQuartier('Camille'), role: 'invite' })
    expect(ecran.getByText('À toi de répondre')).toBeTruthy()
    expect(ecran.getByText('Je suis prêt·e')).toBeTruthy()
    expect(ecran.queryByText("Envoyer l'invitation")).toBeNull()
  })

  it('names an opponent who shows no first name by their house', async () => {
    const ecran = await rendre(duQuartier(null))
    expect(ecran.getAllByText(`4${NB}rue Victor-Hugo`).length).toBeGreaterThan(0)
    expect(ecran.queryByText('Ton adversaire')).toBeNull()
  })

  it('sends the rematch straight to a player of the city', async () => {
    defierMock.mockResolvedValue('d2')
    const ecran = await rendre({
      ...duQuartier('Camille'),
      statut: 'clos',
      verdict: 'invite',
      clos_le: new Date().toISOString(),
      moi: cote(true),
      lui: cote(true),
    })
    await act(async () => fireEvent.press(ecran.getByText('Revanche, même sujet')))
    expect(defierMock).toHaveBeenCalledWith(
      VOISIN,
      'Est-ce que le silence est une réponse ?',
      expect.anything(),
    )
    expect(creerMock).not.toHaveBeenCalled()
    expect(mockRemplacer).toHaveBeenCalledWith('/duel/d2')
  })

  it('makes a new invitation for the rematch of a duel by link', async () => {
    creerMock.mockResolvedValue({ id: 'd3' })
    const ecran = await rendre({
      statut: 'clos',
      verdict: 'invite',
      clos_le: new Date().toISOString(),
      moi: cote(true),
      lui: cote(true),
    })
    await act(async () => fireEvent.press(ecran.getByText('Revanche, même sujet')))
    expect(creerMock).toHaveBeenCalledWith('Est-ce que le silence est une réponse ?')
    expect(defierMock).not.toHaveBeenCalled()
    expect(mockRemplacer).toHaveBeenCalledWith('/duel/d3')
  })
})
