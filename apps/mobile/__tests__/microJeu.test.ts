// The game's microphone passes the guard (services/gardeMicro.ts): with no screen in front it
// never starts the native recorder, and a screen left while the recorder was opening gets it
// stopped before it hears anything.
const mockEnregistreur = { demarrages: 0, arrets: 0, demarrer: async () => ({ status: 'success' }) }

jest.mock('react-native-audio-api', () => ({
  AudioManager: {
    observeAudioInterruptions: jest.fn(),
    addSystemEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  AudioRecorder: class {
    onAudioReady() {}
    onError() {}
    clearOnAudioReady() {}
    clearOnError() {}
    async start() {
      mockEnregistreur.demarrages += 1
      return mockEnregistreur.demarrer()
    }
    async stop() {
      mockEnregistreur.arrets += 1
      return { status: 'success' }
    }
  },
}))
jest.mock('../modules/leq-ecoute', () => ({ LeqEcoute: null }))
jest.mock('@/services/lecture', () => ({ lecteur: { arreter: jest.fn() } }))
jest.mock('@/services/sessionAudio', () => ({
  prendreSessionAudio: jest.fn(async () => 1),
  rendreSessionAudio: jest.fn(async () => undefined),
}))

// eslint-disable-next-line import/first
import { ouvrirPorteMicro, reinitialiserGardeMicro } from '@/services/gardeMicro'
// eslint-disable-next-line import/first
import { ErreurMicroJeu, MicroJeu } from '@/services/microJeu'
// eslint-disable-next-line import/first
import { rendreSessionAudio } from '@/services/sessionAudio'

describe('MicroJeu', () => {
  beforeEach(() => {
    reinitialiserGardeMicro()
    Object.assign(mockEnregistreur, {
      demarrages: 0,
      arrets: 0,
      demarrer: async () => ({ status: 'success' }),
    })
  })

  it('does not start the recorder when no screen holds the microphone', async () => {
    await expect(new MicroJeu().demarrer()).rejects.toBeInstanceOf(ErreurMicroJeu)
    expect(mockEnregistreur.demarrages).toBe(0)
  })

  it('listens on the screen in front, and stops the moment it leaves', async () => {
    const fermer = ouvrirPorteMicro()
    const surInterruption = jest.fn()
    await new MicroJeu().demarrer({ surInterruption })
    expect(mockEnregistreur.demarrages).toBe(1)
    fermer()
    await Promise.resolve()
    expect(mockEnregistreur.arrets).toBe(1)
    expect(surInterruption).toHaveBeenCalled()
  })

  it('stops a recorder whose screen left while it was starting', async () => {
    const fermer = ouvrirPorteMicro()
    let finir: (v: { status: string }) => void = () => undefined
    mockEnregistreur.demarrer = () => new Promise((r) => (finir = r))
    const demarrage = new MicroJeu().demarrer()
    await new Promise<void>((r) => setImmediate(r))
    expect(mockEnregistreur.demarrages).toBe(1)
    fermer()
    finir({ status: 'success' })
    await expect(demarrage).rejects.toBeInstanceOf(ErreurMicroJeu)
    expect(mockEnregistreur.arrets).toBe(1)
  })

  // 2026-12-23: the recogniser failed the instant a scene began, the step stopped, and the audio
  // session was given back while the recorder was still opening; iOS aborted the app.
  it('keeps the audio session until a recorder that is opening has opened, then stops it once', async () => {
    ouvrirPorteMicro()
    let finir: (v: { status: string }) => void = () => undefined
    mockEnregistreur.demarrer = () => new Promise((r) => (finir = r))
    const micro = new MicroJeu()
    const demarrage = micro.demarrer()
    await new Promise<void>((r) => setImmediate(r))
    ;(rendreSessionAudio as jest.Mock).mockClear()

    const arret = micro.arreter()
    await new Promise<void>((r) => setImmediate(r))
    expect(rendreSessionAudio).not.toHaveBeenCalled()

    finir({ status: 'success' })
    await Promise.all([demarrage, arret])
    expect(mockEnregistreur.arrets).toBe(1)
    expect((rendreSessionAudio as jest.Mock).mock.calls.filter(([r]) => r !== null)).toEqual([[1]])
  })
})
