import Purchases from 'react-native-purchases'

// The store customer follows the session: the account's id when there is one, anonymous for a
// guest, and a purchase is never made under anyone but the signed-in person.

const mockSession = { current: null as null | { user: { id: string; is_anonymous: boolean } } }

jest.mock('@/services/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: mockSession.current } }) } },
}))

const UID = '11111111-1111-4111-8111-111111111111'
const achats = () => {
  process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY = 'test_cle'
  let module!: typeof import('@/services/achats')
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('@/services/achats')
  })
  return module
}
const rc = Purchases as unknown as Record<string, jest.Mock>

describe('le client du magasin', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSession.current = null
    globalThis.fetch = jest.fn(async () => ({ ok: true })) as unknown as typeof fetch
  })

  it('démarre sous le compte, puis suit la déconnexion', async () => {
    const { suivreSession } = achats()
    await suivreSession(UID)
    expect(rc.configure).toHaveBeenCalledWith({ apiKey: 'test_cle', appUserID: UID })
    rc.isAnonymous!.mockResolvedValueOnce(false)
    await suivreSession(null)
    expect(rc.logOut).toHaveBeenCalled()
  })

  it('ne déconnecte pas un client déjà anonyme', async () => {
    const { suivreSession } = achats()
    await suivreSession(null)
    expect(rc.configure).toHaveBeenCalledWith({ apiKey: 'test_cle' })
    await suivreSession(UID)
    expect(rc.logIn).toHaveBeenCalledWith(UID)
    rc.isAnonymous!.mockResolvedValueOnce(true)
    await suivreSession(null)
    expect(rc.logOut).not.toHaveBeenCalled()
  })

  it('remet le compte avant de payer si le magasin ne le connaît pas', async () => {
    const { acheter } = achats()
    mockSession.current = { user: { id: UID, is_anonymous: false } }
    rc.getAppUserID!.mockResolvedValueOnce('$RCAnonymousID:abc')
    rc.purchasePackage!.mockResolvedValueOnce({})
    const issue = await acheter({
      paquet: {} as never,
      prix: '7,99 €',
      parMois: null,
      joursEssai: 0,
    })
    expect(rc.logIn).toHaveBeenCalledWith(UID)
    expect(rc.logIn!.mock.invocationCallOrder[0]).toBeLessThan(
      rc.purchasePackage!.mock.invocationCallOrder[0]!,
    )
    expect(issue).toBe('achete')
  })

  it('refuse de payer sans compte', async () => {
    const { acheter } = achats()
    mockSession.current = { user: { id: UID, is_anonymous: true } }
    await expect(
      acheter({ paquet: {} as never, prix: '7,99 €', parMois: null, joursEssai: 0 }),
    ).rejects.toThrow()
    expect(rc.purchasePackage).not.toHaveBeenCalled()
  })

  it('dit « annule » quand la personne renonce', async () => {
    const { acheter } = achats()
    mockSession.current = { user: { id: UID, is_anonymous: false } }
    rc.getAppUserID!.mockResolvedValueOnce(UID)
    rc.purchasePackage!.mockRejectedValueOnce({ userCancelled: true })
    expect(
      await acheter({ paquet: {} as never, prix: '7,99 €', parMois: null, joursEssai: 0 }),
    ).toBe('annule')
  })
})
