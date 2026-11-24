import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import {
  ScenarioSchema,
  type Activite,
  type Lieu,
  type Personnage,
  type ReponseDicteeScene,
} from '@leq/domaine'
import { SessionContext } from '../../auth/sessionContext'
import { ToastProvider } from '../../composants/Toasts'
import * as services from '../../services/ville'
import { Creer } from './Creer'

vi.mock('../../services/ville', () => ({
  clesVille: {
    lieux: ['ville', 'lieux'],
    activites: ['ville', 'activites'],
    personnages: ['ville', 'personnages'],
    scenes: ['ville', 'scenes'],
  },
  chargerLieux: vi.fn(),
  chargerActivites: vi.fn(),
  chargerPersonnages: vi.fn(),
  dicterScene: vi.fn(),
  publierScene: vi.fn(),
}))

// The 3D page is a browser canvas: here it is only a frame that receives the command.
vi.mock('../../composants/ville/ApercuVille', () => ({
  ApercuVille: ({ titre }: { titre: string }) => <div role="img" aria-label={titre} />,
}))

const LIEU: Lieu = {
  cle: 'marche',
  nom: 'Marché',
  description: 'Vends à la criée.',
  contexte: 'quotidien',
  carriere: null,
  hote: 'mamadou',
  bloc: null,
  reglages: null,
  ouverture: { genre: 'toujours' },
  porte: false,
  ordre: 1,
  provisoire: true,
  actif: true,
}

const ACTIVITE: Activite = {
  id: '00000000-0000-4000-8000-000000000001',
  cle: 'marchander',
  lieu: 'marche',
  titre: 'Marchander',
  description: 'Obtiens le bon prix.',
  mecanique: 'dialoguer',
  competences: [],
  ordre: 1,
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

const reponse = (accroche: string): ReponseDicteeScene => ({
  texte: 'Au marché, un vélo trop cher.',
  brouillon: {
    titre: 'Le vélo de Mamadou',
    activite: 'marchander',
    scenario: ScenarioSchema.parse({
      version: 1,
      accroche,
      situation: 'Il en demande 180 €, tu as 150 €.',
      decor: {
        cle: 'marche',
        distribution: [
          { personnage: 'mamadou', place: 'vendeur' },
          { personnage: 'toi', place: 'client' },
        ],
      },
      etapes: [
        {
          mecanique: 'dialoguer',
          consigne: 'Obtiens le vélo pour 150 €.',
          avec: 'mamadou',
          objectif: 'Le vélo pour 150 €.',
          ouverture: 'Il est beau, hein ?',
          coulisses: "Il cède si on parle de l'entretien.",
          reussite: 'Il accepte 150 € ou moins.',
          conseil: 'Parle du vélo avant le prix.',
        },
      ],
    }),
  },
  questions: ['Mamadou cède-t-il à 150 € ?'],
  incompris: [],
  alertes: [],
  corrections: [{ chemin: 'etapes.0.consigne', raison: 'plus court' }],
})

function rendre(activites: Activite[] = [ACTIVITE], adresse = '/ville/creer') {
  vi.mocked(services.chargerLieux).mockResolvedValue([LIEU])
  vi.mocked(services.chargerActivites).mockResolvedValue(activites)
  vi.mocked(services.chargerPersonnages).mockResolvedValue([MAMADOU])
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const session = { user: { id: '00000000-0000-4000-8000-0000000000aa' } } as Session
  return render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider
        value={{ statut: 'pret', session, deconnecter: () => Promise.resolve() }}
      >
        <ToastProvider>
          <MemoryRouter initialEntries={[adresse]}>
            <Creer />
          </MemoryRouter>
        </ToastProvider>
      </SessionContext.Provider>
    </QueryClientProvider>,
  )
}

