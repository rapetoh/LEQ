import type { Mesures, RetourEcrit, Transcription } from '@leq/domaine'
import { annoterTranscription } from '@leq/domaine'
import { fireEvent, render } from '@testing-library/react-native'

import Retour, { instantDe, motsDeLaCitation, motsSurlignes } from '@/app/retour/[tentativeId]'
import { t } from '@/i18n/fr'
import { useDrapeaux } from '@/services/configuration'
import { useRetour, type Retour as DonneesRetour } from '@/services/parcours'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// B5 · What a person reads after a take, with the written feedback and without it. A take
// analysed before 2026-11-12 has none, and its screen must not show a title over nothing.

let mockPeutRevenir = false
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ tentativeId: 't1' }),
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => mockPeutRevenir,
  }),
  useFocusEffect: (effet: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react')
    useEffect(effet, [effet])
  },
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
jest.mock('@/services/usage', () => ({ compter: jest.fn() }))
jest.mock('@/services/profil', () => ({
  CLE_PROFIL_LECTURE: ['profil'],
  definirPublierSousPrenom: jest.fn(),
  useProfil: () => ({ data: { prenom: 'Camille', publier_sous_prenom: false } }),
}))
jest.mock('@/services/arene', () => ({
  invaliderArene: jest.fn(),
  messageRefus: () => 'refus',
  publierPrise: jest.fn(),
}))
jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn(() => ({ data: undefined })) }))
jest.mock('@/services/parcours', () => ({
  CLE_CARTE: ['carte'],
  CLE_ETAPE_DU_JOUR: ['etape'],
  useCarte: () => ({ data: [] }),
  useRetour: jest.fn(),
}))

const useRetourMock = useRetour as unknown as jest.Mock
const useDrapeauxMock = useDrapeaux as unknown as jest.Mock

const TRANSCRIPTION: Transcription = {
  texte: "Bonjour, je m'appelle Camille. Euh, du coup, je suis là pour parler.",
  mots: [
    ['Bonjour', 1.8, 2.1],
    ['je', 2.2, 2.3],
    ["m'appelle", 2.3, 2.7],
    ['Camille', 2.7, 3.1],
    ['Euh', 4.4, 4.6],
    ['du', 4.7, 4.8],
    ['coup', 4.8, 5.0],
    ['je', 5.1, 5.2],
    ['suis', 5.2, 5.4],
    ['là', 5.4, 5.6],
    ['pour', 5.6, 5.8],
    ['parler', 5.8, 6.2],
  ].map(([mot, debut_s, fin_s]) => ({
    mot: mot as string,
    debut_s: debut_s as number,
    fin_s: fin_s as number,
    confiance: 0.9,
  })),
}

const MESURES = {
  version: 1,
  duree_totale_s: 6.5,
  duree_parole_s: 3.9,
  temps_avant_demarrage_s: 1.8,
  debit: { mots_par_minute: 137, stabilite: 0.1, fenetres: [] },
  mots_bequilles: {
    total: 2,
    par_minute: 30,
    par_type: { euh: 1, 'du coup': 1 },
    occurrences: [
      { mot: 'euh', debut_s: 4.4 },
      { mot: 'du coup', debut_s: 4.7 },
    ],
  },
  silences: {
    total: 1,
    tenus: 1,
    tenus_par_minute: 15,
    hesitations: 0,
    hesitations_par_minute: 0,
    duree_moyenne_s: 1.3,
    duree_max_s: 1.3,
    positions: [{ debut_s: 3.1, duree_s: 1.3, place: 'fin_de_phrase' }],
  },
  souffle: { segments_sans_pause: [], longueur_max_s: 2.4 },
  volume: { moyen_db: -22, ecart_type_db: 3, chutes_fin_phrase: 0, ratio_chutes: 0 },
  hauteur: {
    f0_median_hz: null,
    f0_ecart_type_demi_tons: null,
    plage_demi_tons: null,
    ratio_voise: null,
  },
  repetitions: { total: 0, reprises: 0, par_minute: 0, occurrences: [] },
  phrases: { nombre: 2, longueur_moyenne_mots: 6, longueur_max_mots: 8 },
} as Mesures

const REDACTION: RetourEcrit = {
  version: 1,
  bilan:
    'Tu as dit qui tu es dès la première seconde, puis tu as relancé ton idée avec deux béquilles.',
  forces: [
    {
      titre: 'Tu as tout posé dès la première phrase',
      citation: "Bonjour, je m'appelle Camille.",
      t: 1.8,
      explication: 'On sait tout de suite qui parle.',
    },
  ],
  a_reprendre: [
    {
      titre: 'Tu as repris avec deux béquilles',
      citation: 'Euh, du coup,',
      t: 4.4,
      explication: 'Après un silence bien tenu, les deux mots le remplissent.',
    },
  ],
  levier: {
    titre: 'Reprendre sans béquille',
    conseil: 'Après un silence, commence directement par ton idée.',
  },
  focus: 'Tu as tenu le même rythme du début à la fin.',
  modele: 'gpt-4.1',
  genere_le: '2026-11-12T10:00:00.000Z',
}

