import { ordreAuHasard, type EtapeDe, type Rang } from '@leq/domaine'
import { act, fireEvent, within, render } from '@testing-library/react-native'

import type { ContexteScene, ResultatEtape } from '@/components/ville/etapes/commun'
import { EtapeCouper, EtapeReflexe, lignesCouper } from '@/components/ville/etapes/Jeux'
import { EtapeChoisir } from '@/components/ville/etapes/Silencieuses'
import { t } from '@/i18n/fr'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// Silent games of La Ville as Rebecca played them on 2026-11-13. « Va à l'essentiel »: she could
// not tell whether a tap struck a sentence or half of one, and nothing said why a piece went.
// « Du tac au tac »: seven seconds to read a card, and the reason gone after two. « Choisir »:
// the right option was written first in most rounds, and shown first.

jest.mock('@/services/vibrations', () => ({
  vibrerLeger: jest.fn(),
  vibrerErreur: jest.fn(),
  vibrerSucces: jest.fn(),
}))
jest.mock('@/services/enDirect/sons', () => ({ Sons: class {} }))
jest.mock('@/services/micro', () => ({ demanderMicro: jest.fn() }))
jest.mock('@/services/ville/seance', () => ({ Seance: class {} }))
jest.mock('@/services/ville/voix', () => ({ prechargerLigne: jest.fn() }))

function rendre(element: React.ReactElement) {
  return render(<FournisseurTheme>{element}</FournisseurTheme>)
}

function contexte(rang: Rang): ContexteScene {
  return {
    scenarioId: 's1',
    rang,
    plateau: {} as ContexteScene['plateau'],
    envoyer: jest.fn(),
    nom: (cle) => cle,
    decor: { cle: 'marche', options: {}, distribution: [] } as unknown as ContexteScene['decor'],
    personnages: new Map(),
    moi: null,
    tailleFoule: 0,
    vues: [],
    bruit: async () => true,
    surToucher: jest.fn(),
    haut: 0,
    bas: 0,
  }
}

const miel: EtapeDe<'couper'> = {
  mecanique: 'couper',
  consigne: 'Touche ce que ton boniment peut perdre, puis valide.',
  max_erreurs: 2,
  passages: [
    {
      segments: [
        { texte: 'Bonjour, messieurs dames,', superflu: false },
        {
          texte: 'alors, euh, voilà,',
          superflu: true,
          pourquoi: 'Trois mots pour rien avant ton miel.',
        },
        { texte: 'ce miel vient de mes trois ruches,', superflu: false },
        {
          texte: "c'est vraiment un très bon miel, je pense,",
          superflu: true,
          pourquoi: '« Je pense » fait douter de ton miel.',
        },
        { texte: 'doux et crémeux.', superflu: false },
        { texte: 'Le pot est à 9 €.', superflu: false },
      ],
      explication: 'Chaque précaution fait douter de ton miel avant même qu’on le goûte.',
    },
  ],
}

describe('Va à l’essentiel', () => {
  it('draws each piece as its own card, so a tap shows what it cuts', async () => {
    const ecran = await rendre(
      <EtapeCouper
        etape={miel}
        index={0}
        ctx={contexte(1)}
        surFin={jest.fn()}
        surEchec={jest.fn()}
      />,
    )
    for (let k = 0; k < 6; k += 1) {
      const morceau = ecran.getByTestId(`segment-${k}`)
      expect(morceau.props.accessibilityRole).toBe('button')
      expect(within(morceau).getByText(miel.passages[0]!.segments[k]!.texte)).toBeTruthy()
    }
    // Facile says how many pieces there are to find.
    expect(ecran.getByText(t('ville.couper.aCouper', { n: 2 }))).toBeTruthy()
    await fireEvent.press(ecran.getByTestId('segment-1'))
    const barre = (k: number) =>
      [
        within(ecran.getByTestId(`segment-${k}`)).getByText(miel.passages[0]!.segments[k]!.texte)
          .props.style,
      ]
        .flat(3)
        .some(
          (st: { textDecorationLine?: string } | null) => st?.textDecorationLine === 'line-through',
        )
    expect(barre(1)).toBe(true)
    expect(barre(2)).toBe(false)
    expect(ecran.getByTestId('segment-1').props.accessibilityState).toMatchObject({
      selected: true,
    })
  })

  it('says on each card what it was, and why a piece could go', async () => {
    const ecran = await rendre(
      <EtapeCouper
        etape={miel}
        index={0}
        ctx={contexte(1)}
        surFin={jest.fn()}
        surEchec={jest.fn()}
      />,
    )
    const segments = miel.passages[0]!.segments
    const superflus = segments.flatMap((s, k) => (s.superflu ? [k] : []))
    const utile = segments.findIndex((s) => !s.superflu)
    // One piece to cut found, one forgotten, one needed piece cut by mistake.
    await fireEvent.press(ecran.getByTestId(`segment-${superflus[0]}`))
    await fireEvent.press(ecran.getByTestId(`segment-${utile}`))
    await fireEvent.press(ecran.getByText(t('ville.scene.valider')))
    const carte = (k: number) => within(ecran.getByTestId(`segment-${k}`))
    expect(carte(superflus[0]!).getByText(t('ville.couper.bienCoupe'))).toBeTruthy()
    expect(carte(superflus[0]!).getByText(segments[superflus[0]!]!.pourquoi!)).toBeTruthy()
    expect(carte(superflus[1]!).getByText(t('ville.couper.oublie'))).toBeTruthy()
    expect(carte(superflus[1]!).getByText(segments[superflus[1]!]!.pourquoi!)).toBeTruthy()
    expect(carte(utile).getByText(t('ville.couper.malCoupe'))).toBeTruthy()
    // Said once: the label, not a sentence repeating it.
    expect(carte(utile).queryByText(t('ville.couper.aGarder'))).toBeNull()
    // The reason is said once, on its card.
    expect(ecran.getAllByText(segments[superflus[0]!]!.pourquoi!)).toHaveLength(1)
  })

  it('does not count the pieces for the person at Expert', async () => {
    const ecran = await rendre(
      <EtapeCouper
        etape={miel}
        index={0}
        ctx={contexte(4)}
        surFin={jest.fn()}
        surEchec={jest.fn()}
      />,
    )
    expect(ecran.queryByText(t('ville.couper.aCouper', { n: 2 }))).toBeNull()
  })

  it('says at the reveal why each piece could go, and that a needed one is needed', async () => {
    const surFin = jest.fn<void, [ResultatEtape]>()
    const ecran = await rendre(
      <EtapeCouper etape={miel} index={0} ctx={contexte(1)} surFin={surFin} surEchec={jest.fn()} />,
    )
    await fireEvent.press(ecran.getByTestId('segment-1'))
    await fireEvent.press(ecran.getByTestId('segment-5'))
    await fireEvent.press(ecran.getByText(t('ville.scene.valider')))
    expect(ecran.getByText('Trois mots pour rien avant ton miel.')).toBeTruthy()
    expect(ecran.getByText('« Je pense » fait douter de ton miel.')).toBeTruthy()
    expect(ecran.getByText(t('ville.couper.malCoupe'))).toBeTruthy()
    expect(ecran.getByText(miel.passages[0]!.explication)).toBeTruthy()
    await fireEvent.press(ecran.getByText(t('ville.scene.continuer')))
    const resultat = surFin.mock.calls[0]![0]
    // One piece left, one needed piece struck: two mistakes, which Facile forgives, and one of the
    // two superfluous pieces found, half of them.
    expect(resultat.gagnee).toBe(true)
    expect(resultat.lignes.map((l) => [l.ok, l.detail ?? null])).toEqual([
      [true, null],
      [true, 'Trois mots pour rien avant ton miel.'],
      [false, '« Je pense » fait douter de ton miel.'],
      [false, t('ville.couper.aGarder')],
    ])
  })

  it('lists the pieces of a scene written before the reasons, without a reason', () => {
    const ancien = miel.passages.map((p) => ({
      ...p,
      segments: p.segments.map(({ texte, superflu }) => ({ texte, superflu })),
    }))
    expect(lignesCouper(ancien, [[1]]).map((l) => l.detail)).toEqual([undefined, undefined])
  })
})

