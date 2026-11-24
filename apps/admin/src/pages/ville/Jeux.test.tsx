import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Activite, Lieu } from '@leq/domaine'
import { ToastProvider } from '../../composants/Toasts'
import * as services from '../../services/ville'
import { Jeux } from './Jeux'

// The games of the city: listed by place with their scenes, created by voice from nothing and
// written only on « Créer le jeu », and a game that has scenes keeps its type.

vi.mock('../../services/ville', () => ({
  clesVille: {
    lieux: ['ville', 'lieux'],
    activites: ['ville', 'activites'],
    nombresScenes: ['ville', 'nombresScenes'],
  },
  chargerLieux: vi.fn(),
  chargerActivites: vi.fn(),
  chargerNombresScenes: vi.fn(),
  creerActivite: vi.fn(),
  modifierActivite: vi.fn(),
  dicterActivite: vi.fn(),
}))

const lieu = (cle: string, nom: string, ordre: number): Lieu => ({
  cle,
  nom,
  description: '',
  contexte: 'quotidien',
  carriere: null,
  hote: null,
  bloc: null,
  reglages: null,
  ouverture: { genre: 'toujours' },
  porte: false,
  ordre,
  provisoire: true,
  actif: true,
})

const MARCHANDER: Activite = {
  id: '00000000-0000-4000-8000-000000000001',
  cle: 'marchander',
  lieu: 'marche',
  titre: 'Marchander',
  description: 'Obtiens le bon prix en restant aimable.',
  mecanique: 'dialoguer',
  competences: ['Présence', 'Tenue'],
  ordre: 2,
  provisoire: true,
  actif: true,
}

const ARGUMENT: Activite = {
  ...MARCHANDER,
  id: '00000000-0000-4000-8000-000000000002',
  cle: 'bon_argument',
  titre: 'Le bon argument',
  description: 'Trouve celui qui parle à chacun.',
  mecanique: 'choisir',
  competences: ['Structure'],
  ordre: 3,
  actif: false,
}

const TAPIS: Activite = {
  ...MARCHANDER,
  id: '00000000-0000-4000-8000-000000000003',
  cle: 'le_tapis',
  titre: 'Le tapis',
  description: "Négocie le prix d'un tapis.",
  competences: ['Tenue'],
  ordre: 4,
  provisoire: false,
}

