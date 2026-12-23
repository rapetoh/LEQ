// The debate's audio on the one native engine the app has. « Reprendre le débat » replaces the
// screen with itself: the new screen's microphone started while the old one was still closing
// its context, the engine stopped under the new recorder, and the debate heard nothing but the
// room (simulator, 2026-12-23).

const mockJournal: string[] = []
let mockFermetureLente: (() => void) | null = null

jest.mock('react-native-audio-api', () => ({
  AudioManager: {
    observeAudioInterruptions: jest.fn(),
    addSystemEventListener: jest.fn(() => ({ remove: jest.fn() })),
    setAudioSessionOptions: jest.fn(),
    setAudioSessionActivity: jest.fn(async () => true),
  },
  AudioContext: class {
    destination = {}
    createBufferQueueSource() {
      return { connect() {}, start() {}, stop() {}, clearBuffers() {}, pause() {} }
    }
    async close() {
      mockJournal.push('contexte: fermeture')
      if (mockFermetureLente) await new Promise<void>((r) => (mockFermetureLente = r))
      mockJournal.push('contexte: fermé')
    }
  },
  AudioRecorder: class {
    onAudioReady() {}
    onError() {}
    clearOnAudioReady() {}
    clearOnError() {}
    async start() {
      mockJournal.push('micro: démarré')
      return { status: 'success' }
    }
    async stop() {
      mockJournal.push('micro: arrêté')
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
import { AudioDebat } from '@/services/debatAudio'
// eslint-disable-next-line import/first
import { ouvrirPorteMicro, reinitialiserGardeMicro } from '@/services/gardeMicro'

const rien = () => undefined

describe('AudioDebat', () => {
  beforeEach(() => {
    reinitialiserGardeMicro()
    mockJournal.length = 0
    mockFermetureLente = null
  })

  it("attend que le débat d'avant ait rendu le moteur avant d'ouvrir le micro", async () => {
    ouvrirPorteMicro()
    const ancien = new AudioDebat()
    await ancien.demarrer(rien, rien)
    mockJournal.length = 0

    // The old screen starts closing, slowly; the new one opens in the meantime.
    mockFermetureLente = rien
    const fermeture = ancien.arreter()
    const nouveau = new AudioDebat()
    const demarrage = nouveau.demarrer(rien, rien)
    await new Promise<void>((r) => setImmediate(r))
    expect(mockJournal).not.toContain('micro: démarré')

    const liberer = mockFermetureLente
    mockFermetureLente = null
    liberer?.()
    await fermeture
    await demarrage
    expect(mockJournal.indexOf('contexte: fermé')).toBeLessThan(
      mockJournal.indexOf('micro: démarré'),
    )
    await nouveau.arreter()
  })

  it("ferme le débat d'avant quand l'écran qui le tenait ne l'a pas encore fait", async () => {
    ouvrirPorteMicro()
    const ancien = new AudioDebat()
    await ancien.demarrer(rien, rien)
    const surInterruption = jest.fn()
    mockJournal.length = 0

    const nouveau = new AudioDebat()
    await nouveau.demarrer(rien, rien)
    expect(mockJournal).toEqual([
      'micro: arrêté',
      'contexte: fermeture',
      'contexte: fermé',
      'micro: démarré',
    ])
    // The old screen's own cleanup, later, does nothing a second time.
    mockJournal.length = 0
    await ancien.arreter()
    expect(mockJournal).toEqual([])
    expect(surInterruption).not.toHaveBeenCalled()
    await nouveau.arreter()
  })
})
