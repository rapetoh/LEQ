import type { FormuleDetail } from '@leq/domaine'
import { act, fireEvent, render } from '@testing-library/react-native'

import Abonnement from '@/app/abonnement'
import { acheter, gererAbonnement, useAbonnementStore, useOffre } from '@/services/achats'
import { useEstAnonyme } from '@/services/compte'
import { usePoints } from '@/services/progres'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// E1 · The offer. What Complet gives, the two durations at the store's prices, one button, and
// what Apple requires beside it; a subscriber reads the renewal instead, a guest is sent to make
// an account first.

const mockPush = jest.fn()
const mockBack = jest.fn()

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: mockBack }) }))
jest.mock('@/services/supabase', () => ({ supabase: {} }))
jest.mock('@/services/achats', () => ({
  useOffre: jest.fn(),
  useAbonnementStore: jest.fn(),
  acheter: jest.fn(),
  restaurer: jest.fn(),
  gererAbonnement: jest.fn(async () => undefined),
}))
jest.mock('@/services/compte', () => ({
  useEstAnonyme: jest.fn(() => false),
  versCompte: (raison: string) => ({ pathname: '/accueil/compte', params: { raison } }),
}))
jest.mock('@/services/configuration', () => ({ useDrapeaux: () => ({ data: { ville: true } }) }))
jest.mock('@/services/progres', () => ({ usePoints: jest.fn() }))
jest.mock('@/services/formules', () => ({
  ...jest.requireActual('@/services/formules'),
  useFormules: () => ({ data: FORMULES }),
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn(async () => undefined) }),
}))

const FORMULES: FormuleDetail[] = [
  {
    cle: 'gratuit',
    nom: 'Gratuit',
    ordre: 1,
    etapes_par_jour: 1,
    scenes_parlees_par_jour: 3,
    debats_par_mois: 4,
    duree_debat_s: 180,
    acces_communaute: true,
    produit_store: null,
    actif: true,
  },
  {
    cle: 'complet',
    nom: 'Complet',
    ordre: 2,
    etapes_par_jour: 0,
    scenes_parlees_par_jour: 0,
    debats_par_mois: 10,
    duree_debat_s: 600,
    acces_communaute: true,
    produit_store: 'complet',
    actif: true,
  },
]

const ANNUEL = {
  paquet: { packageType: 'ANNUAL', identifier: '$rc_annual' },
  prix: '59,99 €',
  parMois: '5,00 €',
  joursEssai: 7,
}
const MENSUEL = {
  paquet: { packageType: 'MONTHLY', identifier: '$rc_monthly' },
  prix: '7,99 €',
  parMois: null,
  joursEssai: 7,
}

async function rendre(
  options: {
    formule?: string
    offre?: { annuel: unknown; mensuel: unknown } | null
    store?: { jusqua: Date | null; renouvele: boolean } | null
  } = {},
) {
  ;(usePoints as jest.Mock).mockReturnValue({ data: { formule: options.formule ?? 'gratuit' } })
  ;(useOffre as jest.Mock).mockReturnValue({
    data: options.offre === undefined ? { annuel: ANNUEL, mensuel: MENSUEL } : options.offre,
    isPending: false,
    refetch: jest.fn(),
  })
  ;(useAbonnementStore as jest.Mock).mockReturnValue({ data: options.store ?? null })
  return await render(
    <FournisseurTheme>
      <Abonnement />
    </FournisseurTheme>,
  )
}

