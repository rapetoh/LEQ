import type { MessageSortant } from '@leq/domaine'
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'

import FaceAFace from '@/app/face-a-face/[debatId]'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// E3 · What a person reads and hears during a face-à-face, message by message.
//
// Every state below is driven by the server's own messages: the screen used to guess whose turn
// it was, and it guessed wrong. Since ADR-015 it is a voice first: one shape, one line saying
// who has the floor, the controls of a call, and the written exchange behind « Texte ».

const mockEnvoyes: Array<Record<string, unknown>> = []
let mockRecevoir: ((message: MessageSortant) => void) | null = null

const mockAudio = {
  demarrer: jest.fn(async () => undefined),
  arreter: jest.fn(async () => undefined),
  fermerMicro: jest.fn(async () => undefined),
  ecouter: jest.fn(),
  jouer: jest.fn(),
  taire: jest.fn(),
  resteAJouerMs: jest.fn(() => 0),
  entenduMs: jest.fn(() => 0),
  recuMs: jest.fn(() => 0),
  niveauVoix: jest.fn(() => -100),
  nouvelleReplique: jest.fn(),
  veiller: jest.fn(),
  retenir: jest.fn(),
  couperMicro: jest.fn(),
  pauser: jest.fn(),
  relancer: jest.fn(),
}

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ debatId: 'd1' }),
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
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
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}))
jest.mock('@/services/usage', () => ({ compter: jest.fn() }))
jest.mock('@/services/micro', () => ({ lireEtatMicro: async () => 'accorde' }))
jest.mock('@/services/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'j' } } }) } },
}))
jest.mock('@/services/debatAudio', () => ({
  AudioDebat: jest.fn().mockImplementation(() => mockAudio),
}))
jest.mock('@/services/debat', () => ({
  invaliderDebats: jest.fn(),
  ClientDebat: jest.fn().mockImplementation((surMessage: (m: MessageSortant) => void) => {
    mockRecevoir = surMessage
    return {
      ouvrir: jest.fn(),
      envoyer: (message: Record<string, unknown>) => mockEnvoyes.push(message),
      fermer: jest.fn(),
    }
  }),
}))

/** An older server: Rétor answers in writing, then his voice says it. */
const PRET: MessageSortant = {
  type: 'pret',
  version: 2,
  debat_id: 'd1',
  these: 'Le télétravail a tué la vie de bureau.',
  ton: 'ferme',
  duree_max_s: 180,
  secondes_parlees: 0,
  tours: [],
  silence_fin_tour_ms: 2200,
  provisoire: false,
}
/** The live server (ADR-015): Rétor speaks as he thinks and can be cut off by voice. */
const PRET_DIRECT: MessageSortant = { ...PRET, version: 3, direct: true }

const VOIX = 'AAAA'

async function ouvrir(pret: MessageSortant, ...messages: MessageSortant[]) {
  mockEnvoyes.length = 0
  const ecran = render(
    <FournisseurTheme>
      <FaceAFace />
    </FournisseurTheme>,
  )
  await waitFor(() => expect(mockRecevoir).not.toBeNull())
  await act(async () => {
    for (const message of [pret, ...messages]) mockRecevoir?.(message)
  })
  return ecran
}

async function recevoir(...messages: MessageSortant[]) {
  await act(async () => {
    for (const message of messages) mockRecevoir?.(message)
  })
}

/** The person has spoken, the server gave Rétor the floor, and his voice has started. */
async function retorParle(numero = 2) {
  await recevoir(
    { type: 'a_retor', raison: 'bouton' },
    { type: 'reponse_audio', numero, donnees: VOIX, fin: false },
  )
}