const carte = {
  situation:
    'En pleine réunion, ta collègue présente ton idée comme la sienne devant la directrice.',
  bonne: 'Je reprends la parole et je complète avec le chiffre de mon étude.',
  mauvaise: 'Je laisse passer et je lui en parle seul à seul la semaine suivante.',
  pourquoi: 'Reprendre la parole tout de suite rend l’idée à qui l’a eue.',
}

describe('Du tac au tac', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('keeps the reason on screen after a wrong answer until the person moves on', async () => {
    const etape: EtapeDe<'reflexe'> = {
      mecanique: 'reflexe',
      consigne: 'Choisis vite.',
      secondes: 7,
      minimum: 1,
      cartes: [carte, carte, carte, carte],
    }
    const ecran = await rendre(
      <EtapeReflexe
        etape={etape}
        index={0}
        ctx={contexte(1)}
        surFin={jest.fn()}
        surEchec={jest.fn()}
      />,
    )
    await fireEvent.press(ecran.getByText(t('ville.scene.jeCommence')))
    await fireEvent.press(ecran.getByText(carte.mauvaise))
    await act(async () => {
      jest.advanceTimersByTime(10_000)
    })
    expect(ecran.getByText(carte.pourquoi)).toBeTruthy()
    expect(ecran.getByText(t('ville.scene.etape', { i: 1, n: 4 }).toUpperCase())).toBeTruthy()
    await fireEvent.press(ecran.getByText(t('ville.scene.continuer')))
    expect(ecran.getByText(t('ville.scene.etape', { i: 2, n: 4 }).toUpperCase())).toBeTruthy()
    expect(ecran.queryByText(carte.pourquoi)).toBeNull()
  })
})

describe('Choisir', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows the options in the order drawn for the play, and judges on the content', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.5)
    const options = ['La bonne', 'Une autre', 'Une troisième', 'La dernière']
    const etape: EtapeDe<'choisir'> = {
      mecanique: 'choisir',
      consigne: 'Choisis.',
      minimum: 1,
      manches: [
        {
          question: 'Laquelle ?',
          nombre: 1,
          options: options.map((texte, i) => ({ texte, juste: i === 0, explication: 'x' })),
        },
      ],
    }
    const surFin = jest.fn<void, [ResultatEtape]>()
    const ecran = await rendre(
      <EtapeChoisir
        etape={etape}
        index={0}
        ctx={contexte(2)}
        surFin={surFin}
        surEchec={jest.fn()}
      />,
    )
    const affichees = ecran
      .getAllByText(/^(La bonne|Une autre|Une troisième|La dernière)$/)
      .map((n) => n.props.children)
    const graine = 1 + Math.floor(0.5 * 1_000_000)
    expect(affichees).toEqual(ordreAuHasard(graine, 4).map((i) => options[i]))
    await fireEvent.press(ecran.getByText('La bonne'))
    await fireEvent.press(ecran.getByText(t('ville.scene.valider')))
    await fireEvent.press(ecran.getByText(t('ville.scene.continuer')))
    expect(surFin.mock.calls[0]![0]).toMatchObject({ gagnee: true, resultat: { justes: 1 } })
  })
})
