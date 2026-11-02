import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ScenarioSchema, type Activite, type Lieu, type ScenarioRow } from '@leq/domaine'
import { ToastProvider } from '../../composants/Toasts'
import * as services from '../../services/ville'
import { Scenes } from './Scenes'

vi.mock('../../services/ville', () => ({
  clesVille: {
    lieux: ['ville', 'lieux'],
    activites: ['ville', 'activites'],
    scenes: ['ville', 'scenes'],
  },
  chargerScenes: vi.fn(),
  chargerActivites: vi.fn(),
  chargerLieux: vi.fn(),
  modifierScene: vi.fn(),
}))

const lieu = (cle: string, nom: string, ordre: number): Lieu => ({
  cle,
  nom,
  description: '',
  contexte: 'public',
  carriere: null,
  hote: null,
  bloc: null,
  reglages: null,
  ouverture: { genre: 'toujours' },
  ordre,
  provisoire: true,
  actif: true,
})

const activite = (id: string, cle: string, titre: string, lieu: string): Activite => ({
  id,
  cle,
  lieu,
  titre,
  description: '',
  mecanique: 'dialoguer',
  competences: [],
  ordre: 1,
  provisoire: true,
  actif: true,
})

const contenu = (accroche: string) =>
  ScenarioSchema.parse({
    version: 1,
    accroche,
    situation: 'Une situation.',
    decor: { cle: 'marche', distribution: [{ personnage: 'toi', place: 'client' }] },
    etapes: [
      {
        mecanique: 'tenir',
        consigne: 'Retiens les passants.',
        sujet: 'Les fraises',
        duree_s: 60,
        objectif: 0.5,
        conseil: 'Parle plus fort.',
      },
    ],
  })

const SCENES: ScenarioRow[] = [
  {
    id: 's1',
    cle: 'fraises',
    activite_id: 'a1',
    titre: 'Les fraises',
    contenu: contenu('Vends tes fraises avant midi.'),
    origine: 'banque',
    proprietaire_id: null,
    publie_le: null,
    provisoire: true,
    actif: true,
  },
  {
    id: 's2',
    cle: 'coq',
    activite_id: 'a2',
    titre: "L'affaire du coq",
    contenu: contenu('Le coq de Mme Fontaine.'),
    origine: 'rebecca',
    proprietaire_id: null,
    publie_le: null,
    provisoire: false,
    actif: false,
  },
]

function rendre() {
  vi.mocked(services.chargerScenes).mockResolvedValue(SCENES)
  vi.mocked(services.chargerActivites).mockResolvedValue([
    activite('a1', 'criee', 'La criée', 'marche'),
    activite('a2', 'plaider', 'Plaider', 'tribunal'),
  ])
  vi.mocked(services.chargerLieux).mockResolvedValue([
    lieu('tribunal', 'Tribunal', 1),
    lieu('marche', 'Marché', 2),
  ])
  vi.mocked(services.modifierScene).mockResolvedValue()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Scenes />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('Scenes', () => {
  it('lists the scenes in the order of the city, with where each comes from', async () => {
    rendre()
    const titres = await screen.findAllByRole('button', { name: /fraises|coq/ })
    expect(titres.map((b) => b.textContent)).toEqual(["L'affaire du coq", 'Les fraises'])
    expect(screen.getByText('Écrite par toi')).toBeInTheDocument()
    expect(screen.getByText('Provisoire')).toBeInTheDocument()
    expect(screen.getByText('Tribunal · Plaider', { selector: 'p' })).toBeInTheDocument()
  })

  it('filters by place', async () => {
    rendre()
    await screen.findByText('Les fraises')
    await userEvent.selectOptions(screen.getByLabelText('Lieu'), 'marche')
    expect(screen.queryByText("L'affaire du coq")).toBeNull()
    expect(screen.getByText('1 scène')).toBeInTheDocument()
  })

  it('puts a scene back online with its switch', async () => {
    rendre()
    await screen.findByText('Les fraises')
    await userEvent.click(screen.getByRole('switch', { name: /affaire du coq/ }))
    await waitFor(() =>
      expect(services.modifierScene).toHaveBeenCalledWith(
        { id: 's2', valeur: { actif: true } },
        expect.anything(),
      ),
    )
  })

  it('saves her texts, checked and set in French typography, and makes the scene hers', async () => {
    rendre()
    await userEvent.click(await screen.findByRole('button', { name: 'Les fraises' }))
    const dialogue = screen.getByRole('dialog')
    const accroche = within(dialogue).getByLabelText('Accroche')
    await userEvent.clear(accroche)
    await userEvent.type(accroche, 'Qui veut mes fraises ?')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(services.modifierScene).toHaveBeenCalled())
    const [modification] = vi.mocked(services.modifierScene).mock.calls[0]!
    expect(modification.id).toBe('s1')
    expect(modification.valeur.provisoire).toBe(false)
    expect(modification.valeur.contenu?.accroche).toBe('Qui veut mes fraises ?')
  })

  it('refuses a long dash and writes nothing', async () => {
    rendre()
    await userEvent.click(await screen.findByRole('button', { name: 'Les fraises' }))
    const dialogue = screen.getByRole('dialog')
    const consigne = within(dialogue).getByLabelText('Consigne')
    await userEvent.clear(consigne)
    await userEvent.type(consigne, 'Retiens-les — tous.')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Enregistrer' }))
    expect(
      within(dialogue).getByText('Remplace le tiret long par une virgule ou un point.'),
    ).toBeInTheDocument()
    expect(services.modifierScene).not.toHaveBeenCalled()
  })
})
