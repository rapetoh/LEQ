import AsyncStorage from '@react-native-async-storage/async-storage'

import { seDeconnecter } from '@/services/compte'
import { file } from '@/services/prises'
import { CLES } from '@/services/stockage'
import { oublierCompteSurTelephone, supabase } from '@/services/supabase'

// Signing out leaves the phone to the next person: the first profile, the answers of the first
// minute and the cached name go with the account, and a take that could not be sent is dropped
// rather than sent later under someone else's session. The phone's own settings stay.

jest.mock('@/services/supabase', () => ({
  supabase: { auth: { signOut: jest.fn(async () => ({ error: null })) } },
  oublierCompteSurTelephone: jest.fn(async () => undefined),
  useSession: jest.fn(),
}))
jest.mock('@/services/prises', () => ({
  file: {
    envoyerEnAttente: jest.fn(async () => ({ envoyees: 0, echecs: 0, horsLigne: true })),
    lire: jest.fn(() => []),
    annuler: jest.fn(async () => undefined),
  },
}))

const fileMock = file as unknown as Record<'envoyerEnAttente' | 'lire' | 'annuler', jest.Mock>

describe('se déconnecter', () => {
  beforeEach(async () => {
    jest.clearAllMocks()
    await AsyncStorage.clear()
  })

  it('oublie le profil de la personne et garde les réglages du téléphone', async () => {
    await AsyncStorage.setItem(CLES.profilLocal, JSON.stringify({ mesures: {} }))
    await AsyncStorage.setItem(CLES.reponsesAccueil, JSON.stringify({}))
    await AsyncStorage.setItem(CLES.cacheProfil, JSON.stringify({ uid: 'u1' }))
    await AsyncStorage.setItem(CLES.accueilTermine, 'true')
    await AsyncStorage.setItem(CLES.modeNuit, 'true')
    const client = { clear: jest.fn() }

    await seDeconnecter(client as never)

    expect(await AsyncStorage.getItem(CLES.profilLocal)).toBeNull()
    expect(await AsyncStorage.getItem(CLES.reponsesAccueil)).toBeNull()
    expect(await AsyncStorage.getItem(CLES.cacheProfil)).toBeNull()
    expect(await AsyncStorage.getItem(CLES.accueilTermine)).toBeNull()
    expect(await AsyncStorage.getItem(CLES.modeNuit)).toBe('true')
    // This phone only: the person's other phones keep their session.
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    // Asked for: the guest that follows is not told it was signed out.
    expect((oublierCompteSurTelephone as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
      (supabase.auth.signOut as jest.Mock).mock.invocationCallOrder[0]!,
    )
    expect(client.clear).toHaveBeenCalled()
  })

  it("envoie les prises en attente avant de partir, et laisse celles qui n'ont pas pu partir", async () => {
    fileMock.lire.mockReturnValue([
      { id: 'envoyee', chemin: null },
      { id: 'hors-ligne', chemin: 'file:///prise.m4a' },
    ])
    await seDeconnecter({ clear: jest.fn() } as never)

    expect(fileMock.envoyerEnAttente.mock.invocationCallOrder[0]).toBeLessThan(
      (supabase.auth.signOut as jest.Mock).mock.invocationCallOrder[0]!,
    )
    expect(fileMock.annuler).toHaveBeenCalledTimes(1)
    expect(fileMock.annuler).toHaveBeenCalledWith('hors-ligne')
  })
})