describe("l'écran du face-à-face", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAudio.resteAJouerMs.mockReturnValue(0)
    mockAudio.entenduMs.mockReturnValue(0)
    mockAudio.recuMs.mockReturnValue(0)
    mockRecevoir = null
  })

  it('attend la parole du serveur avant de dire à la personne de parler', async () => {
    const ecran = await ouvrir(PRET)
    expect(ecran.queryByText('À toi')).toBeNull()
    expect(ecran.getByText('Connexion en cours')).toBeTruthy()
    await recevoir({ type: 'a_toi' })
    expect(ecran.getByText('À toi')).toBeTruthy()
    expect(ecran.getByText('Contredis la thèse. Rétor te répondra.')).toBeTruthy()
    expect(mockAudio.ecouter).toHaveBeenLastCalledWith(true)
  })

  it('montre la thèse que Rétor défend', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    expect(ecran.getByText('Rétor défend')).toBeTruthy()
    expect(ecran.getByText('« Le télétravail a tué la vie de bureau. »')).toBeTruthy()
  })

  it('garde le texte de l’échange fermé, et l’ouvre à la demande', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await recevoir({ type: 'transcription', texte: 'Je ne suis pas', partiel: true })
    expect(ecran.queryByText('Je ne suis pas')).toBeNull()
    await act(async () => fireEvent.press(ecran.getByLabelText('Afficher le texte')))
    expect(ecran.getByText('Je ne suis pas')).toBeTruthy()
    await act(async () => fireEvent.press(ecran.getByLabelText('Masquer le texte')))
    expect(ecran.queryByText('Je ne suis pas')).toBeNull()
  })

  it('garde dans le fil ce que la personne a dit, et ce que Rétor a répondu', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await act(async () => fireEvent.press(ecran.getByLabelText('Afficher le texte')))
    await recevoir(
      { type: 'a_retor', raison: 'bouton' },
      { type: 'mon_tour', numero: 1, texte: "Je ne suis pas d'accord du tout." },
      { type: 'reponse_texte', numero: 2, texte: 'Et pourtant les bureaux sont vides.' },
    )
    expect(ecran.getByText("Je ne suis pas d'accord du tout.")).toBeTruthy()
    // His written answer arrives before his voice: it is never shown ahead of it.
    expect(ecran.queryByText('Et pourtant les bureaux sont vides.')).toBeNull()
    await recevoir(
      { type: 'reponse_audio', numero: 2, donnees: VOIX, fin: false },
      { type: 'reponse_audio', numero: 2, donnees: '', fin: true },
      { type: 'a_toi' },
    )
    expect(ecran.getByText('Et pourtant les bureaux sont vides.')).toBeTruthy()
  })

  it('garde la parole à la personne tant qu’elle ne dit pas qu’elle a fini', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    expect(ecran.getByText("Prends ton temps, puis appuie sur « J'ai fini ».")).toBeTruthy()
    expect(ecran.getByLabelText('Mains libres').props.accessibilityState).toMatchObject({
      checked: false,
    })
    expect(mockEnvoyes.some((m) => m.type === 'mains_libres')).toBe(false)
  })

  it('demande les mains libres au serveur quand la personne les allume', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await act(async () => fireEvent.press(ecran.getByText('Mains libres')))
    expect(mockEnvoyes.at(-1)).toEqual({ type: 'mains_libres', actif: true })
    expect(ecran.getByLabelText('Mains libres').props.accessibilityState).toMatchObject({
      checked: true,
    })
    // Hands free, the silence passes the floor: the line about the button no longer holds.
    expect(ecran.queryByText("Prends ton temps, puis appuie sur « J'ai fini ».")).toBeNull()
    await act(async () => fireEvent.press(ecran.getByText('Mains libres')))
    expect(mockEnvoyes.at(-1)).toEqual({ type: 'mains_libres', actif: false })
  })

  it('dit que le silence va donner la parole, sans la donner', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await act(async () => fireEvent.press(ecran.getByText('Mains libres')))
    await recevoir({ type: 'parole', actif: false })
    expect(ecran.getByText('Rétor va répondre')).toBeTruthy()
    // The floor has not moved: the person can still take it back with one word.
    expect(ecran.getByText("J'ai fini")).toBeTruthy()
    await recevoir({ type: 'parole', actif: true })
    expect(ecran.getByText('À toi')).toBeTruthy()
  })

  it('coupe le micro dès que le serveur donne la parole à Rétor', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await recevoir({ type: 'a_retor', raison: 'silence' })
    expect(mockAudio.ecouter).toHaveBeenLastCalledWith(false)
    expect(mockAudio.nouvelleReplique).toHaveBeenCalled()
    expect(ecran.getByText('Rétor réfléchit')).toBeTruthy()
    expect(ecran.queryByText("J'ai fini")).toBeNull()
  })

  it('dit que le micro a coupé quand le tour a fini comme ça', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await recevoir({ type: 'a_retor', raison: 'micro' })
    expect(ecran.getByText("Ton micro a coupé. Rétor répond à ce qu'il a entendu.")).toBeTruthy()
  })

  it('dit que le temps de parole est fini quand c’est ça qui a coupé le tour', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await recevoir({ type: 'a_retor', raison: 'plafond' })
    expect(ecran.getByText('Ton temps de parole est écoulé.')).toBeTruthy()
  })

  it("passe la parole quand la personne dit qu'elle a fini", async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await act(async () => fireEvent.press(ecran.getByText("J'ai fini")))
    expect(mockEnvoyes.at(-1)).toEqual({ type: 'fin_tour', raison: 'bouton' })
    expect(mockAudio.ecouter).toHaveBeenLastCalledWith(false)
    expect(ecran.getByText('Rétor réfléchit')).toBeTruthy()
  })

  it('dit que Rétor répond quand sa voix arrive, pas avant', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await recevoir(
      { type: 'a_retor', raison: 'bouton' },
      { type: 'reponse_texte', numero: 2, texte: 'Les bureaux sont vides.' },
    )
    expect(ecran.getByText('Rétor réfléchit')).toBeTruthy()
    await recevoir({ type: 'reponse_audio', numero: 2, donnees: VOIX, fin: false })
    expect(ecran.getByText('Rétor te répond')).toBeTruthy()
    expect(mockAudio.jouer).toHaveBeenCalledWith(VOIX)
  })

  it("offre de couper Rétor pendant qu'il parle, et le fait taire", async () => {
    mockAudio.entenduMs.mockReturnValue(1500)
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await retorParle()
    await act(async () => fireEvent.press(ecran.getByText('Reprendre la parole')))
    expect(mockAudio.taire).toHaveBeenCalled()
    expect(mockEnvoyes.at(-1)).toEqual({ type: 'reprendre_parole', entendu_ms: 1500 })
    // The floor is the person's once the server says so: until then « J'ai fini » waits.
    expect(ecran.getByText('À toi')).toBeTruthy()
    expect(ecran.getByRole('button', { name: "J'ai fini" })).toBeDisabled()
    await recevoir({ type: 'a_toi' })
    expect(mockAudio.ecouter).toHaveBeenLastCalledWith(true)
  })

  it('rend la parole à la personne quand le serveur la rend', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await retorParle()
    await recevoir({ type: 'reponse_audio', numero: 2, donnees: '', fin: true }, { type: 'a_toi' })
    expect(ecran.getByText('À toi')).toBeTruthy()
    expect(mockAudio.ecouter).toHaveBeenLastCalledWith(true)
  })

  it('laisse Rétor finir sa phrase avant de reprendre le micro', async () => {
    mockAudio.resteAJouerMs.mockReturnValue(4000)
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await retorParle()
    await recevoir({ type: 'a_toi' })
    // The server has finished sending his voice; the phone has four seconds of it left to say.
    expect(ecran.getByText('Rétor te répond')).toBeTruthy()
    expect(mockAudio.taire).not.toHaveBeenCalled()
    expect(mockAudio.ecouter).toHaveBeenLastCalledWith(false)
  })

  it('rend la main tout de suite quand on coupe la fin de sa phrase', async () => {
    mockAudio.resteAJouerMs.mockReturnValue(4000)
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await retorParle()
    await recevoir({ type: 'a_toi' })
    // The floor is already the person's on the server's side: asking for it again would be
    // refused, and the screen would wait for an answer that never comes.
    await act(async () => fireEvent.press(ecran.getByText('Reprendre la parole')))
    expect(mockAudio.taire).toHaveBeenCalled()
    expect(mockEnvoyes.some((m) => m.type === 'reprendre_parole')).toBe(false)
    expect(ecran.getByText('À toi')).toBeTruthy()
  })

  it('donne à lire sa réponse quand sa voix ne vient pas', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    await recevoir(
      { type: 'a_retor', raison: 'bouton' },
      { type: 'reponse_texte', numero: 2, texte: 'Les bureaux sont vides.' },
      { type: 'reponse_audio', numero: 2, donnees: '', fin: true },
    )
    expect(ecran.getByText('Les bureaux sont vides.')).toBeTruthy()
    expect(ecran.getByLabelText('Masquer le texte')).toBeTruthy()
  })

  it('dit le temps de parole qui reste', async () => {
    const ecran = await ouvrir(PRET, { type: 'a_toi' })
    expect(ecran.getByText('3:00')).toBeTruthy()
    await recevoir({ type: 'temps', secondes_parlees: 150, secondes_restantes: 30 })
    expect(ecran.getByText('0:30')).toBeTruthy()
  })

  describe('en direct', () => {
    it('se laisse couper par la voix, et le dit la première fois', async () => {
      mockAudio.entenduMs.mockReturnValue(2000)
      const ecran = await ouvrir(PRET_DIRECT, { type: 'a_toi' })
      await retorParle()
      expect(ecran.getByText('Tu peux le couper en parlant.')).toBeTruthy()
      const surCoupure = mockAudio.veiller.mock.calls.at(-1)?.[0] as (() => void) | null
      expect(typeof surCoupure).toBe('function')
      await act(async () => surCoupure?.())
      expect(mockAudio.taire).toHaveBeenCalled()
      // What the person said to cut him off is kept and sent once the floor is theirs.
      expect(mockAudio.retenir).toHaveBeenLastCalledWith(true)
      expect(mockEnvoyes.at(-1)).toEqual({ type: 'reprendre_parole', entendu_ms: 2000 })
      expect(ecran.getByText('À toi')).toBeTruthy()
    })

    it('ne garde de sa réponse coupée que ce qui a été entendu', async () => {
      mockAudio.entenduMs.mockReturnValue(2000)
      mockAudio.recuMs.mockReturnValue(4000)
      const ecran = await ouvrir(PRET_DIRECT, { type: 'a_toi' })
      await act(async () => fireEvent.press(ecran.getByLabelText('Afficher le texte')))
      await retorParle()
      await recevoir({
        type: 'reponse_partielle',
        numero: 2,
        texte: 'Les bureaux sont vides, et pourtant.',
      })
      await act(async () => fireEvent.press(ecran.getByText('Reprendre la parole')))
      expect(ecran.getByText('Les bureaux sont…')).toBeTruthy()
      // What was still in flight for that answer is never played or shown.
      mockAudio.jouer.mockClear()
      await recevoir(
        { type: 'reponse_audio', numero: 2, donnees: VOIX, fin: false },
        {
          type: 'reponse_partielle',
          numero: 2,
          texte: 'Les bureaux sont vides, et pourtant on y va.',
        },
      )
      expect(mockAudio.jouer).not.toHaveBeenCalled()
      expect(ecran.queryByText('Les bureaux sont vides, et pourtant on y va.')).toBeNull()
      // The server's record of the cut answer is the one that stays.
      await recevoir({ type: 'reponse_texte', numero: 2, texte: 'Les bureaux sont vides…' })
      expect(ecran.getByText('Les bureaux sont vides…')).toBeTruthy()
    })

    it('coupe le micro sans passer la parole', async () => {
      const ecran = await ouvrir(PRET_DIRECT, { type: 'a_toi' })
      await act(async () => fireEvent.press(ecran.getByLabelText('Couper le micro')))
      expect(mockAudio.couperMicro).toHaveBeenLastCalledWith(true)
      expect(mockEnvoyes.at(-1)).toEqual({ type: 'micro', ouvert: false })
      expect(ecran.getByText('Ton micro est coupé.')).toBeTruthy()
      expect(ecran.getByText('À toi')).toBeTruthy()
      await act(async () => fireEvent.press(ecran.getByLabelText('Rallumer le micro')))
      expect(mockAudio.couperMicro).toHaveBeenLastCalledWith(false)
      expect(mockEnvoyes.at(-1)).toEqual({ type: 'micro', ouvert: true })
    })

    it('ne se laisse pas couper par la voix quand le micro est coupé', async () => {
      const ecran = await ouvrir(PRET_DIRECT, { type: 'a_toi' })
      await act(async () => fireEvent.press(ecran.getByLabelText('Couper le micro')))
      mockAudio.veiller.mockClear()
      await retorParle()
      expect(mockAudio.veiller.mock.calls.every(([surCoupure]) => surCoupure === null)).toBe(true)
      expect(ecran.getByText('Ton micro est coupé.')).toBeTruthy()
    })

    it('met tout en pause, et reprend où il en était', async () => {
      const ecran = await ouvrir(PRET_DIRECT, { type: 'a_toi' })
      await retorParle()
      await act(async () => fireEvent.press(ecran.getByLabelText('Pause')))
      expect(mockAudio.pauser).toHaveBeenCalled()
      expect(mockAudio.couperMicro).toHaveBeenLastCalledWith(true)
      expect(mockEnvoyes.at(-1)).toEqual({ type: 'micro', ouvert: false })
      expect(ecran.getByText('En pause')).toBeTruthy()
      // The server gives the floor back while paused: it is taken when the pause ends.
      await recevoir(
        { type: 'reponse_audio', numero: 2, donnees: '', fin: true },
        { type: 'a_toi' },
      )
      expect(ecran.getByText('En pause')).toBeTruthy()
      expect(mockAudio.ecouter).not.toHaveBeenLastCalledWith(true)
      await act(async () => fireEvent.press(ecran.getByText('Reprendre')))
      expect(mockAudio.relancer).toHaveBeenCalled()
      expect(mockEnvoyes.at(-1)).toEqual({ type: 'micro', ouvert: true })
      expect(ecran.getByText('À toi')).toBeTruthy()
      expect(mockAudio.ecouter).toHaveBeenLastCalledWith(true)
    })
  })

  describe('avec un serveur plus ancien', () => {
    it('coupe le micro sur le téléphone sans envoyer un message que le serveur refuserait', async () => {
      const ecran = await ouvrir(PRET, { type: 'a_toi' })
      await act(async () => fireEvent.press(ecran.getByLabelText('Couper le micro')))
      expect(mockAudio.couperMicro).toHaveBeenLastCalledWith(true)
      expect(mockEnvoyes.some((m) => m.type === 'micro')).toBe(false)
    })

    it('suspend les mains libres pendant la pause', async () => {
      const ecran = await ouvrir(PRET, { type: 'a_toi' })
      await act(async () => fireEvent.press(ecran.getByText('Mains libres')))
      await act(async () => fireEvent.press(ecran.getByLabelText('Pause')))
      expect(mockEnvoyes.at(-1)).toEqual({ type: 'mains_libres', actif: false })
      await act(async () => fireEvent.press(ecran.getByText('Reprendre')))
      expect(mockEnvoyes.at(-1)).toEqual({ type: 'mains_libres', actif: true })
      expect(mockEnvoyes.some((m) => m.type === 'micro')).toBe(false)
    })

    it('ne guette pas la voix pour couper Rétor', async () => {
      await ouvrir(PRET, { type: 'a_toi' })
      mockAudio.veiller.mockClear()
      await retorParle()
      expect(mockAudio.veiller.mock.calls.every(([surCoupure]) => surCoupure === null)).toBe(true)
    })
  })
})