function rendre() {
  vi.mocked(services.chargerLieux).mockResolvedValue([
    lieu('marche', 'Marché', 6),
    lieu('cafe', 'Café', 2),
  ])
  vi.mocked(services.chargerActivites).mockResolvedValue([MARCHANDER, ARGUMENT])
  vi.mocked(services.chargerNombresScenes).mockResolvedValue(
    new Map([[MARCHANDER.id, { publiques: 12, total: 13 }]]),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Jeux />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => vi.clearAllMocks())

describe('Jeux', () => {
  it('lists the games by place, each with its type, its skills and its scenes', async () => {
    rendre()
    const cafe = await screen.findByRole('button', { name: /Café/ })
    expect(cafe).toHaveTextContent('Aucun jeu')
    const marche = screen.getByRole('button', { name: /Marché/ })
    expect(marche).toHaveTextContent('2 jeux')
    await userEvent.click(marche)

    expect(screen.getByRole('button', { name: 'Marchander' })).toBeInTheDocument()
    expect(screen.getByText('La conversation')).toBeInTheDocument()
    expect(screen.getByText('Présence, Tenue')).toBeInTheDocument()
    expect(screen.getByText('12 scènes')).toBeInTheDocument()
    expect(screen.getByText('Le choix')).toBeInTheDocument()
    expect(screen.getByText('Aucune scène')).toBeInTheDocument()
    expect(screen.getByText('Hors ligne')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Créer une scène' })).toHaveAttribute(
      'href',
      '/ville/creer?activite=bon_argument',
    )

    await userEvent.click(cafe)
    expect(screen.getByText('Aucun jeu dans ce lieu.')).toBeInTheDocument()
  })

  it('creates a game she describes, after the last game of its place, and leads to its first scene', async () => {
    vi.mocked(services.dicterActivite).mockResolvedValue({
      texte: "Un jeu au marché où on négocie le prix d'un tapis.",
      activite: {
        lieu: 'marche',
        mecanique: 'dialoguer',
        titre: 'Le tapis',
        description: "Négocie le prix d'un tapis.",
        competences: ['Tenue'],
      },
      incompris: [],
    })
    vi.mocked(services.creerActivite).mockResolvedValue(TAPIS)
    rendre()
    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau jeu' }))
    const dialogue = screen.getByRole('dialog')
    await userEvent.type(
      within(dialogue).getByLabelText('Ou écris-le'),
      "Un jeu au marché où on négocie le prix d'un tapis.",
    )
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Préparer le jeu' }))
    expect(services.dicterActivite).toHaveBeenCalledWith(
      { audio: null, texte: "Un jeu au marché où on négocie le prix d'un tapis." },
      { activite: null, mecaniqueFixe: false },
    )
    expect(await within(dialogue).findByDisplayValue('Le tapis')).toBeInTheDocument()
    expect(within(dialogue).getByLabelText('Lieu')).toHaveValue('marche')
    expect(within(dialogue).getByLabelText('Type de jeu')).toHaveValue('dialoguer')
    expect(within(dialogue).getByLabelText('Position')).toHaveValue('4')
    expect(within(dialogue).getByRole('checkbox', { name: 'Tenue' })).toBeChecked()
    expect(services.creerActivite).not.toHaveBeenCalled()

    await userEvent.click(within(dialogue).getByRole('button', { name: 'Créer le jeu' }))
    await waitFor(() => expect(services.creerActivite).toHaveBeenCalled())
    expect(vi.mocked(services.creerActivite).mock.calls[0]?.[0]).toEqual({
      lieu: 'marche',
      mecanique: 'dialoguer',
      titre: 'Le tapis',
      description: "Négocie le prix d'un tapis.",
      competences: ['Tenue'],
      ordre: 4,
      actif: true,
    })
    expect(await within(dialogue).findByText(/Le tapis.*est créé/)).toBeInTheDocument()
    expect(
      within(dialogue).getByText('Il apparaîtra dans la ville avec sa première scène.'),
    ).toBeInTheDocument()
    expect(within(dialogue).getByRole('link', { name: 'Créer sa première scène' })).toHaveAttribute(
      'href',
      '/ville/creer?activite=le_tapis',
    )
  })

  it('says what is missing before creating anything', async () => {
    rendre()
    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau jeu' }))
    const dialogue = screen.getByRole('dialog')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Créer le jeu' }))
    expect(within(dialogue).getByText('Choisis un lieu.')).toBeInTheDocument()
    expect(within(dialogue).getByText('Choisis un type de jeu.')).toBeInTheDocument()
    expect(within(dialogue).getByText('Coche une compétence au moins.')).toBeInTheDocument()
    expect(services.creerActivite).not.toHaveBeenCalled()
  })

  it('opens a new game in the place it was asked from', async () => {
    rendre()
    await userEvent.click(await screen.findByRole('button', { name: /Café/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Créer un jeu ici' }))
    const dialogue = screen.getByRole('dialog')
    expect(within(dialogue).getByLabelText('Lieu')).toHaveValue('cafe')
    expect(within(dialogue).getByLabelText('Position')).toHaveValue('1')
  })

  it('keeps the place and the type of a game that has scenes, and saves the rest', async () => {
    vi.mocked(services.modifierActivite).mockResolvedValue()
    rendre()
    await userEvent.click(await screen.findByRole('button', { name: /Marché/ }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Modifier' })[0]!)
    const dialogue = screen.getByRole('dialog')
    expect(within(dialogue).getByLabelText('Type de jeu')).toBeDisabled()
    expect(within(dialogue).getByLabelText('Lieu')).toBeDisabled()
    expect(
      within(dialogue).getByText('Le jeu a déjà 13 scènes, son lieu et son type ne changent plus.'),
    ).toBeInTheDocument()
    await userEvent.click(within(dialogue).getByRole('checkbox', { name: 'Débit' }))
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(services.modifierActivite).toHaveBeenCalled())
    const [modification] = vi.mocked(services.modifierActivite).mock.calls[0]!
    expect(modification).toEqual({
      id: MARCHANDER.id,
      valeur: {
        lieu: 'marche',
        titre: 'Marchander',
        description: 'Obtiens le bon prix en restant aimable.',
        competences: ['Présence', 'Tenue', 'Débit'],
        ordre: 2,
        actif: true,
      },
    })
  })
})
