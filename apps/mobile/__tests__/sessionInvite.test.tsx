import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

// Signed out, by the person or because the account ended this phone's session (2026-12-23): the
// phone goes on as a guest, as on the first launch, and is never left without any session. When
// the person did not ask for it, the phone says so until an account signs in again.

type SessionTest = { user: { id: string; is_anonymous?: boolean } }
type Rappel = (evenement: string, session: SessionTest | null) => void
let rappel: Rappel | null = null
let stockee: SessionTest | null = null

const mockAuth = {
  getSession: jest.fn(async () => ({ data: { session: stockee }, error: null })),
  signInAnonymously: jest.fn(async () => {
    stockee = { user: { id: 'invite', is_anonymous: true } }
    return { data: { session: stockee }, error: null }
  }),
  onAuthStateChange: jest.fn((f: Rappel) => {
    rappel = f
    return { data: { subscription: { unsubscribe: () => undefined } } }
  }),
  startAutoRefresh: jest.fn(),
  stopAutoRefresh: jest.fn(),
}

jest.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: mockAuth }) }))

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://exemple.supabase.co'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'cle'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { FournisseurSession, oublierCompteSurTelephone, useSession } =
  require('@/services/supabase') as typeof import('@/services/supabase')

function Qui() {
  const { session, sessionPerdue } = useSession()
  return <Text>{`${session?.user.id ?? 'personne'}${sessionPerdue ? ' · déconnecté·e' : ''}`}</Text>
}

async function ouvrirAvecUnCompte() {
  await render(
    <FournisseurSession>
      <Qui />
    </FournisseurSession>,
  )
  expect(await screen.findByText('compte')).toBeTruthy()
}

async function finDeSession() {
  stockee = null
  await act(async () => {
    rappel!('SIGNED_OUT', null)
  })
}

beforeEach(async () => {
  jest.clearAllMocks()
  await AsyncStorage.clear()
  stockee = { user: { id: 'compte', is_anonymous: false } }
})

it('opens a guest session and says the phone was signed out, when the person did not ask', async () => {
  await ouvrirAvecUnCompte()
  await finDeSession()

  expect(await screen.findByText('invite · déconnecté·e')).toBeTruthy()
  expect(mockAuth.signInAnonymously).toHaveBeenCalledTimes(1)
})

it('opens a guest session without a word, when the person signed out', async () => {
  await ouvrirAvecUnCompte()
  await act(async () => {
    await oublierCompteSurTelephone()
  })
  await finDeSession()

  expect(await screen.findByText('invite')).toBeTruthy()
})

it('stops saying it once an account signs in again', async () => {
  await ouvrirAvecUnCompte()
  await finDeSession()
  expect(await screen.findByText('invite · déconnecté·e')).toBeTruthy()

  stockee = { user: { id: 'compte', is_anonymous: false } }
  await act(async () => {
    rappel!('SIGNED_IN', stockee)
  })
  expect(await screen.findByText('compte')).toBeTruthy()
})

it('remembers across launches that the phone held an account', async () => {
  await AsyncStorage.setItem('compte_sur_telephone', 'true')
  stockee = { user: { id: 'invite', is_anonymous: true } }
  await render(
    <FournisseurSession>
      <Qui />
    </FournisseurSession>,
  )
  expect(await screen.findByText('invite · déconnecté·e')).toBeTruthy()
})
