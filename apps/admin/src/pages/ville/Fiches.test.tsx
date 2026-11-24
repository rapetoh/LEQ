import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Lieu, Personnage } from '@leq/domaine'
import { ToastProvider } from '../../composants/Toasts'
import * as services from '../../services/ville'
import { Lieux } from './Lieux'
import { Personnages } from './Personnages'

// A place and a character, corrected by voice: her words come back as the fields of the dialog,
// and nothing is written before « Enregistrer ».

vi.mock('../../services/ville', () => ({
  clesVille: {
    lieux: ['ville', 'lieux'],
    carrieres: ['ville', 'carrieres'],
    personnages: ['ville', 'personnages'],
    voix: ['ville', 'voix'],
  },
  chargerLieux: vi.fn(),
  chargerCarrieres: vi.fn(),
  chargerPersonnages: vi.fn(),
  chargerVoix: vi.fn(),
  modifierLieu: vi.fn(),
  modifierPersonnage: vi.fn(),
  dicterLieu: vi.fn(),
  dicterPersonnage: vi.fn(),
}))

vi.mock('../../composants/ville/ApercuVille', () => ({
  ApercuVille: ({ titre }: { titre: string }) => <div role="img" aria-label={titre} />,
}))

const MARCHE: Lieu = {
  cle: 'marche',
  nom: 'Marché',
  description: 'Vends à la criée.',
  contexte: 'quotidien',
  carriere: null,
  hote: 'mamadou',
  bloc: null,
  reglages: null,
  ouverture: { genre: 'victoires', n: 1 },
  porte: false,
  ordre: 6,
  provisoire: true,
  actif: true,
}

const MAMADOU: Personnage = {
  cle: 'mamadou',
  nom: 'Mamadou',
  role: 'Primeur du marché',
  apparence: { peau: '#7a4528', cheveux: { style: 'court', couleur: '#231c1a' }, tenue: 'tablier' },
  voix: 'onyx',
  caractere: 'Jovial et têtu.',
  provisoire: true,
  actif: true,
}

function rendre(page: React.ReactNode) {
  vi.mocked(services.chargerLieux).mockResolvedValue([MARCHE])
  vi.mocked(services.chargerCarrieres).mockResolvedValue([])
  vi.mocked(services.chargerPersonnages).mockResolvedValue([MAMADOU])
  vi.mocked(services.chargerVoix).mockResolvedValue(['onyx', 'nova'])
  vi.mocked(services.modifierLieu).mockResolvedValue()
  vi.mocked(services.modifierPersonnage).mockResolvedValue()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>{page}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Lieux', () => {
  it('puts her spoken change in the fields, and writes it only on « Enregistrer »', async () => {
    vi.mocked(services.dicterLieu).mockResolvedValue({
      texte: 'Ouvre-le après trois victoires.',
      lieu: {
        nom: 'Marché',
        description: 'Vends à la criée.',
        ouverture: { genre: 'victoires', n: 3 },
      },
      incompris: [],
    })
    rendre(<Lieux />)
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }))
    const dialogue = screen.getByRole('dialog')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Dicter une modification' }))
    await userEvent.type(
      within(dialogue).getByLabelText('Ou écris-le'),
      'Ouvre-le après trois victoires.',
    )
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Mettre à jour le lieu' }))
    expect(services.dicterLieu).toHaveBeenCalledWith(
      { audio: null, texte: 'Ouvre-le après trois victoires.' },
      { nom: 'Marché', description: 'Vends à la criée.', ouverture: { genre: 'victoires', n: 1 } },
    )
    expect(await within(dialogue).findByDisplayValue('3')).toBeInTheDocument()
    expect(services.modifierLieu).not.toHaveBeenCalled()

    await userEvent.click(within(dialogue).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(services.modifierLieu).toHaveBeenCalled())
    const [modification] = vi.mocked(services.modifierLieu).mock.calls[0]!
    expect(modification.valeur.ouverture).toEqual({ genre: 'victoires', n: 3 })
  })
})

describe('Personnages', () => {
  it('puts her spoken change in the character, and quotes what it could not use', async () => {
    vi.mocked(services.dicterPersonnage).mockResolvedValue({
      texte: 'Rends-le plus bourru. Et le café aussi.',
      personnage: { nom: 'Mamadou', role: 'Primeur du marché', caractere: 'Bourru et têtu.' },
      incompris: ['Et le café aussi.'],
    })
    rendre(<Personnages />)
    await userEvent.click(await screen.findByRole('button', { name: /Mamadou/ }))
    const dialogue = screen.getByRole('dialog')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Dicter une modification' }))
    await userEvent.type(within(dialogue).getByLabelText('Ou écris-le'), 'Rends-le plus bourru.')
    await userEvent.click(
      within(dialogue).getByRole('button', { name: 'Mettre à jour le personnage' }),
    )
    expect(await within(dialogue).findByDisplayValue('Bourru et têtu.')).toBeInTheDocument()
    expect(within(dialogue).getByText('Pas utilisé pour ce personnage')).toBeInTheDocument()
    expect(services.modifierPersonnage).not.toHaveBeenCalled()
  })
})