function donnees(extra: Partial<DonneesRetour> = {}): DonneesRetour {
  return {
    id: 't1',
    type: 'etape',
    duel_id: null,
    statut: 'retour_disponible',
    resultat: null,
    enregistre_le: '2026-11-12T09:00:00.000Z',
    mesures: MESURES,
    transcription: TRANSCRIPTION,
    evaluation: {
      note_totale: null,
      note_max: null,
      seuil_reussite: null,
      sous_notes: {},
      points_forts: [],
      axes_travail: [],
      hors_grille: [],
      redaction: REDACTION,
    },
    criteres: {},
    etape: {
      id: 'e2',
      acte_id: 'a1',
      ordre_global: 2,
      rattrapage_propose: false,
      defi: {
        titre: 'Se présenter sans se presser',
        format: 'standard',
        focus: 'ton débit',
        jeu: null,
        points: 25,
      },
    } as unknown as DonneesRetour['etape'],
    jeu: null,
    ...extra,
  }
}

async function rendre(retour: DonneesRetour) {
  useRetourMock.mockReturnValue({ isPending: false, isError: false, data: retour })
  return await render(
    <FournisseurTheme>
      <Retour />
    </FournisseurTheme>,
  )
}

describe('le retour écrit', () => {
  it("se lit dans l'ordre : le bilan, ce qui a marché, à reprendre, le focus, le levier", async () => {
    const ecran = await rendre(donnees())
    const textes = [
      REDACTION.bilan,
      t('retour.pointsForts'),
      'Tu as tout posé dès la première phrase',
      t('retour.citation', { texte: "Bonjour, je m'appelle Camille." }),
      t('retour.aReprendre'),
      'Ton débit',
      REDACTION.focus as string,
      t('retour.prochainePrise'),
      'Reprendre sans béquille',
    ]
    for (const texte of textes) expect(ecran.getByText(texte)).toBeTruthy()
    expect(ecran.getByText('0:01')).toBeTruthy()
    expect(ecran.getByText('0:04')).toBeTruthy()
    // Without a verdict the card says nothing about a grid the person has never heard of.
    expect(ecran.queryByText(/grille/i)).toBeNull()
  })

  it('ouvre ce que la personne a dit sur le moment touché', async () => {
    const ecran = await rendre(donnees())
    expect(ecran.queryByText(t('retour.malEntendus'))).toBeNull()
    await fireEvent.press(ecran.getByText('Tu as repris avec deux béquilles'))
    expect(ecran.getByText(t('retour.malEntendus'))).toBeTruthy()
    expect(ecran.getByText(t('retour.silence', { duree: '1,3' }))).toBeTruthy()
    expect(ecran.getByText(t('retour.ditMasquer'))).toBeTruthy()
  })

  it('montre une prise analysée avant le retour écrit sans titre au-dessus de rien', async () => {
    const ancienne = donnees()
    const ecran = await rendre({
      ...ancienne,
      evaluation: { ...ancienne.evaluation!, redaction: null },
    })
    expect(ecran.queryByText(t('retour.pointsForts'))).toBeNull()
    expect(ecran.queryByText(t('retour.aReprendre'))).toBeNull()
    expect(ecran.queryByText(t('retour.prochainePrise'))).toBeNull()
    expect(ecran.queryByText('Ton débit')).toBeNull()
    expect(ecran.queryByText(/grille/i)).toBeNull()
    expect(ecran.getByText(t('retour.dit'))).toBeTruthy()
  })

  it("n'offre pas ce que la personne a dit quand rien n'a été gardé", async () => {
    const ecran = await rendre({ ...donnees(), transcription: null })
    expect(ecran.queryByText(t('retour.dit'))).toBeNull()
  })

  it('ne parle pas de défi sur la prise de départ', async () => {
    const ecran = await rendre({ ...donnees(), type: 'diagnostic', etape: null })
    expect(ecran.getByText(t('prise.surtitre'))).toBeTruthy()
    expect(ecran.queryByText(/grille/i)).toBeNull()
    expect(ecran.queryByText('Ton débit')).toBeNull()
    expect(ecran.getByText(t('defi.resultat.carte'))).toBeTruthy()
  })

  it('ne mène pas à la carte des défis quand La Ville les a remplacés', async () => {
    useDrapeauxMock.mockReturnValue({ data: { ville: true } })
    try {
      const ecran = await rendre({ ...donnees(), type: 'diagnostic', etape: null })
      expect(ecran.getByText(t('defi.versAujourdhui'))).toBeTruthy()
      expect(ecran.queryByText(t('defi.resultat.carte'))).toBeNull()
    } finally {
      useDrapeauxMock.mockReturnValue({ data: undefined })
    }
  })

  it("se relit depuis le journal avec un retour en haut, sans les suites d'un résultat", async () => {
    mockPeutRevenir = true
    try {
      const ecran = await rendre({ ...donnees(), type: 'diagnostic', etape: null })
      expect(ecran.getByLabelText(t('commun.retour'))).toBeTruthy()
      expect(ecran.queryByText(t('defi.versAujourdhui'))).toBeNull()
      expect(ecran.queryByText(t('defi.resultat.carte'))).toBeNull()
    } finally {
      mockPeutRevenir = false
    }
  })
})

