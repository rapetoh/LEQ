// Nothing is heard on a screen the person left (2026-11-27): a character's line still being
// fetched when the scene closes or moves on, and a take whose address is still on its way when
// the person leaves, never start.
const mockLectures = { demarrees: 0 }
let mockLigne: (texte: string) => Promise<string> = async () => 'https://voix'

jest.mock('react-native-audio-api', () => ({
  AudioContext: class {
    currentTime = 0
    destination = {}
    async decodeAudioData() {
      return { duration: 1.2 }
    }
    createBufferSource() {
      return {
        connect() {},
        start() {
          mockLectures.demarrees += 1
        },
        stop() {},
        onEnded: null,
      }
    }
    async close() {}
  },
}))
jest.mock('@/services/ville/donnees', () => ({
  voixDeLigne: (_p: string, texte: string) => mockLigne(texte),
}))
jest.mock('@/services/supabase', () => ({ supabase: {} }))

// eslint-disable-next-line import/first
import { lecteur } from '@/services/lecture'
// eslint-disable-next-line import/first
import { VoixScene } from '@/services/ville/voix'

function differe<T>() {
  let resoudre: (v: T) => void = () => undefined
  const promesse = new Promise<T>((r) => (resoudre = r))
  return { promesse, resoudre }
}

describe('nothing plays once its screen is gone', () => {
  beforeEach(() => {
    mockLectures.demarrees = 0
    mockLigne = async () => 'https://voix'
  })

  it('plays a line on a scene still open', async () => {
    const voix = new VoixScene()
    expect(await voix.dire('juge', 'Ligne une.')).toBe(1200)
    expect(mockLectures.demarrees).toBe(1)
  })

  it('drops a line still being fetched when the scene closes', async () => {
    const attente = differe<string>()
    mockLigne = () => attente.promesse
    const voix = new VoixScene()
    const dite = voix.dire('juge', 'Ligne deux.')
    await voix.fermer()
    attente.resoudre('https://voix')
    expect(await dite).toBe(0)
    expect(mockLectures.demarrees).toBe(0)
  })

  it('drops a line still being fetched when the step stops its voices', async () => {
    const attente = differe<string>()
    mockLigne = () => attente.promesse
    const voix = new VoixScene()
    const dite = voix.dire('juge', 'Ligne trois.')
    voix.arreter()
    attente.resoudre('https://voix')
    expect(await dite).toBe(0)
    expect(mockLectures.demarrees).toBe(0)
  })

  it('never starts a take whose address arrives after the person left', async () => {
    const adresse = differe<string>()
    const jouee = lecteur.jouer(adresse.promesse)
    lecteur.arreter()
    adresse.resoudre('https://prise')
    expect(await jouee).toBe(false)
    expect(mockLectures.demarrees).toBe(0)
    expect(await lecteur.jouer('https://prise')).toBe(true)
    expect(mockLectures.demarrees).toBe(1)
    lecteur.arreter()
  })
})
