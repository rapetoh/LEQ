// The live reading of a spoken step (2026-11-05): a piece cited in the middle of a long sentence
// must move the audience while the person is still talking, and a phrase ends after 0.8 s of
// silence. The recogniser and the microphone are stood in for; the clock is Jest's.
import type { TexteReconnu } from '../modules/leq-ecoute'

const voix = { parle: true, silenceS: 0, niveauDb: -30 }
let surTexte: ((t: TexteReconnu) => void) | null = null
let mockEvenement: ((e: { type: string; apresSilenceS?: number }) => void) | null = null

jest.mock('@/services/microJeu', () => ({
  MicroJeu: class {
    ecoute = {
      surEvenement: (f: typeof mockEvenement) => {
        mockEvenement = f
        return () => undefined
      },
      etat: () => voix,
    }
    motsDisponibles = true
    async demarrer(o: { surTexte: (t: TexteReconnu) => void }) {
      surTexte = o.surTexte
    }
    async arreter() {}
  },
}))

// eslint-disable-next-line import/first
import { Seance } from '@/services/ville/seance'

const PHRASE = 'je vous montre la facture du mois de mars qui prouve le paiement'.split(' ')

/** The recogniser's provisional text after `n` words, one word every 300 ms. */
function provisoire(n: number): TexteReconnu {
  const mots = PHRASE.slice(0, n).map((mot, i) => ({ mot, debut: i * 0.3, fin: i * 0.3 + 0.25 }))
  return { texte: mots.map((m) => m.mot).join(' '), definitif: false, mots }
}

