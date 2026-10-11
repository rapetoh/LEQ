import { describe, expect, it } from 'vitest'
import { priseSynthetique } from './fixtures/synthese.js'
import { mesurer } from './mesurer.js'

describe('mesurer', () => {
  it('divides held pauses, hesitations and repetitions by the speaking time', () => {
    const { pcm, transcription, prosodie, verite } = priseSynthetique()
    const mesures = mesurer({ pcm, transcription, prosodie, listeBequilles: ['euh', 'du coup'] })
    const minutes = mesures.duree_parole_s / 60
    expect(mesures.silences.tenus).toBe(verite.tenus)
    expect(mesures.silences.tenus_par_minute).toBeCloseTo(verite.tenus / minutes, 1)
    // The fixture's one held pause sits between two sentences: no hesitation.
    expect(mesures.silences.hesitations).toBe(0)
    expect(mesures.silences.hesitations_par_minute).toBe(0)
    expect(mesures.repetitions.par_minute).toBeCloseTo(verite.repetitions_total / minutes, 1)
  })

  it('answers no rate for a take where nothing was said', () => {
    const { pcm, prosodie } = priseSynthetique()
    const mesures = mesurer({
      pcm,
      transcription: { ...priseSynthetique().transcription, mots: [], texte: '' },
      prosodie,
      listeBequilles: [],
    })
    expect(mesures.silences.tenus_par_minute).toBeNull()
    expect(mesures.repetitions.par_minute).toBeNull()
  })
})
