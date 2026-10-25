import { Public, type Signaux } from '@/services/enDirect/public'
import { resultat } from '@/services/enDirect/resultat'
import { lignesPrompteur } from '@/components/enDirect/Hud'
import { Chat } from '@/services/enDirect/chat'
import { CHAPITRE_1 } from '@/services/enDirect/segments'

// « En direct »: the audience follows the voice, and the result names what cost the most.

const PAS = 0.1

/** A segment played from a script: at each step, what the listening says. */
function jouer(public_: Public, dureeS: number, script: (t: number) => Partial<Signaux>) {
  const reactions = []
  for (let t = 0; t < dureeS; t += PAS) {
    reactions.push(
      ...public_.avancer(PAS, {
        t,
        parle: false,
        silenceS: 0,
        volumeDb: -25,
        bequilles: [],
        tiradeS: 0,
        ...script(t),
      }),
    )
  }
  return reactions
}

describe('Public', () => {
  it('grows while the voice holds the air', () => {
    const p = new Public(1000)
    jouer(p, 20, () => ({ parle: true }))
    expect(p.spectateurs).toBeGreaterThan(1200)
    expect(p.pertes()).toHaveLength(0)
  })

  it('leaves on dead air, faster as it lasts, and dates the loss from the silence', () => {
    const p = new Public(1000)
    const reactions = jouer(p, 10, (t) =>
      t < 5 ? { parle: true } : { parle: false, silenceS: t - 5 },
    )
    expect(reactions.filter((r) => r.type === 'blanc')).toHaveLength(1)
    const [blanc] = p.pertes()
    expect(blanc?.cause).toBe('blanc')
    expect(blanc?.t).toBeCloseTo(5, 0)
    expect(blanc?.perte).toBeGreaterThan(200)
  })

  it('does not count a pause under the limit', () => {
    const p = new Public(1000)
    jouer(p, 10, (t) => (t % 4 < 3 ? { parle: true } : { parle: false, silenceS: (t % 4) - 3 }))
    expect(p.pertes()).toHaveLength(0)
  })

  it('takes a share for each filler word, and says which', () => {
    const p = new Public(1000, { ...CHAPITRE_1[4]!, volume: { min: -40, max: -10 } })
    const reactions = jouer(p, 1, (t) => ({
      parle: true,
      bequilles: Math.abs(t - 0.5) < 0.01 ? ['du coup'] : [],
    }))
    expect(reactions).toContainEqual({ type: 'bequille', mot: 'du coup', total: 1 })
    expect(p.pertes()[0]?.detail).toBe('du coup')
  })

  it('rewards a pause between two ideas when the segment teaches pauses', () => {
    const regles = { regles: ['pauses'] as const, blancMaxS: 2, volume: { min: -40, max: -10 } }
    const p = new Public(1000, regles)
    const reactions = p.avancer(PAS, {
      t: 3,
      parle: true,
      silenceS: 0,
      volumeDb: -25,
      bequilles: [],
      tiradeS: 0,
      pauseFinie: { dureeS: 0.8, paroleAvantS: 2.5 },
    })
    expect(reactions).toContainEqual({ type: 'bellePause' })
    expect(p.spectateurs).toBeGreaterThan(1015)
  })

  it('loses people while the voice is out of the green, and says which way', () => {
    const regles = { regles: ['volume'] as const, blancMaxS: 2, volume: { min: -38, max: -12 } }
    const p = new Public(1000, regles)
    const reactions = jouer(p, 5, () => ({ parle: true, volumeDb: -45 }))
    expect(reactions.filter((r) => r.type === 'tropBas')).toHaveLength(1)
    expect(p.spectateurs).toBeLessThan(1000)
  })
})

describe('resultat', () => {
  const segment = CHAPITRE_1[0]!

  it('wins with the audience kept, and counts a star per goal met', () => {
    const r = resultat(segment, {
      spectateurs: 1180,
      pertes: [],
      bequilles: 0,
      pausesReussies: 0,
      partVolumeVert: 1,
      texteLu: false,
      motsEntendus: true,
    })
    expect(r).toMatchObject({ gagne: true, etoiles: 3, pire: null })
  })

  it('loses below the starting audience, and names the moment that cost the most', () => {
    const r = resultat(segment, {
      spectateurs: 870,
      pertes: [
        { t: 4, cause: 'blanc', perte: 90, detail: 2.6 },
        { t: 12, cause: 'blanc', perte: 410, detail: 3.4 },
      ],
      bequilles: 0,
      pausesReussies: 0,
      partVolumeVert: 1,
      texteLu: false,
      motsEntendus: true,
    })
    expect(r.gagne).toBe(false)
    expect(r.etoiles).toBe(0)
    expect(r.pire).toMatchObject({ t: 12, perte: 410 })
  })
})

describe('Chat', () => {
  it('gives each reaction a viewer and a line, never the same twice in a row', () => {
    const chat = new Chat(() => 0)
    const [a, b] = chat.reagir([
      { type: 'blanc', dureeS: 2.5 },
      { type: 'blanc', dureeS: 3 },
    ])
    expect(a?.ton).toBe('mal')
    expect(a?.texte).not.toBe(b?.texte)
    expect(a?.nom).not.toBe(b?.nom)
  })

  it('names the filler word and counts it', () => {
    const chat = new Chat(() => 0)
    const [m] = chat.reagir([{ type: 'bequille', mot: 'du coup', total: 3 }])
    expect(m?.texte).toContain('du coup')
    expect(m?.texte).toContain('3')
  })
})

describe('resultat, words not heard', () => {
  it('does not give a goal about words when the phone heard none', () => {
    const r = resultat(CHAPITRE_1[4]!, {
      spectateurs: 1300,
      pertes: [],
      bequilles: 0,
      pausesReussies: 0,
      partVolumeVert: 1,
      texteLu: false,
      motsEntendus: false,
    })
    expect(r.objectifs[0]).toMatchObject({ atteint: false })
    expect(r.motsManquants).toBe(true)
  })
})

describe('lignesPrompteur', () => {
  it('cuts the text at the punctuation, seven words at most, and keeps where each line starts', () => {
    const lignes = lignesPrompteur(
      'Bonsoir à tous, il est minuit pile. Dans le journal de cette nuit la neige tombe encore.',
    )
    expect(lignes.map((l) => l.mots.join(' '))).toEqual([
      'Bonsoir à tous,',
      'il est minuit pile.',
      'Dans le journal de cette nuit la',
      'neige tombe encore.',
    ])
    expect(lignes.map((l) => l.debut)).toEqual([0, 3, 7, 14])
  })
})