describe('Seance', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: 1_000_000 })
    voix.parle = true
    voix.silenceS = 0
  })
  afterEach(() => jest.useRealTimers())

  it('reads the phrase while it is said, then once more when it ends', async () => {
    const lectures: { texte: string; ms: number }[] = []
    const jugees: { cites: string[]; ms: number }[] = []
    const debut = Date.now()
    const seance = new Seance({
      juger: (_contexte, p) => {
        lectures.push({ texte: p.texte, ms: Date.now() - debut })
        // The judge answers in 1.3 s, the fast end of what was measured on 2026-11-05.
        return new Promise((r) =>
          setTimeout(() => r(p.texte.includes('facture') ? ['facture'] : []), 1300),
        )
      },
      surJugee: (j) => jugees.push({ cites: j.cites, ms: Date.now() - debut }),
    })
    await seance.ouvrir(() => undefined)
    seance.demarrer()

    for (let n = 1; n <= PHRASE.length; n += 1) {
      surTexte!(provisoire(n))
      await jest.advanceTimersByTimeAsync(300)
    }

    // « facture » is the fifth word, said at 1.2 s: it is read, and judged, before the phrase is over.
    const premiere = lectures.find((l) => l.texte.includes('facture'))!
    expect(premiere.ms).toBeLessThan(2700)
    expect(jugees[0]!.cites).toEqual(['facture'])
    expect(jugees[0]!.ms).toBeLessThan(PHRASE.length * 300)

    // The person stops: 0.8 s later the phrase is cut and read whole.
    voix.parle = false
    voix.silenceS = 0.8
    seance.avancer(0.1)
    expect(lectures.at(-1)!.texte).toBe(PHRASE.join(' '))
    expect(seance.phrasesDites()).toHaveLength(1)
  })

  it('reads at most one partial phrase at a time, every four new words', async () => {
    let enVol = 0
    let maxEnVol = 0
    const textes: string[] = []
    const seance = new Seance({
      juger: (_c, p) => {
        enVol += 1
        maxEnVol = Math.max(maxEnVol, enVol)
        textes.push(p.texte)
        return new Promise((r) =>
          setTimeout(() => {
            enVol -= 1
            r([])
          }, 400),
        )
      },
    })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    for (let n = 1; n <= PHRASE.length; n += 1) {
      surTexte!(provisoire(n))
      await jest.advanceTimersByTimeAsync(300)
    }
    expect(maxEnVol).toBe(1)
    expect(textes.map((t) => t.split(' ').length)).toEqual([4, 8, 12])
  })

  it('dates a phrase when it arrives, when the recogniser gave its words no time (2026-12-23)', async () => {
    const jugees: { t: number; cites: string[] }[] = []
    const seance = new Seance({
      juger: async (_c, p) => (p.texte.includes('facture') ? ['facture'] : []),
      surJugee: (j) => jugees.push(j),
    })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    await jest.advanceTimersByTimeAsync(10_000)
    // Apple's older recogniser leaves the times of its provisional words at zero.
    const mots = PHRASE.map((mot) => ({ mot, debut: 0, fin: 0 }))
    surTexte!({ texte: PHRASE.join(' '), definitif: false, mots })
    await jest.advanceTimersByTimeAsync(0)
    voix.parle = false
    voix.silenceS = 0.8
    seance.avancer(0.1)
    await jest.advanceTimersByTimeAsync(0)

    expect(jugees.length).toBeGreaterThan(0)
    for (const j of jugees) expect(j.t).toBeGreaterThanOrEqual(10)
  })

  it('dates a phrase when it arrives, when its time is far behind it (2026-12-23)', async () => {
    const jugees: { t: number }[] = []
    const seance = new Seance({
      juger: async () => ['facture'],
      surJugee: (j) => jugees.push(j),
    })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    await jest.advanceTimersByTimeAsync(45_000)
    // A provisional result arriving at 45 s with its words dated around 17 s.
    const mots = PHRASE.map((mot, i) => ({ mot, debut: 17 + i * 0.2, fin: 17.15 + i * 0.2 }))
    surTexte!({ texte: PHRASE.join(' '), definitif: false, mots })
    await jest.advanceTimersByTimeAsync(0)

    expect(jugees.length).toBeGreaterThan(0)
    for (const j of jugees) expect(j.t).toBeCloseTo(45, 0)
  })

  it('keeps the recognised time when it is just behind the text, as it should be', async () => {
    const jugees: { t: number }[] = []
    const seance = new Seance({
      juger: async () => ['facture'],
      surJugee: (j) => jugees.push(j),
    })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    await jest.advanceTimersByTimeAsync(20_000)
    const mots = PHRASE.map((mot, i) => ({ mot, debut: 17 + i * 0.2, fin: 17.15 + i * 0.2 }))
    surTexte!({ texte: PHRASE.join(' '), definitif: false, mots })
    await jest.advanceTimersByTimeAsync(0)

    expect(jugees[0]!.t).toBeCloseTo(17.15 + (PHRASE.length - 1) * 0.2, 1)
  })

  it('cuts a breathless answer into phrases the judge accepts (2026-11-27)', async () => {
    const longueurs: number[] = []
    const seance = new Seance({
      juger: async (_c, p) => {
        longueurs.push(p.texte.split(' ').length)
        return []
      },
    })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    // 120 words with no pause: the recogniser never finalises, the silence never comes.
    const mots = Array.from({ length: 120 }, (_, i) => ({
      mot: `mot${i}`,
      debut: i * 0.3,
      fin: i * 0.3 + 0.25,
    }))
    for (let n = 1; n <= mots.length; n += 1) {
      const vus = mots.slice(0, n)
      surTexte!({ texte: vus.map((m) => m.mot).join(' '), definitif: false, mots: vus })
      await jest.advanceTimersByTimeAsync(300)
    }
    const bilan = await seance.fermer()
    expect(bilan.phrases.length).toBeGreaterThanOrEqual(3)
    for (const p of bilan.phrases) expect(p.texte.split(' ').length).toBeLessThanOrEqual(45)
    expect(Math.max(...longueurs)).toBeLessThanOrEqual(45)
    expect(bilan.nonJugees).toBe(0)
  })

  it('never waits for the network on a refusal that will not change', async () => {
    const refus = Object.assign(new Error('requete'), { statut: 400 })
    const panne = new Error('Network request failed')
    let reponse: Error = refus
    const seance = new Seance({ juger: async () => Promise.reject(reponse) })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    surTexte!({ ...provisoire(6), definitif: true })
    await jest.advanceTimersByTimeAsync(10)
    reponse = panne
    surTexte!({
      texte: 'et puis encore',
      definitif: true,
      mots: [
        { mot: 'et', debut: 5, fin: 5.2 },
        { mot: 'puis', debut: 5.3, fin: 5.5 },
        { mot: 'encore', debut: 5.6, fin: 5.9 },
      ],
    })
    await jest.advanceTimersByTimeAsync(10)
    const fermeture = seance.fermer()
    await jest.advanceTimersByTimeAsync(7000)
    const bilan = await fermeture
    // The refused phrase counts as judged with nothing in it; the one the network lost waits.
    expect(bilan.nonJugees).toBe(1)
    expect(bilan.jugees).toHaveLength(1)
  })

  it('cuts a word once, whatever order the recogniser lists the words in (2026-12-23)', async () => {
    const textes: string[] = []
    const seance = new Seance({
      juger: async (_c, p) => {
        textes.push(p.texte)
        return []
      },
    })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    // A revised word listed last with an earlier time than the word before it.
    surTexte!({
      texte: 'aucune signature photo',
      definitif: false,
      mots: [
        { mot: 'aucune', debut: 1, fin: 1.3 },
        { mot: 'signature', debut: 1.4, fin: 2 },
        { mot: 'photo', debut: 0.5, fin: 0.9 },
      ],
    })
    voix.parle = false
    voix.silenceS = 0.8
    for (let i = 0; i < 20; i += 1) {
      seance.avancer(0.1)
      await jest.advanceTimersByTimeAsync(100)
    }
    expect(seance.phrasesDites()).toHaveLength(1)
    expect(textes.filter((t) => t === 'aucune signature photo')).toHaveLength(1)
  })

  it('stops at once when the person is no longer signed in, and keeps the phrase', async () => {
    const finie = Object.assign(new Error('session'), { statut: 401 })
    const appels: string[] = []
    const seance = new Seance({
      juger: async (_c, p) => {
        appels.push(p.texte)
        return Promise.reject(finie)
      },
    })
    const surFin = jest.fn()
    seance.quandSessionFinie(surFin)
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    surTexte!({ ...provisoire(6), definitif: true })
    await jest.advanceTimersByTimeAsync(10)
    expect(surFin).toHaveBeenCalledTimes(1)

    // Two more phrases fail the same way: told once, and the end tries the queue only once more.
    for (const debut of [5, 8]) {
      surTexte!({
        texte: 'et puis',
        definitif: true,
        mots: [
          { mot: 'et', debut, fin: debut + 0.2 },
          { mot: 'puis', debut: debut + 0.3, fin: debut + 0.5 },
        ],
      })
      await jest.advanceTimersByTimeAsync(10)
    }
    const fermeture = seance.fermer()
    await jest.advanceTimersByTimeAsync(7000)
    await fermeture
    expect(surFin).toHaveBeenCalledTimes(1)
    expect(appels).toHaveLength(3)
  })

  it("closes once when the clock and « J'ai fini » land together (2026-12-23)", async () => {
    const seance = new Seance({ juger: async () => [] })
    await seance.ouvrir(() => undefined)
    seance.demarrer()
    mockEvenement!({ type: 'parole', apresSilenceS: 0 })
    await jest.advanceTimersByTimeAsync(500)
    mockEvenement!({ type: 'silence' })
    voix.parle = false
    await jest.advanceTimersByTimeAsync(5400)

    const [a, b] = await Promise.all([seance.fermer(), seance.fermer()])
    expect(a.blancs).toHaveLength(1)
    expect(b).toBe(a)
  })
})