describe('l’offre Complet', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(useEstAnonyme as jest.Mock).mockReturnValue(false)
  })

  it('dit ce que Complet donne et ce que coûte chaque durée', async () => {
    const ecran = await rendre()
    expect(ecran.getByText('Complet')).toBeTruthy()
    expect(ecran.getByText('Scènes à voix haute illimitées')).toBeTruthy()
    expect(ecran.getByText('10 face-à-face par mois')).toBeTruthy()
    expect(ecran.getByText('59,99 €')).toBeTruthy()
    expect(ecran.getByText('Soit 5,00 € par mois')).toBeTruthy()
    expect(ecran.getByText('7,99 €')).toBeTruthy()
    expect(ecran.getByText('Essayer 7 jours gratuitement')).toBeTruthy()
    // Both durations have the same trial: the button and the terms say it, no pill on the cards.
    expect(ecran.queryByText('7 jours offerts')).toBeNull()
    expect(
      ecran.getByText(
        'Gratuit pendant 7 jours, puis 59,99 € par an, renouvellement automatique. Tu peux résilier à tout moment dans les réglages de ton compte Apple.',
      ),
    ).toBeTruthy()
  })

  it('achète la durée choisie et le dit', async () => {
    ;(acheter as jest.Mock).mockResolvedValue('achete')
    const ecran = await rendre()
    await act(async () => fireEvent.press(ecran.getByText('Au mois')))
    expect(ecran.getByText(/puis 7,99 € par mois/)).toBeTruthy()
    await act(async () => fireEvent.press(ecran.getByText('Essayer 7 jours gratuitement')))
    expect(acheter).toHaveBeenCalledWith(MENSUEL)
    expect(ecran.getByText('Tu as Complet')).toBeTruthy()
    await act(async () => fireEvent.press(ecran.getByText('Continuer')))
    expect(mockBack).toHaveBeenCalled()
  })

  it('ne dit rien quand la personne renonce dans la feuille d’Apple', async () => {
    ;(acheter as jest.Mock).mockResolvedValue('annule')
    const ecran = await rendre()
    await act(async () => fireEvent.press(ecran.getByText('Essayer 7 jours gratuitement')))
    expect(ecran.queryByText('Tu as Complet')).toBeNull()
    expect(ecran.queryByText(/n'a pas abouti/)).toBeNull()
  })

  it('envoie un invité créer son compte avant de payer', async () => {
    ;(useEstAnonyme as jest.Mock).mockReturnValue(true)
    const ecran = await rendre()
    await act(async () => fireEvent.press(ecran.getByText('Essayer 7 jours gratuitement')))
    expect(acheter).not.toHaveBeenCalled()
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/accueil/compte',
      params: { raison: 'abonnement' },
    })
  })

  it('montre à un abonné son renouvellement et la gestion', async () => {
    const ecran = await rendre({
      formule: 'complet',
      store: { jusqua: new Date('2027-01-30T10:00:00Z'), renouvele: true },
    })
    expect(ecran.getByText('Tu as Complet')).toBeTruthy()
    expect(ecran.getByText('Prochain renouvellement le 30 janvier 2027.')).toBeTruthy()
    expect(ecran.queryByText('Essayer 7 jours gratuitement')).toBeNull()
    await act(async () => fireEvent.press(ecran.getByText('Gérer mon abonnement')))
    expect(gererAbonnement).toHaveBeenCalled()
  })

  it('ne vend pas Complet à qui l’a déjà reçu', async () => {
    const ecran = await rendre({ formule: 'complet' })
    expect(ecran.getByText('Tu as Complet')).toBeTruthy()
    expect(ecran.queryByText('Complet')).toBeNull()
    expect(ecran.queryByText('Essayer 7 jours gratuitement')).toBeNull()
  })

  it('marque l’essai sur la seule durée qui en a un', async () => {
    const ecran = await rendre({
      offre: { annuel: ANNUEL, mensuel: { ...MENSUEL, joursEssai: 0 } },
    })
    expect(ecran.getAllByText('7 jours offerts')).toHaveLength(1)
  })

  it('le dit quand le magasin ne répond pas', async () => {
    const ecran = await rendre({ offre: { annuel: null, mensuel: null } })
    expect(ecran.getByText('Les abonnements ne sont pas disponibles pour le moment.')).toBeTruthy()
    expect(ecran.getByText('Réessayer')).toBeTruthy()
  })
})
