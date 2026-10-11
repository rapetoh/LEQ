import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Defi, Exercice } from '@leq/domaine'
import { ToastProvider } from '../../composants/Toasts'
import * as services from '../../services/defis'
import { Exercices } from './Exercices'

vi.mock('../../services/defis', () => ({
  cleRequeteDefis: ['defis'],
  cleRequeteExercices: ['exercices'],
  chargerDefis: vi.fn(),
  chargerExercices: vi.fn(),
  creerExercice: vi.fn(),
  modifierExercice: vi.fn(),
  dicterExercices: vi.fn(),
}))

const defi = (id: string, titre: string, competence: string, ordre: number) =>
  ({ id, cle: id, titre, competence, ordre_acte: 1, ordre, actif: true }) as Defi

const EXERCICES: Exercice[] = [
  {
    id: 'e1',
    cle: 'trois_phrases_lentes',
    titre: 'Trois phrases lentes',
    consigne: 'Lis trois phrases en marquant chaque virgule.',
    duree_s: 90,
    competence: 'Débit',
    provisoire: true,
    actif: true,
    cree_le: 'x',
    modifie_le: 'x',
  },
]

function rendre() {
  vi.mocked(services.chargerDefis).mockResolvedValue([
    defi('d1', 'Le premier bonjour', 'Démarrage', 1),
    defi('d2', 'Se présenter sans se presser', 'Débit', 2),
  ])
  vi.mocked(services.chargerExercices).mockResolvedValue(EXERCICES)
  vi.mocked(services.creerExercice).mockResolvedValue(EXERCICES[0]!)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Exercices />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Exercices', () => {
  it('files each exercise under its compétence, next to the défis it answers', async () => {
    rendre()
    const debit = (await screen.findByRole('heading', { name: 'Débit' })).closest('section')!
    expect(within(debit).getByText('Se présenter sans se presser')).toBeInTheDocument()
    expect(within(debit).getByText('Trois phrases lentes')).toBeInTheDocument()
    expect(within(debit).getByText('1 min 30')).toBeInTheDocument()
    expect(within(debit).getByText('1 exercice')).toBeInTheDocument()
  })

  it('names the défis two failures lead straight back to, and creates the missing exercise', async () => {
    rendre()
    const demarrage = (await screen.findByRole('heading', { name: 'Démarrage' })).closest(
      'section',
    )!
    expect(within(demarrage).getByText('Sans exercice')).toBeInTheDocument()

    await userEvent.click(within(demarrage).getByRole('button', { name: "Créer l'exercice" }))
    expect(screen.getByLabelText('Compétence')).toHaveValue('Démarrage')
    expect(screen.queryByLabelText('Clé technique')).toBeNull()
    await userEvent.type(screen.getByLabelText('Titre'), 'Le premier mot')
    await userEvent.type(screen.getByLabelText('Consigne'), 'Dis bonjour sans attendre.')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(services.creerExercice).toHaveBeenCalled())
    expect(vi.mocked(services.creerExercice).mock.calls[0]?.[0]).toMatchObject({
      cle: 'le_premier_mot',
      titre: 'Le premier mot',
      competence: 'Démarrage',
      duree_s: 30,
    })
  })

  it('shows only the gaps, or what a word finds', async () => {
    rendre()
    await screen.findByRole('heading', { name: 'Débit' })
    await userEvent.click(screen.getByRole('button', { name: /Sans exercice/ }))
    expect(screen.queryByRole('heading', { name: 'Débit' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Démarrage' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Toutes/ }))
    await userEvent.type(screen.getByLabelText('Rechercher'), 'virgule')
    expect(screen.getByRole('heading', { name: 'Débit' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Démarrage' })).toBeNull()
  })
})
