import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../composants/Toasts'
import type { Defi, ModeleActe } from '../../modele/defis'
import * as services from '../../services/defis'
import { Defis } from './Defis'

vi.mock('../../services/configuration', () => ({
  cleRequeteConfiguration: ['configuration'],
  chargerConfiguration: () =>
    Promise.resolve([
      { cle: 'note_max_prestation', valeur: 30, type: 'nombre', description: '', modifie_le: null },
    ]),
}))
vi.mock('../../services/defis', () => ({
  cleRequeteActes: ['modeles_actes'],
  cleRequeteDefis: ['defis'],
  chargerModelesActes: vi.fn(),
  chargerDefis: vi.fn(),
  echangerOrdreDefis: vi.fn(),
  enregistrerModeleActe: vi.fn(),
  supprimerModeleActe: vi.fn(),
}))

const ACTES: ModeleActe[] = [
  {
    ordre: 1,
    titre: 'Poser sa voix',
    sous_titre: null,
    objectif: null,
    cree_le: 'x',
    modifie_le: 'x',
  },
  {
    ordre: 2,
    titre: 'Tenir sa ligne',
    sous_titre: 'Les crêtes du rythme',
    objectif: null,
    cree_le: 'x',
    modifie_le: 'x',
  },
]

function defi(surcharges: Partial<Defi>): Defi {
  return {
    id: 'a',
    cle: 'a',
    ordre_acte: 1,
    ordre: 1,
    format: 'standard',
    titre: 'Le premier bonjour',
    consigne: 'c',
    focus: null,
    plan: [],
    texte_a_lire: null,
    duree_lecture_s: null,
    duree_preparation_s: null,
    duree_max_s: 120,
    points: 25,
    competence: 'voix',
    seuil_reussite: 18,
    provisoire: true,
    actif: true,
    obligatoire: true,
    jeu: null,
    cree_le: 'x',
    modifie_le: 'x',
    ...surcharges,
  }
}

const DEFIS = [
  defi({ id: 'a', cle: 'a', ordre: 1 }),
  defi({ id: 'b', cle: 'b', ordre: 2, titre: 'Se présenter', provisoire: false, actif: false }),
  defi({
    id: 'c',
    cle: 'c',
    ordre_acte: 2,
    ordre: 1,
    titre: 'Trois phrases',
    format: 'long',
    duree_max_s: 300,
    points: 50,
  }),
]

