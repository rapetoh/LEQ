import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FormuleDetail, Profil } from '@leq/domaine'
import { ToastProvider } from '../../composants/Toasts'
import { finOffre } from '../../modele/offres'
import * as formules from '../../services/formules'
import * as services from '../../services/utilisateurs'
import { Utilisateurs } from './Utilisateurs'

// Rebecca gives Complet to the students of her course: each person shows the plan offered, she
// offers it for a time or for good, and removing it says what the person keeps.

vi.mock('../../services/utilisateurs', () => ({
  cleRequeteProfils: ['profils'],
  cleRequeteSuspensions: ['suspensions'],
  cleRequeteComptes: ['comptes_admin'],
  cleRequeteAbonnements: ['abonnements', 'personnes'],
  chargerProfils: vi.fn(),
  chargerSuspensions: vi.fn(),
  chargerComptes: vi.fn(),
  chargerAbonnements: vi.fn(),
  suspendreCompte: vi.fn(),
  reactiverCompte: vi.fn(),
  offrirFormule: vi.fn(),
  retirerOffre: vi.fn(),
}))

vi.mock('../../services/formules', () => ({
  cleRequeteFormules: ['formules'],
  chargerFormules: vi.fn(),
}))

const profil = (
  id: string,
  prenom: string | null,
  role: 'utilisateur' | 'admin' = 'utilisateur',
): Profil => ({
  id,
  prenom,
  region: null,
  fuseau_horaire: null,
  avatar_chemin: null,
  publier_sous_prenom: false,
  role,
  suspendu_le: null,
  notif_rappel: false,
  notif_serie: false,
  notif_social: false,
  notif_annonces: false,
  heure_rappel: '21:30',
  suppression_demandee_le: null,
  visible_en_ville: true,
  adresse: null,
  cree_le: '2026-10-01T10:00:00Z',
  modifie_le: '2026-10-01T10:00:00Z',
})

const formule = (cle: string, nom: string, ordre: number): FormuleDetail => ({
  cle,
  nom,
  ordre,
  etapes_par_jour: 0,
  scenes_parlees_par_jour: 0,
  debats_par_mois: 0,
  duree_debat_s: 300,
  acces_communaute: false,
  produit_store: null,
  actif: true,
})

const ALIX = '00000000-0000-4000-8000-00000000000a'
const BEA = '00000000-0000-4000-8000-00000000000b'
const CHLOE = '00000000-0000-4000-8000-00000000000c'
const REBECCA = '00000000-0000-4000-8000-0000000000ad'

function rendre() {
  vi.mocked(services.chargerProfils).mockResolvedValue([
    profil(ALIX, 'Alix'),
    profil(BEA, 'Bea'),
    profil(CHLOE, 'Chloé'),
    profil(REBECCA, 'Rebecca', 'admin'),
  ])
  vi.mocked(services.chargerSuspensions).mockResolvedValue([])
  vi.mocked(services.chargerComptes).mockResolvedValue(
    new Map([[CHLOE, { email: 'chloe@exemple.fr', anonyme: false }]]),
  )
  vi.mocked(formules.chargerFormules).mockResolvedValue([
    formule('gratuit', 'Gratuit', 1),
    formule('complet', 'Complet', 2),
  ])
  vi.mocked(services.chargerAbonnements).mockResolvedValue([
    { utilisateur_id: ALIX, formule: 'complet', source: 'manuel', actif_jusqu_a: null },
    {
      utilisateur_id: BEA,
      formule: 'complet',
      source: 'manuel',
      actif_jusqu_a: new Date(2099, 2, 12, 23, 59).toISOString(),
    },
    { utilisateur_id: BEA, formule: 'complet', source: 'revenuecat', actif_jusqu_a: null },
  ])
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Utilisateurs />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

const ligneDe = (prenom: string) => screen.getByText(prenom).closest('div[class]')!.parentElement!

beforeEach(() => vi.clearAllMocks())

describe('Utilisateurs, the plans offered', () => {
  it('shows the plan offered, with its end when it has one', async () => {
    rendre()
    expect(await screen.findByText('Complet offert')).toBeInTheDocument()
    expect(screen.getByText("Complet offert jusqu'au 12 mars 2099")).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: "Retirer l'offre" })).toHaveLength(2)
    expect(await screen.findAllByRole('button', { name: 'Offrir Complet' })).toHaveLength(1)
  })

  it('offers Complet for the time she chooses, and says until when before sending', async () => {
    vi.mocked(services.offrirFormule).mockResolvedValue()
    rendre()
    await userEvent.click(await screen.findByRole('button', { name: 'Offrir Complet' }))
    const dialogue = screen.getByRole('dialog', { name: 'Offrir Complet à Chloé' })
    expect(within(dialogue).getByText('chloe@exemple.fr')).toBeInTheDocument()
    const envoyer = within(dialogue).getByRole('button', { name: 'Offrir Complet' })
    expect(envoyer).toBeDisabled()

    await userEvent.click(within(dialogue).getByLabelText('3 mois'))
    expect(within(dialogue).getByRole('status')).toHaveTextContent(/^Chloé aura Complet jusqu'au /)
    await userEvent.click(within(dialogue).getByLabelText('Sans date de fin'))
    expect(within(dialogue).getByRole('status')).toHaveTextContent(
      'Chloé aura Complet sans date de fin.',
    )
    await userEvent.click(within(dialogue).getByLabelText('3 mois'))
    await userEvent.click(envoyer)

    await waitFor(() => expect(services.offrirFormule).toHaveBeenCalled())
    const [demande] = vi.mocked(services.offrirFormule).mock.calls[0]!
    expect(demande).toEqual({
      utilisateur: CHLOE,
      formule: 'complet',
      jusquA: finOffre('trois_mois', new Date()),
    })
    expect(await screen.findByText('Complet offert à Chloé.')).toBeInTheDocument()
  })

  it('says what a person keeps before removing the offer', async () => {
    vi.mocked(services.retirerOffre).mockResolvedValue()
    rendre()
    await screen.findByText('Complet offert')
    await userEvent.click(within(ligneDe('Bea')).getByRole('button', { name: "Retirer l'offre" }))
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Bea garde la formule Complet grâce à son abonnement.',
    )
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }),
    )

    await userEvent.click(within(ligneDe('Alix')).getByRole('button', { name: "Retirer l'offre" }))
    const dialogue = screen.getByRole('dialog')
    expect(dialogue).toHaveTextContent('Alix repasse à la formule Gratuit.')
    await userEvent.click(within(dialogue).getByRole('button', { name: "Retirer l'offre" }))
    await waitFor(() => expect(services.retirerOffre).toHaveBeenCalled())
    expect(vi.mocked(services.retirerOffre).mock.calls[0]?.[0]).toBe(ALIX)
    expect(await screen.findByText('Offre retirée.')).toBeInTheDocument()
  })
})
