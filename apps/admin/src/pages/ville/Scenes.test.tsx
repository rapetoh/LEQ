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
    personnages: ['ville', 'personnages'],
  },
  chargerScenes: vi.fn(),
  chargerActivites: vi.fn(),
  chargerLieux: vi.fn(),
  chargerPersonnages: vi.fn(),
  modifierScene: vi.fn(),
  dicterScene: vi.fn(),
}))

// The 3D page is a browser canvas: here it is only a frame.
vi.mock('../../composants/ville/ApercuVille', () => ({
  ApercuVille: ({ titre }: { titre: string }) => <div role="img" aria-label={titre} />,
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
  porte: false,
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
  vi.mocked(services.chargerPersonnages).mockResolvedValue([])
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

/** Rendered with every place opened, the way she reads one place after another. */
async function rendreOuvert() {
  rendre()
  const lieux = await screen.findAllByRole('button', { expanded: false })
  for (const l of lieux) await userEvent.click(l)
}

describe('Scenes', () => {
  it('folds each place to one line until she opens it', async () => {
    rendre()
    const tribunal = await screen.findByRole('button', { name: /Tribunal/ })
    expect(tribunal).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText("L'affaire du coq")).toBeNull()
    await userEvent.click(tribunal)
    expect(tribunal).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText("L'affaire du coq")).toBeInTheDocument()
    expect(screen.queryByText('Les fraises')).toBeNull()
  })

  it('lists the scenes by place and activity, in the order of the city', async () => {
    await rendreOuvert()
    const titres = await screen.findAllByRole('button', { name: /fraises|coq/ })
    expect(titres.map((b) => b.textContent)).toEqual(["L'affaire du coq", 'Les fraises'])
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      expect.stringContaining('Tribunal'),
      expect.stringContaining('Marché'),
    ])
    expect(screen.getByRole('heading', { level: 3, name: 'Plaider' })).toBeInTheDocument()
    // The scenes to review are counted once; only the others carry a badge.
    expect(screen.getByText('2 scènes, dont 1 à relire')).toBeInTheDocument()
    expect(screen.getByText('Écrite par toi')).toBeInTheDocument()
    expect(screen.queryByText('À relire', { selector: 'span' })).toBeNull()
  })

  it('filters by place', async () => {
    await rendreOuvert()
    await screen.findByText('Les fraises')
    await userEvent.selectOptions(screen.getByLabelText('Lieu'), 'marche')
    expect(screen.queryByText("L'affaire du coq")).toBeNull()
    expect(screen.getByText('1 scène à relire')).toBeInTheDocument()
  })

  it('puts a scene back online with its switch', async () => {
    await rendreOuvert()
    await screen.findByText('Les fraises')
    await userEvent.click(screen.getByRole('switch', { name: /affaire du coq/ }))
    await waitFor(() =>
      expect(services.modifierScene).toHaveBeenCalledWith(
        { id: 's2', valeur: { actif: true } },
        expect.anything(),
      ),
    )
  })

  it('opens a scene to review and validates it as it is', async () => {
    await rendreOuvert()
    await userEvent.click(await screen.findByRole('button', { name: 'Les fraises' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Les fraises' }),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Valider la scène' }))
    await waitFor(() =>
      expect(services.modifierScene).toHaveBeenCalledWith({
        id: 's1',
        valeur: expect.objectContaining({ provisoire: false }) as unknown,
      }),
    )
  })

  it('sends her words with the scene, kept in its activity', async () => {
    await rendreOuvert()
    vi.mocked(services.dicterScene).mockReturnValue(new Promise(() => {}))
    await userEvent.click(await screen.findByRole('button', { name: 'Les fraises' }))
    await userEvent.type(await screen.findByRole('textbox'), 'Plus de fraises.')
    await userEvent.click(screen.getByRole('button', { name: 'Mettre à jour la scène' }))
    const [entree, contexte] = vi.mocked(services.dicterScene).mock.calls[0]!
    expect(entree.texte).toBe('Plus de fraises.')
    expect(contexte.activite).toBe('criee')
    expect(contexte.brouillon?.titre).toBe('Les fraises')
  })

  it('saves her texts, checked and set in French typography, and makes the scene hers', async () => {
    await rendreOuvert()
    await userEvent.click(await screen.findByRole('button', { name: 'Les fraises' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier les textes' }))
    const dialogue = screen.getByRole('dialog')
    const accroche = within(dialogue).getByLabelText('Accroche')
    await userEvent.clear(accroche)
    await userEvent.type(accroche, 'Qui veut mes fraises ?')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Appliquer' }))
    expect(services.modifierScene).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(services.modifierScene).toHaveBeenCalled())
    const [modification] = vi.mocked(services.modifierScene).mock.calls[0]!
    expect(modification.id).toBe('s1')
    expect(modification.valeur.provisoire).toBe(false)
    expect(modification.valeur.contenu?.accroche).toBe('Qui veut mes fraises ?')
  })

  it('refuses a long dash and writes nothing', async () => {
    await rendreOuvert()
    await userEvent.click(await screen.findByRole('button', { name: 'Les fraises' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier les textes' }))
    const dialogue = screen.getByRole('dialog')
    const consigne = within(dialogue).getByLabelText('Consigne')
    await userEvent.clear(consigne)
    await userEvent.type(consigne, 'Retiens-les — tous.')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Appliquer' }))
    expect(
      within(dialogue).getByText('Remplace le tiret long par une virgule ou un point.'),
    ).toBeInTheDocument()
    expect(services.modifierScene).not.toHaveBeenCalled()
  })
})