describe('Creer', () => {
  it('drafts a scene from her words and shows it read step by step, beside its decor', async () => {
    vi.mocked(services.dicterScene).mockResolvedValue(reponse('Mamadou vend un vélo trop cher.'))
    rendre()
    await userEvent.type(await screen.findByRole('textbox'), 'Au marché, un vélo trop cher.')
    await userEvent.click(screen.getByRole('button', { name: 'Préparer la scène' }))

    expect(await screen.findByRole('heading', { name: 'Le vélo de Mamadou' })).toBeInTheDocument()
    expect(services.dicterScene).toHaveBeenCalledWith(
      { audio: null, texte: 'Au marché, un vélo trop cher.' },
      { brouillon: null, activite: null },
    )
    expect(screen.getByRole('img', { name: 'Aperçu du décor' })).toBeInTheDocument()
    expect(screen.getAllByText('Mamadou', { selector: 'dd' })).toHaveLength(2)
    expect(screen.getByText('Obtiens le vélo pour 150 €.')).toBeInTheDocument()
    // The second reading corrects silently: Rebecca reads the result, not its history.
    expect(screen.queryByText(/relecture/)).toBeNull()
    expect(screen.getByText('Mamadou cède-t-il à 150 € ?')).toBeInTheDocument()
  })

  it('sends her correction with the draft, then publishes the scene as hers', async () => {
    vi.mocked(services.dicterScene)
      .mockResolvedValueOnce(reponse('Mamadou vend un vélo trop cher.'))
      .mockResolvedValueOnce(reponse('Mamadou ne veut pas baisser son prix.'))
    vi.mocked(services.publierScene).mockResolvedValue({ id: 's9' } as never)
    rendre()
    await userEvent.type(await screen.findByRole('textbox'), 'Un vélo.')
    await userEvent.click(screen.getByRole('button', { name: 'Préparer la scène' }))
    await screen.findByRole('heading', { name: 'Le vélo de Mamadou' })

    await userEvent.type(screen.getByRole('textbox'), 'Rends-le plus dur.')
    await userEvent.click(screen.getByRole('button', { name: 'Mettre à jour la scène' }))
    expect(await screen.findByText('Mamadou ne veut pas baisser son prix.')).toBeInTheDocument()
    const [, contexte] = vi.mocked(services.dicterScene).mock.calls[1]!
    expect(contexte.activite).toBe('marchander')
    expect(contexte.brouillon?.scenario.accroche).toBe('Mamadou vend un vélo trop cher.')

    await userEvent.click(screen.getByRole('button', { name: 'Publier la scène' }))
    await waitFor(() =>
      expect(services.publierScene).toHaveBeenCalledWith({
        brouillon: expect.objectContaining({ titre: 'Le vélo de Mamadou' }) as unknown,
        activiteId: ACTIVITE.id,
        creePar: '00000000-0000-4000-8000-0000000000aa',
      }),
    )
    expect(await screen.findByText(/Le vélo de Mamadou.*est en ligne/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir la scène' })).toHaveAttribute(
      'href',
      '/ville/scenes?scene=s9',
    )
  })

  it('rewrites the draft for another activity with no words, and asks before starting over', async () => {
    const PLAIDER: Activite = {
      ...ACTIVITE,
      id: '00000000-0000-4000-8000-000000000002',
      cle: 'plaider',
      titre: 'Plaider',
    }
    vi.mocked(services.chargerActivites).mockResolvedValue([ACTIVITE, PLAIDER])
    vi.mocked(services.dicterScene).mockResolvedValue(reponse('Mamadou vend un vélo trop cher.'))
    rendre([ACTIVITE, PLAIDER])
    await userEvent.type(await screen.findByRole('textbox'), 'Un vélo.')
    await userEvent.click(screen.getByRole('button', { name: 'Préparer la scène' }))
    await screen.findByRole('heading', { name: 'Le vélo de Mamadou' })

    const miseAJour = screen.getByRole('button', { name: 'Mettre à jour la scène' })
    expect(miseAJour).toBeDisabled()
    await userEvent.selectOptions(screen.getByLabelText('Jeu'), 'plaider')
    expect(miseAJour).toBeEnabled()
    await userEvent.click(miseAJour)
    await waitFor(() => expect(services.dicterScene).toHaveBeenCalledTimes(2))
    expect(vi.mocked(services.dicterScene).mock.calls[1]![1].activite).toBe('plaider')

    await userEvent.click(await screen.findByRole('button', { name: 'Recommencer' }))
    const dialogue = screen.getByRole('dialog')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Garder la scène' }))
    expect(screen.getByRole('heading', { name: 'Le vélo de Mamadou' })).toBeInTheDocument()
  })

  it('opens with the game chosen when it comes from a new game, offline ones included', async () => {
    const TAPIS: Activite = {
      ...ACTIVITE,
      id: '00000000-0000-4000-8000-000000000003',
      cle: 'tapis',
      titre: 'Le tapis',
      actif: false,
    }
    vi.mocked(services.dicterScene).mockResolvedValue(reponse('Mamadou vend un tapis.'))
    rendre([ACTIVITE, TAPIS], '/ville/creer?activite=tapis')
    expect(await screen.findByLabelText('Jeu')).toHaveValue('tapis')
    await userEvent.type(screen.getByRole('textbox'), 'Un tapis trop cher.')
    await userEvent.click(screen.getByRole('button', { name: 'Préparer la scène' }))
    await waitFor(() =>
      expect(services.dicterScene).toHaveBeenCalledWith(
        { audio: null, texte: 'Un tapis trop cher.' },
        { brouillon: null, activite: 'tapis' },
      ),
    )
  })

  it('leaves the game to her words when the address names one the city does not have', async () => {
    rendre([ACTIVITE], '/ville/creer?activite=disparu')
    expect(await screen.findByLabelText('Jeu')).toHaveValue('')
  })

  it('keeps « Publier » off while the opening is longer than the phone shows', async () => {
    vi.mocked(services.dicterScene).mockResolvedValue(reponse('a'.repeat(95)))
    rendre()
    await userEvent.type(await screen.findByRole('textbox'), 'Un vélo.')
    await userEvent.click(screen.getByRole('button', { name: 'Préparer la scène' }))
    await screen.findByRole('heading', { name: 'Le vélo de Mamadou' })
    expect(screen.getByRole('button', { name: 'Publier la scène' })).toBeDisabled()
    expect(screen.getByText(/Accroche.*95 caractères, 90 au plus/)).toBeInTheDocument()
  })
})
