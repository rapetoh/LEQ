// 2026-11-27: Roch started « Parle-moi de toi », left during its 15 s preparation, and on the
// city's map the microphone opened. The countdown was a raw setInterval that outlived the step,
// and the launch of the microphone did not stop when its screen went. These tests leave a spoken
// step at every moment of its launch and check that nothing reaches the microphone.
import type { EtapeDe } from '@leq/domaine'
import { act, fireEvent, render } from '@testing-library/react-native'

import type { ContexteScene } from '@/components/ville/etapes/commun'
import { EtapeImproviser } from '@/components/ville/etapes/Parler'
import { t } from '@/i18n/fr'
import { demanderMicro } from '@/services/micro'
import { FournisseurTheme } from '@/theme/ThemeProvider'

const mockJournal = { creees: 0, ouvertes: 0, demarrees: 0, abandonnees: 0 }
let mockOuvrir: () => Promise<void> = async () => undefined

jest.mock('@/services/vibrations', () => ({
  vibrerLeger: jest.fn(),
  vibrerErreur: jest.fn(),
  vibrerSucces: jest.fn(),
}))
jest.mock('@/services/enDirect/sons', () => ({
  Sons: class {
    async charger() {}
    jouer() {
      return 0
    }
    async fermer() {}
  },
}))
jest.mock('@/services/micro', () => {
  const demanderMicro = jest.fn()
  return {
    demanderMicro,
    // The step asks its permissions when the person starts it (services/micro.ts).
    autoriserEcoute: async () => ((await demanderMicro()) === 'accorde' ? null : 'micro'),
  }
})
jest.mock('@/services/ville/voix', () => ({ prechargerLigne: jest.fn() }))
jest.mock('@/services/ville/donnees', () => ({ jugerPhrase: jest.fn() }))
jest.mock('@/services/ville/seance', () => ({
  Seance: class {
    motsDisponibles = true
    micro = { ecoute: { bruit: () => -60 }, assourdir: () => undefined }
    constructor() {
      mockJournal.creees += 1
    }
    quandSessionFinie() {}
    async ouvrir() {
      await mockOuvrir()
      mockJournal.ouvertes += 1
    }
    demarrer() {
      mockJournal.demarrees += 1
    }
    async abandonner() {
      mockJournal.abandonnees += 1
    }
    avancer() {}
    temps() {
      return 0
    }
    silenceS() {
      return 0
    }
    voix() {
      return { niveauDb: -60, parle: false }
    }
    texteRecent() {
      return ''
    }
  },
}))

const presentation: EtapeDe<'improviser'> = {
  mecanique: 'improviser',
  consigne: 'Présente-toi en 45 secondes.',
  sujets: ['Toi, en trois phrases.'],
  preparation_s: 15,
  duree_s: 45,
  structure: false,
  interdits: [],
  attendu: [],
  conseil: 'Commence par ton prénom.',
}

function contexte(): ContexteScene {
  return {
    scenarioId: 's1',
    rang: 1,
    plateau: { renouveler: async () => undefined } as unknown as ContexteScene['plateau'],
    envoyer: jest.fn(),
    nom: (cle) => cle,
    decor: { cle: 'chez_toi', options: {}, distribution: [] } as unknown as ContexteScene['decor'],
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

async function commencer() {
  const ecran = await render(
    <FournisseurTheme>
      <EtapeImproviser
        etape={presentation}
        index={0}
        ctx={contexte()}
        surFin={jest.fn()}
        surEchec={jest.fn()}
      />
    </FournisseurTheme>,
  )
  await fireEvent.press(ecran.getByText(t('ville.scene.jeCommence')))
  return ecran
}

describe('a spoken step left halfway never reaches the microphone', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    Object.assign(mockJournal, { creees: 0, ouvertes: 0, demarrees: 0, abandonnees: 0 })
    mockOuvrir = async () => undefined
    jest.mocked(demanderMicro).mockReset().mockResolvedValue('accorde')
  })
  afterEach(() => jest.useRealTimers())

  it('opens it when the preparation runs out with the step on screen', async () => {
    await commencer()
    // The permission is asked when the person starts, before the fifteen seconds.
    expect(demanderMicro).toHaveBeenCalledTimes(1)
    expect(mockJournal.creees).toBe(0)
    await act(() => jest.advanceTimersByTimeAsync(20_000))
    expect(mockJournal.ouvertes).toBe(1)
    expect(mockJournal.demarrees).toBe(1)
  })

  it('leaves during the preparation: the countdown dies with the step', async () => {
    const ecran = await commencer()
    await act(() => jest.advanceTimersByTimeAsync(5_000))
    await ecran.unmount()
    await act(() => jest.advanceTimersByTimeAsync(60_000))
    // Asked once, at the start; the countdown that would open the microphone died.
    expect(demanderMicro).toHaveBeenCalledTimes(1)
    expect(mockJournal.creees).toBe(0)
  })

  it('leaves while the permission is asked: no session is created', async () => {
    let accorder: (v: 'accorde') => void = () => undefined
    jest.mocked(demanderMicro).mockReturnValue(new Promise((r) => (accorder = r)))
    const ecran = await commencer()
    await act(() => jest.advanceTimersByTimeAsync(15_500))
    expect(demanderMicro).toHaveBeenCalledTimes(1)
    await ecran.unmount()
    await act(async () => accorder('accorde'))
    await act(() => jest.advanceTimersByTimeAsync(10_000))
    expect(mockJournal.creees).toBe(0)
  })

  it('leaves while the microphone opens: the session is abandoned and never starts', async () => {
    let ouverte: () => void = () => undefined
    mockOuvrir = () => new Promise((r) => (ouverte = r))
    const ecran = await commencer()
    await act(() => jest.advanceTimersByTimeAsync(15_500))
    expect(mockJournal.creees).toBe(1)
    await ecran.unmount()
    await act(async () => ouverte())
    await act(() => jest.advanceTimersByTimeAsync(10_000))
    expect(mockJournal.abandonnees).toBeGreaterThanOrEqual(1)
    expect(mockJournal.demarrees).toBe(0)
  })

  it('leaves during the 3, 2, 1: the step never starts', async () => {
    const ecran = await commencer()
    // Preparation (15 s), then the half second of the room, then the first beat of the count.
    await act(() => jest.advanceTimersByTimeAsync(15_000 + 200 + 500 + 400))
    expect(mockJournal.ouvertes).toBe(1)
    expect(mockJournal.demarrees).toBe(0)
    await ecran.unmount()
    await act(() => jest.advanceTimersByTimeAsync(10_000))
    expect(mockJournal.abandonnees).toBeGreaterThanOrEqual(1)
    expect(mockJournal.demarrees).toBe(0)
  })
})
