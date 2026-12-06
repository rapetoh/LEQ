import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../composants/Toasts'
import type { Defi, ModeleActe } from '../../modele/defis'
import type { RegleParcours } from '../../modele/parcours'
import * as defis from '../../services/defis'
import * as parcours from '../../services/parcours'
import { Parcours } from './Parcours'

vi.mock('../../services/defis', () => ({
  cleRequeteActes: ['modeles_actes'],
  cleRequeteDefis: ['defis'],
  chargerModelesActes: vi.fn(),
  chargerDefis: vi.fn(),
  modifierDefi: vi.fn(),
}))
vi.mock('../../services/parcours', () => ({
  cleRequeteRegles: ['regles_parcours'],
  chargerRegles: vi.fn(),
  creerRegle: vi.fn(),
  modifierRegle: vi.fn(),
  supprimerRegle: vi.fn(),
  apercuParcours: vi.fn(),
  dicterRegles: vi.fn(),
}))

const ACTES: ModeleActe[] = [1, 2].map((ordre) => ({
  ordre,
  titre: ordre === 1 ? 'Poser sa voix' : 'Les crêtes du rythme',
  sous_titre: null,
  objectif: null,
  cree_le: 'x',
  modifie_le: 'x',
}))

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
  defi({ id: '00000000-0000-4000-8000-00000000000a' }),
  defi({
    id: '00000000-0000-4000-8000-00000000000b',
    ordre_acte: 2,
    titre: 'Respirer avant de parler',
    obligatoire: false,
  }),
  defi({
    id: '00000000-0000-4000-8000-00000000000c',
    ordre_acte: 2,
    ordre: 2,
    titre: 'Ralentir',
    obligatoire: false,
  }),
]

const REGLE: RegleParcours = {
  id: '00000000-0000-4000-8000-0000000000f1',
  defi_id: '00000000-0000-4000-8000-00000000000b',
  source: 'reponse',
  question: 'blocage',
  valeur: 'trac',
  mesure: null,
  comparaison: null,
  seuil: null,
  effet: 'avancer',
  actif: true,
  cree_le: 'x',
  modifie_le: 'x',
}

