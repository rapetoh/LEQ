import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import * as services from '../services/tableauDeBord'
import type { Tableau } from '../services/tableauDeBord'
import { Accueil } from './Accueil'

vi.mock('../services/tableauDeBord', () => ({
  cleRequeteTableau: ['tableau_de_bord'],
  chargerTableau: vi.fn(),
}))

const semaine = (n: number) => ({
  prises: n,
  personnes: n,
  defis_valides: n,
  parties: n,
  comptes: n,
})

function tableau(surcharges: Partial<Tableau> = {}): Tableau {
  return {
    a_traiter: { moderation: 0, echanges: 0, demandes_donnees: 0 },
    semaine: semaine(3),
    semaines: [0, 1, 2, 3, 4, 5, 6, 3].map((n, i) => ({
      debut: `2026-10-${10 + i}`,
      ...semaine(n),
    })),
    etat: {
      drapeaux: { ville: true, quartier: true, arene: false, duels: true, face_a_face: true },
      sujet_arene: null,
      annonces_ce_mois: 1,
      plafond_annonces: 2,
      grille_publiee: false,
    },
    a_ecrire: { defis: 19, exercices: 5, recompenses: 4, sujets_arene: 0, theses: 4, scenes: 529 },
    ...surcharges,
  }
}

function rendre(donnees: Tableau) {
  vi.mocked(services.chargerTableau).mockResolvedValue(donnees)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Accueil />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Accueil', () => {
  it('says once that nothing is waiting, instead of three queues at zero', async () => {
    rendre(tableau())
    expect(await screen.findByText('Tout est à jour.')).toBeInTheDocument()
    expect(screen.queryByText(/prises? à relire/)).toBeNull()
  })

  it('lists only the queues that hold something, the count inside the sentence', async () => {
    rendre(tableau({ a_traiter: { moderation: 0, echanges: 2, demandes_donnees: 1 } }))
    expect(await screen.findByRole('link', { name: '2 récompenses à remettre' })).toHaveAttribute(
      'href',
      '/echanges',
    )
    expect(screen.getByRole('link', { name: '1 copie de données à envoyer' })).toBeInTheDocument()
    expect(screen.queryByText('Tout est à jour.')).toBeNull()
  })

  it('reads this week against last week', async () => {
    rendre(tableau())
    const semaine = (await screen.findByRole('heading', { name: 'Cette semaine' })).closest(
      'section',
    )!
    expect(within(semaine).getByText('Scènes jouées')).toBeInTheDocument()
    expect(within(semaine).getAllByText('Semaine dernière : 6')).toHaveLength(4)
    // With La Ville on, the défis validated are not a count of the week.
    expect(within(semaine).queryByText(/Défis validés/)).toBeNull()
  })

  it('counts what is left to finish, the grid first, and ticks what is done', async () => {
    rendre(tableau())
    const finir = (await screen.findByRole('heading', { name: 'À finir' })).closest('section')!
    expect(within(finir).getByText('1 sur 5')).toBeInTheDocument()
    expect(within(finir).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    const lignes = within(finir).getAllByRole('link')
    expect(lignes[0]).toHaveTextContent('Ta grille de notation Pas encore publiée')
    expect(lignes[1]).toHaveTextContent('Scènes de La Ville 529 à relire')
    expect(within(finir).getByRole('link', { name: /Sujets de l'Arène/ })).toHaveTextContent(
      'Terminé',
    )
  })

  it('leaves « À finir » out once everything is done', async () => {
    rendre(
      tableau({
        etat: { ...tableau().etat, grille_publiee: true },
        a_ecrire: { defis: 0, exercices: 0, recompenses: 0, sujets_arene: 0, theses: 0, scenes: 0 },
      }),
    )
    expect(await screen.findByRole('heading', { name: 'En ce moment' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'À finir' })).toBeNull()
  })

  it('says which features are online, in words', async () => {
    rendre(tableau())
    const etat = (await screen.findByRole('heading', { name: 'En ce moment' })).closest('section')!
    expect(within(etat).getByRole('link', { name: "L'Arène Hors ligne" })).toBeInTheDocument()
    expect(within(etat).getByRole('link', { name: 'La Ville En ligne' })).toBeInTheDocument()
    expect(within(etat).getByText('1 sur 2')).toBeInTheDocument()
  })

  it('keeps the défis and the exercises when La Ville is off', async () => {
    rendre(tableau({ etat: { ...tableau().etat, drapeaux: { ville: false, arene: true } } }))
    const finir = (await screen.findByRole('heading', { name: 'À finir' })).closest('section')!
    expect(within(finir).getByRole('link', { name: /Défis/ })).toHaveTextContent('19 provisoires')
    expect(within(finir).queryByText(/Scènes de La Ville/)).toBeNull()
    expect(screen.getByText('Défis validés')).toBeInTheDocument()
    expect(screen.getByText('Aucun sujet en cours')).toBeInTheDocument()
  })
})
