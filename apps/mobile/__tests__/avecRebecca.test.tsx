import { act, fireEvent, render } from '@testing-library/react-native'
import { Linking } from 'react-native'

import AvecRebecca from '@/app/aujourdhui/rebecca'
import { useConfiguration } from '@/services/configuration'
import { useAnnonces, useAteliers } from '@/services/rebecca'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// B1b · Avec Rebecca. Each block shows only when it holds something: the screen used to show an
// « En construction » card for workshops that did not exist yet, and an hour with Rebecca that
// could not be booked from anywhere.

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/services/actualisation', () => ({
  useActualisation: () => ({ enCours: false, actualiser: async () => undefined }),
}))
jest.mock('@/services/progres', () => ({ useBoutique: () => ({ data: { recompenses: [] } }) }))
jest.mock('@/services/configuration', () => ({ useConfiguration: jest.fn() }))
jest.mock('@/services/rebecca', () => ({
  useAteliers: jest.fn(),
  useAnnonces: jest.fn(),
  lieuEtDate: () => 'Lyon · 12 octobre',
}))

const configurationMock = useConfiguration as unknown as jest.Mock
const ateliersMock = useAteliers as unknown as jest.Mock
const annoncesMock = useAnnonces as unknown as jest.Mock

async function rendre(options: { lien?: string; annonces?: unknown[] } = {}) {
  configurationMock.mockReturnValue({
    data: { lien_reservation_rebecca: options.lien ?? 'https://liebeneloquence.com/' },
  })
  ateliersMock.mockReturnValue({ data: [], isPending: false })
  annoncesMock.mockReturnValue({ data: options.annonces ?? [] })
  return render(
    <FournisseurTheme>
      <AvecRebecca />
    </FournisseurTheme>,
  )
}

describe('Avec Rebecca', () => {
  it("ne montre ni chantier ni bloc vide quand il n'y a ni atelier ni annonce", async () => {
    const ecran = await rendre()
    expect(ecran.queryByText('En construction')).toBeNull()
    expect(ecran.queryByText('Les ateliers')).toBeNull()
    expect(ecran.queryByText('Ses annonces')).toBeNull()
  })

  it("ouvre la page où l'on réserve l'heure en tête-à-tête", async () => {
    const ouvrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    const ecran = await rendre()
    expect(ecran.getByText('Une heure en tête-à-tête')).toBeTruthy()
    await act(async () => fireEvent.press(ecran.getByText('Réserver sur son site')))
    expect(ouvrir).toHaveBeenCalledWith('https://liebeneloquence.com/')
  })

  it("n'affiche pas l'heure en tête-à-tête sans adresse pour la réserver", async () => {
    const ecran = await rendre({ lien: '' })
    expect(ecran.queryByText('Une heure en tête-à-tête')).toBeNull()
  })

  it('montre ses annonces quand il y en a', async () => {
    const ecran = await rendre({
      annonces: [
        {
          id: 'a1',
          titre: 'Atelier du jeudi',
          corps: 'On se retrouve à 19 h.',
          envoyee_le: new Date().toISOString(),
        },
      ],
    })
    expect(ecran.getByText('Ses annonces')).toBeTruthy()
    expect(ecran.getByText('Atelier du jeudi')).toBeTruthy()
  })
})
