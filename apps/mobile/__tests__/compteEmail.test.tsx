import { act, fireEvent, render, waitFor } from '@testing-library/react-native'

import Compte from '@/app/accueil/compte'
import { supabase } from '@/services/supabase'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// A7 by e-mail. « J'ai déjà un compte » used to attach the address to the phone's new anonymous
// user, which Supabase refuses for an address that already has an account: nobody who signed up
// by e-mail could get back in on another phone, and the screen blamed their connection.

const mockReplace = jest.fn()
const mockBack = jest.fn()
let mockParams: Record<string, string> = { mode: 'connexion' }
const mockMarquer = jest.fn()

jest.mock('expo-router', () => ({
  router: { replace: (...a: unknown[]) => mockReplace(...a) },
  useRouter: () => ({ replace: mockReplace, back: mockBack, push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}))
jest.mock('@/components/BarreEtat', () => ({ useBarreEtatClaire: () => undefined }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/services/configuration', () => ({
  useDemarrage: () => ({ marquerAccueilTermine: mockMarquer }),
}))
jest.mock('@/services/identite', () => ({
  ErreurIdentite: class extends Error {},
  fournisseurDisponible: () => false,
  seConnecterAvec: jest.fn(),
}))
jest.mock('@/services/profilLocal', () => ({ lireProfilLocal: async () => null }))
jest.mock('@/services/usage', () => ({ compter: jest.fn() }))
jest.mock('@/services/supabase', () => {
  const profil = { prenom: 'Camille' as string | null }
  return {
    supabase: {
      auth: {
        updateUser: jest.fn(),
        signInWithOtp: jest.fn(),
        verifyOtp: jest.fn(),
        getSession: jest.fn(async () => ({ data: { session: { user: { id: 'u1' } } } })),
      },
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profil }) }) }),
        update: () => ({ eq: async () => ({}) }),
      }),
    },
  }
})

const auth = supabase.auth as unknown as {
  updateUser: jest.Mock
  signInWithOtp: jest.Mock
  verifyOtp: jest.Mock
}

async function jusquAuCode(email: string) {
  const ecran = await render(
    <FournisseurTheme>
      <Compte />
    </FournisseurTheme>,
  )
  await act(async () => fireEvent.press(ecran.getByText('Continuer avec mon e-mail')))
  await act(async () => fireEvent.changeText(ecran.getByLabelText('Ton adresse e-mail'), email))
  await act(async () => fireEvent.press(ecran.getByText('Recevoir un code')))
  return ecran
}

describe('se connecter par e-mail', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockParams = { mode: 'connexion' }
  })

  it("« J'ai déjà un compte » envoie un code de connexion, puis ouvre l'application", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: null })
    auth.verifyOtp.mockResolvedValue({ error: null })
    const ecran = await jusquAuCode('camille@example.com')
    expect(auth.updateUser).not.toHaveBeenCalled()
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'camille@example.com',
      options: { shouldCreateUser: false },
    })
    await act(async () =>
      fireEvent.changeText(ecran.getByLabelText('Le code reçu par e-mail'), '123456'),
    )
    await act(async () => fireEvent.press(ecran.getByText('Valider')))
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'camille@example.com',
      token: '123456',
      type: 'email',
    })
    await waitFor(() => expect(mockMarquer).toHaveBeenCalled())
  })

  it("dit qu'aucun compte n'utilise l'adresse, au lieu d'accuser la connexion", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: { code: 'otp_disabled' } })
    const ecran = await jusquAuCode('inconnu@example.com')
    expect(
      ecran.getByText("Aucun compte n'utilise cette adresse. Vérifie-la, puis réessaie."),
    ).toBeTruthy()
  })

  it("garder son profil avec une adresse déjà prise mène au compte qui l'a", async () => {
    mockParams = {}
    auth.updateUser.mockResolvedValue({ error: { code: 'email_exists' } })
    auth.signInWithOtp.mockResolvedValue({ error: null })
    const ecran = await jusquAuCode('camille@example.com')
    expect(auth.signInWithOtp).toHaveBeenCalled()
    expect(ecran.getByLabelText('Le code reçu par e-mail')).toBeTruthy()
  })

  it("garder son profil avec une adresse neuve l'attache à ce téléphone", async () => {
    mockParams = {}
    auth.updateUser.mockResolvedValue({ error: null })
    auth.verifyOtp.mockResolvedValue({ error: null })
    const ecran = await jusquAuCode('neuve@example.com')
    expect(auth.signInWithOtp).not.toHaveBeenCalled()
    await act(async () =>
      fireEvent.changeText(ecran.getByLabelText('Le code reçu par e-mail'), '654321'),
    )
    await act(async () => fireEvent.press(ecran.getByText('Valider')))
    expect(auth.verifyOtp).toHaveBeenCalledWith(expect.objectContaining({ type: 'email_change' }))
  })
})