function rendre(ouverts: number[] = [1, 2], actes: ModeleActe[] = ACTES) {
  localStorage.setItem('leq.admin.defis.actesOuverts', JSON.stringify(ouverts))
  vi.mocked(services.chargerModelesActes).mockResolvedValue(actes)
  vi.mocked(services.chargerDefis).mockResolvedValue(DEFIS)
  vi.mocked(services.echangerOrdreDefis).mockResolvedValue()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Defis />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Defis', () => {
  it('lists the défis under their act with their badges', async () => {
    rendre()
    expect(await screen.findByText('Le premier bonjour')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Poser sa voix' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tenir sa ligne' })).toBeInTheDocument()
    // Each challenge carries its tags: format, duration, points, and the threshold out of the
    // score every take is marked on.
    expect(screen.getByText('Grand format')).toBeInTheDocument()
    expect(screen.getByText('5 min')).toBeInTheDocument()
    expect(screen.getByText('50 points')).toBeInTheDocument()
    expect(await screen.findAllByText('validé à 18 sur 30')).not.toHaveLength(0)
    // « Provisoire » marks a row only in an act that mixes both: act 2, provisional throughout,
    // says it once in its line (« 1 provisoire »). A défi that is final carries no badge.
    expect(screen.getAllByText('Provisoire')).toHaveLength(1)
    expect(screen.getByText(/Acte 2 · 1 défi · 1 provisoire/)).toBeInTheDocument()
    expect(screen.queryByText('Validé')).toBeNull()
    expect(screen.getByText('Inactif')).toBeInTheDocument()
    expect(screen.getByText(/2 défis/)).toBeInTheDocument()
  })

  it('swaps a défi with its neighbour and disables the arrows at the edges', async () => {
    rendre()
    await screen.findByText('Le premier bonjour')
    expect(screen.getByRole('button', { name: 'Monter Le premier bonjour' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Descendre Trois phrases' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Descendre Le premier bonjour' }))
    await waitFor(() => expect(services.echangerOrdreDefis).toHaveBeenCalledWith('a', 'b'))
    expect(await screen.findByText('Ordre modifié.')).toBeInTheDocument()
  })

  it('folds an act to its header, which still says how many challenges it holds', async () => {
    rendre([])
    expect(await screen.findByRole('heading', { name: 'Poser sa voix' })).toBeInTheDocument()
    expect(screen.queryByText('Le premier bonjour')).toBeNull()
    expect(screen.getByText(/2 défis/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Déplier Poser sa voix' }))
    expect(screen.getByText('Le premier bonjour')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tout déplier' }))
    expect(screen.getByText('Trois phrases')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tout replier' }))
    expect(screen.queryByText('Le premier bonjour')).toBeNull()
  })

  it('edits an act in a dialog with its fields named, and adds the next one the same way', async () => {
    vi.mocked(services.enregistrerModeleActe).mockResolvedValue()
    rendre([])
    await screen.findByRole('heading', { name: 'Tenir sa ligne' })
    await userEvent.click(screen.getAllByRole('button', { name: "Modifier l'acte" })[1]!)
    const dialogue = screen.getByRole('dialog', { name: "Modifier l'acte" })
    expect(dialogue).toHaveTextContent('Acte 2')
    const titre = screen.getByLabelText('Titre')
    expect(titre).toHaveValue('Tenir sa ligne')
    await userEvent.clear(titre)
    await userEvent.type(titre, 'Tenir bon')
    await userEvent.type(screen.getByLabelText('Objectif'), 'Finir sa phrase.')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(services.enregistrerModeleActe).toHaveBeenCalled())
    expect(vi.mocked(services.enregistrerModeleActe).mock.calls[0]?.[0]).toMatchObject({
      ordre: 2,
      titre: 'Tenir bon',
      objectif: 'Finir sa phrase.',
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await userEvent.click(screen.getByRole('button', { name: 'Ajouter un acte' }))
    expect(screen.getByRole('dialog', { name: 'Ajouter un acte' })).toHaveTextContent('Acte 3')
    expect(screen.getByLabelText('Titre')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  })

  it('deletes an empty act from its window after confirming, and says how while défis are in it', async () => {
    vi.mocked(services.supprimerModeleActe).mockResolvedValue()
    const vide: ModeleActe = {
      ordre: 5,
      titre: 'Test',
      sous_titre: null,
      objectif: null,
      cree_le: 'x',
      modifie_le: 'x',
    }
    rendre([], [...ACTES, vide])
    // Numbered by its place: the third act, though it is stored as the fifth.
    expect(await screen.findByText(/Acte 3 · 0 défis/)).toBeInTheDocument()
    // No bin on the acts themselves: deleting is in the act's window.
    expect(screen.queryByRole('button', { name: /^Supprimer l'acte/ })).toBeNull()

    await userEvent.click(screen.getAllByRole('button', { name: "Modifier l'acte" })[0]!)
    const plein = screen.getByRole('dialog', { name: "Modifier l'acte" })
    expect(plein).toHaveTextContent(
      "Pour supprimer l'acte, déplace d'abord ses 2 défis dans un autre acte.",
    )
    expect(within(plein).queryByRole('button', { name: "Supprimer l'acte" })).toBeNull()
    await userEvent.click(within(plein).getByRole('button', { name: 'Annuler' }))

    await userEvent.click(screen.getAllByRole('button', { name: "Modifier l'acte" })[2]!)
    await userEvent.click(
      within(screen.getByRole('dialog', { name: "Modifier l'acte" })).getByRole('button', {
        name: "Supprimer l'acte",
      }),
    )
    expect(screen.getByText("Supprimer l'acte « Test » ?")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    await waitFor(() => expect(services.supprimerModeleActe).toHaveBeenCalled())
    expect(vi.mocked(services.supprimerModeleActe).mock.calls[0]?.[0]).toBe(5)
  })
})
