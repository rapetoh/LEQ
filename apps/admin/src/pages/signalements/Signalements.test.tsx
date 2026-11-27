import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '../../auth/sessionContext'
import { ToastProvider } from '../../composants/Toasts'
import type { Signalement } from '../../modele/signalements'
import * as services from '../../services/signalements'
import * as utilisateurs from '../../services/utilisateurs'
import { Signalements } from './Signalements'

// The reports a player sends from a house: Rebecca reads the open ones first, closes one, or
// suspends the account, which closes every open report about that person.

vi.mock('../../services/signalements', () => ({
  cleRequeteSignalements: ['signalements'],
  chargerSignalements: vi.fn(),
  traiterSignalement: vi.fn(),
  traiterSignalementsDe: vi.fn(),
}))
vi.mock('../../services/utilisateurs', () => ({
  cleRequeteProfils: ['profils'],
  cleRequeteSuspensions: ['suspensions'],
  suspendreCompte: vi.fn(),
}))

// Testing Library folds every space of the page, the no-break one included (the address's own
// is checked in modele/signalements.test.ts).
const NB = ' '
const REBECCA = '00000000-0000-4000-8000-0000000000ad'
const CAMILLE = '00000000-0000-4000-8000-00000000000c'

const signalement = (id: string, extra: Partial<Signalement> = {}): Signalement => ({
  id,
  motif: 'harcelement',
  detail: 'Des insultes dans le duel.',
  statut: 'ouvert',
  cree_le: '2026-11-26T18:00:00Z',
  traite_le: null,
  auteur: { id: 'a', prenom: 'Alix', adresse: 1 },
  cible: { id: CAMILLE, prenom: 'Camille', adresse: 14, suspendu_le: null },
  ...extra,
})

function rendre(lignes: Signalement[]) {
  vi.mocked(services.chargerSignalements).mockResolvedValue(lignes)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const session = { user: { id: REBECCA } } as unknown as Session
  return render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={{ statut: 'pret', session, deconnecter: async () => {} }}>
        <ToastProvider>
          <MemoryRouter>
            <Signalements />
          </MemoryRouter>
        </ToastProvider>
      </SessionContext.Provider>
    </QueryClientProvider>,
  )
}

beforeEach(() => vi.clearAllMocks())

describe('Signalements', () => {
  it('lists the open reports: who is reported, the reason, what was written, who sent it', async () => {
    rendre([
      signalement('s1'),
      signalement('s2', { statut: 'traite', traite_le: '2026-11-27T09:00:00Z' }),
    ])
    expect(await screen.findByText(`Camille · 4${NB}rue Victor-Hugo`)).toBeInTheDocument()
    expect(screen.getByText('Harcèlement')).toBeInTheDocument()
    expect(screen.getByText('« Des insultes dans le duel. »')).toBeInTheDocument()
    expect(screen.getByText(`Signalé par Alix, du 2${NB}rue des Tilleuls`)).toBeInTheDocument()
    // The handled one waits under its own filter.
    expect(screen.getAllByRole('button', { name: 'Marquer traité' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'À traiter · 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('closes a report in the name of the admin', async () => {
    vi.mocked(services.traiterSignalement).mockResolvedValue()
    rendre([signalement('s1')])
    await userEvent.click(await screen.findByRole('button', { name: 'Marquer traité' }))
    await waitFor(() => expect(services.traiterSignalement).toHaveBeenCalledWith('s1', REBECCA))
    expect(await screen.findByText('Signalement traité.')).toBeInTheDocument()
  })

  it('suspends the account with the reason of the report, and closes its reports', async () => {
    vi.mocked(utilisateurs.suspendreCompte).mockResolvedValue()
    vi.mocked(services.traiterSignalementsDe).mockResolvedValue()
    rendre([signalement('s1')])
    await userEvent.click(await screen.findByRole('button', { name: 'Suspendre le compte' }))
    const dialogue = screen.getByRole('dialog', { name: 'Suspendre le compte de Camille' })
    expect(within(dialogue).getByLabelText('Motif')).toHaveValue('Harcèlement')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Suspendre' }))
    await waitFor(() =>
      expect(utilisateurs.suspendreCompte).toHaveBeenCalledWith(CAMILLE, 'Harcèlement'),
    )
    expect(services.traiterSignalementsDe).toHaveBeenCalledWith(CAMILLE, REBECCA)
    expect(
      await screen.findByText('Compte suspendu. Ses signalements sont traités.'),
    ).toBeInTheDocument()
  })

  it('offers no second suspension for an account already suspended', async () => {
    rendre([
      signalement('s1', {
        cible: {
          id: CAMILLE,
          prenom: 'Camille',
          adresse: 14,
          suspendu_le: '2026-11-27T08:00:00Z',
        },
      }),
    ])
    expect(await screen.findByText('Suspendu')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Suspendre le compte' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Marquer traité' })).toBeInTheDocument()
  })

  it('shows the handled reports under their filter, without actions', async () => {
    rendre([signalement('s2', { statut: 'traite', traite_le: '2026-11-27T09:00:00Z' })])
    expect(await screen.findByText('Aucun signalement à traiter.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Traités' }))
    expect(screen.getByText(`Camille · 4${NB}rue Victor-Hugo`)).toBeInTheDocument()
    expect(screen.getByText(/traité le 27 nov\. 2026/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marquer traité' })).toBeNull()
  })

  it('says when the reports could not be read, and offers to try again', async () => {
    vi.mocked(services.chargerSignalements).mockRejectedValue(new Error('permission denied'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <SessionContext.Provider
          value={{ statut: 'pret', session: null, deconnecter: async () => {} }}
        >
          <ToastProvider>
            <Signalements />
          </ToastProvider>
        </SessionContext.Provider>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Impossible de charger les signalements.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })
})
