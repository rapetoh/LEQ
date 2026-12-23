import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Annonce } from '@leq/domaine'
import { ToastProvider } from '../../composants/Toasts'
import * as services from '../../services/annonces'
import { Annonces } from './Annonces'

// A sent announcement can be withdrawn after a confirmation; a withdrawn one says so and offers
// nothing more.

vi.mock('../../services/annonces', () => ({
  cleRequeteAnnonces: ['annonces'],
  cleRequeteAnnoncesDuMois: ['annonces_du_mois'],
  chargerAnnonces: vi.fn(),
  chargerAnnoncesDuMois: vi.fn(),
  publierAnnonce: vi.fn(),
  retirerAnnonce: vi.fn(),
  dicterAnnonce: vi.fn(),
  ErreurAnnonce: class extends Error {},
}))
vi.mock('../../services/configuration', () => ({
  cleRequeteConfiguration: ['configuration'],
  chargerConfiguration: vi.fn().mockResolvedValue([]),
}))

const annonce = (id: string, titre: string, retiree_le: string | null): Annonce => ({
  id,
  titre,
  corps: 'Rendez-vous jeudi.',
  atelier_id: null,
  regions: [],
  envoyee_le: '2026-12-01T18:00:00.000Z',
  destinataires: 3,
  envoyes: 3,
  echecs: 0,
  image_chemin: null,
  retiree_le,
  cree_par: null,
  cree_le: '2026-12-01T18:00:00.000Z',
})

function rendre(liste: Annonce[]) {
  vi.mocked(services.chargerAnnonces).mockResolvedValue(liste)
  vi.mocked(services.chargerAnnoncesDuMois).mockResolvedValue(1)
  vi.mocked(services.retirerAnnonce).mockResolvedValue()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Annonces />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => vi.clearAllMocks())

describe('retirer une annonce', () => {
  it('asks first, then withdraws it', async () => {
    rendre([annonce('00000000-0000-4000-8000-000000000001', 'Atelier à Lyon', null)])
    await userEvent.click(await screen.findByRole('button', { name: 'Retirer' }))
    const dialogue = screen.getByRole('dialog')
    expect(within(dialogue).getByText(/Atelier à Lyon/)).toBeTruthy()
    expect(services.retirerAnnonce).not.toHaveBeenCalled()
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Retirer' }))
    await waitFor(() =>
      expect(vi.mocked(services.retirerAnnonce).mock.calls[0]?.[0]).toBe(
        '00000000-0000-4000-8000-000000000001',
      ),
    )
    expect(await screen.findByText('Annonce retirée.')).toBeTruthy()
  })

  it('shows a withdrawn one as such, with nothing to click', async () => {
    rendre([annonce('00000000-0000-4000-8000-000000000002', 'Ancienne', '2026-12-02T10:00:00Z')])
    expect(await screen.findByText('Retirée')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retirer' })).toBeNull()
  })
})