function rendre(regles: RegleParcours[] = [REGLE]) {
  vi.mocked(defis.chargerModelesActes).mockResolvedValue(ACTES)
  vi.mocked(defis.chargerDefis).mockResolvedValue(DEFIS)
  vi.mocked(parcours.chargerRegles).mockResolvedValue(regles)
  vi.mocked(parcours.creerRegle).mockResolvedValue()
  vi.mocked(parcours.apercuParcours).mockResolvedValue([
    {
      ordre_acte: 1,
      titre_acte: 'Poser sa voix',
      defi_id: '00000000-0000-4000-8000-00000000000a',
      titre: 'Le premier bonjour',
      rang: 1,
      obligatoire: true,
      regles: [],
    },
    {
      ordre_acte: 2,
      titre_acte: 'Les crêtes du rythme',
      defi_id: '00000000-0000-4000-8000-00000000000b',
      titre: 'Respirer avant de parler',
      rang: 1,
      obligatoire: false,
      regles: [REGLE.id],
    },
  ])
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <Parcours />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

// The DOM matcher folds every space, the narrow and no-break ones included, into a plain one.
describe('Parcours', () => {
  it('says each rule as a sentence, under the défi it brings in', async () => {
    rendre()
    expect(
      await screen.findByText('Ce qui la bloque : « Le trac juste avant de commencer »'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Respirer avant de parler' })).toBeInTheDocument()
    expect(screen.getByText("Ajouté en tête de l'acte")).toBeInTheDocument()
  })

  it('warns about a défi nobody will get, and about an act with nothing for everyone', async () => {
    rendre()
    expect(await screen.findByText(/« Ralentir » est réservé aux règles/)).toBeInTheDocument()
    expect(
      screen.getByText(
        /Tous les défis de « Acte 2 · Les crêtes du rythme » sont réservés aux règles/,
      ),
    ).toBeInTheDocument()
  })

  it('says what happens with no rule at all', async () => {
    rendre([])
    expect(await screen.findByText('Aucune règle pour le moment.')).toBeInTheDocument()
    expect(
      screen.getByText("Tout le monde reçoit les mêmes défis, dans l'ordre de la page Défis."),
    ).toBeInTheDocument()
  })

  it('adds a measure rule from the warning, with the défi already chosen', async () => {
    rendre()
    const alerte = (await screen.findByText(/Ralentir » est réservé/)).parentElement!
    await userEvent.click(within(alerte).getByRole('button', { name: 'Ajouter une règle' }))
    const dialogue = await screen.findByRole('dialog')
    await userEvent.selectOptions(within(dialogue).getByLabelText('Selon'), 'mesure')
    await userEvent.selectOptions(
      within(dialogue).getByLabelText('Mesure'),
      'debit.mots_par_minute',
    )
    await userEvent.type(within(dialogue).getByLabelText('Valeur'), '160')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() =>
      expect(parcours.creerRegle).toHaveBeenCalledWith({
        defi_id: '00000000-0000-4000-8000-00000000000c',
        source: 'mesure',
        question: null,
        valeur: null,
        mesure: 'debit.mots_par_minute',
        comparaison: 'au_dessus',
        seuil: 160,
        effet: 'inclure',
        actif: true,
      }),
    )
    expect(await screen.findByText('Règle ajoutée.')).toBeInTheDocument()
  })

  it('shows the preview with what a rule changed', async () => {
    rendre()
    expect(await screen.findByText('2 défis')).toBeInTheDocument()
    expect(screen.getByText('Placé en tête par une règle')).toBeInTheDocument()
    expect(parcours.apercuParcours).toHaveBeenCalledWith({
      contexte: 'travail',
      blocage: 'trac',
      objectif: 'stress',
      mesures: null,
    })
  })

  it('turns a dictation into suggestions she ticks, and saves only the ticked ones', async () => {
    rendre()
    vi.mocked(parcours.dicterRegles).mockResolvedValue({
      texte: 'Le trac commence par la respiration. Ralentir, seulement si on parle vite.',
      propositions: [
        {
          type: 'regle',
          regle: { ...REGLE, actif: true },
          citation: 'Le trac commence par la respiration',
        },
        {
          type: 'regle',
          citation: 'Ralentir, seulement si on parle vite',
          regle: {
            defi_id: '00000000-0000-4000-8000-00000000000c',
            source: 'mesure',
            question: null,
            valeur: null,
            mesure: 'debit.mots_par_minute',
            comparaison: 'au_dessus',
            seuil: 170,
            effet: 'inclure',
            actif: true,
          },
        },
        {
          type: 'reserver',
          defi_id: '00000000-0000-4000-8000-00000000000a',
          citation: 'Le premier bonjour, seulement pour les timides',
        },
      ],
      incompris: ['les étudiants passent moins de temps sur l acte deux'],
    })
    vi.mocked(defis.modifierDefi).mockResolvedValue()
    await userEvent.click(await screen.findByRole('button', { name: 'Dicter des règles' }))
    const dialogue = await screen.findByRole('dialog')
    await userEvent.type(
      within(dialogue).getByLabelText('Ou écris-le'),
      'Le trac commence par la respiration.',
    )
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Proposer des règles' }))

    expect(await within(dialogue).findByText('3 propositions')).toBeInTheDocument()
    expect(within(dialogue).getByText('Déjà dans tes règles')).toBeInTheDocument()
    expect(
      within(dialogue).getByText('Prise de départ : débit au-dessus de 170 mots/min'),
    ).toBeInTheDocument()
    expect(
      within(dialogue).getByText('« Le premier bonjour » devient réservé aux règles'),
    ).toBeInTheDocument()
    expect(within(dialogue).getByText('Pas transformé en règle')).toBeInTheDocument()

    const cases = within(dialogue).getAllByRole('checkbox', { name: 'Garder' })
    expect(cases[0]).toBeDisabled()
    await userEvent.click(cases[2]!)
    await userEvent.click(
      within(dialogue).getByRole('button', { name: 'Enregistrer la proposition choisie' }),
    )
    await waitFor(() => expect(parcours.creerRegle).toHaveBeenCalledTimes(1))
    expect(parcours.creerRegle).toHaveBeenCalledWith(
      expect.objectContaining({ defi_id: '00000000-0000-4000-8000-00000000000c', seuil: 170 }),
    )
    expect(defis.modifierDefi).not.toHaveBeenCalled()
    expect(await screen.findByText('Proposition enregistrée.')).toBeInTheDocument()
  })
})