// The published grid of 2026-12-27, as production stores a take it scored: seven axes, a note
// with two decimals over 30. No test had rendered a scored take before the grid went live.
describe('une prise notée sur la grille', () => {
  const CRITERES = {
    debit: 'Débit',
    mots_bequilles: 'Mots béquilles',
    silences_respiration: 'Silences et respiration',
    energie_voix: 'Énergie de la voix',
    structure_propos: 'Structure du propos',
    conviction: 'Conviction et engagement',
    usage_je: 'Usage du « je »',
  }
  function notee(extra: Partial<DonneesRetour> = {}): DonneesRetour {
    const base = donnees()
    return {
      ...base,
      evaluation: {
        ...base.evaluation!,
        note_totale: 22.92,
        note_max: 30,
        sous_notes: {
          debit: { score: 2.33, max: 5 },
          mots_bequilles: { score: 5, max: 5 },
          silences_respiration: { score: 3.8, max: 5 },
          energie_voix: { score: 2.33, max: 5 },
          structure_propos: { score: 5, max: 5 },
          conviction: { score: 4, max: 5 },
          usage_je: { score: 5, max: 5 },
        },
      },
      criteres: CRITERES,
      ...extra,
    }
  }

  it('dit la note sur 30 avec une virgule, à côté du défi réussi', async () => {
    const base = notee()
    const ecran = await rendre({
      ...base,
      resultat: 'etape_validee',
      etape: {
        ...base.etape,
        ordre: 2,
        nb_etapes_acte: 5,
        tentative_validante_id: 't1',
        acte: { statut: 'en_cours' },
      } as unknown as DonneesRetour['etape'],
    })
    expect(
      ecran.getByText(
        `Se présenter sans se presser · ${t('defi.resultat.grille', { note: '22,9', max: '30' })}`,
      ),
    ).toBeTruthy()
  })

  it('nomme chaque axe et sa note, en duel aussi', async () => {
    const ecran = await rendre(notee({ type: 'duel', duel_id: 'd1', etape: null }))
    expect(ecran.getByText(t('defi.resultat.entendu'))).toBeTruthy()
    for (const nom of Object.values(CRITERES)) expect(ecran.getByText(nom)).toBeTruthy()
    expect(ecran.getAllByText('5 / 5')).toHaveLength(3)
    expect(ecran.getByText('3,8 / 5')).toBeTruthy()
    expect(ecran.getAllByText('2,3 / 5')).toHaveLength(2)
  })
})

describe('le moment cité', () => {
  it('se dit en minutes et secondes', () => {
    expect(instantDe(42.6)).toBe('0:42')
    expect(instantDe(125)).toBe('2:05')
  })

  it('allume les mots cités, silences sautés', () => {
    const paragraphes = annoterTranscription(TRANSCRIPTION, {
      bequilles: MESURES.mots_bequilles.occurrences,
      silences: MESURES.silences.positions,
    })
    const { cles, paragraphe } = motsSurlignes(paragraphes, {
      t: 2.7,
      mots: motsDeLaCitation('Camille. Euh, du coup,'),
    })
    expect(paragraphe).toBe(0)
    const mots = [...cles].map((cle) => {
      const [p, i] = cle.split(':').map(Number)
      const element = paragraphes[p ?? 0]?.[i ?? 0]
      return element?.genre === 'mot' ? element.texte : null
    })
    expect(mots).toEqual(['Camille.', 'Euh,', 'du', 'coup,'])
    expect(motsSurlignes(paragraphes, { t: 99, mots: 3 }).paragraphe).toBeNull()
  })
})
