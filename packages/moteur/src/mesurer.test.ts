import { describe, expect, it } from 'vitest'
import { priseSynthetique } from './fixtures/synthese.js'
import { mesurer, motsPonctues } from './mesurer.js'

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

  it('finds sentences in the text when the timed words carry no punctuation (Whisper)', () => {
    const mot = (m: string, debut_s: number) => ({
      mot: m,
      debut_s,
      fin_s: debut_s + 0.3,
      confiance: 1,
    })
    const transcription = {
      texte: 'Bonjour à tous. Je vais vous parler de mon projet.',
      mots: [
        mot('Bonjour', 0),
        mot('à', 0.4),
        mot('tous', 0.8),
        // 1.2 s after a full stop: the end of a sentence.
        mot('Je', 2.3),
        mot('vais', 2.7),
        // 1.2 s in the middle of a sentence: a hesitation.
        mot('vous', 4.2),
        mot('parler', 4.6),
        mot('de', 5.0),
        mot('mon', 5.4),
        mot('projet', 5.8),
      ],
    }
    expect(motsPonctues(transcription).map((m) => m.mot)).toEqual([
      'Bonjour',
      'à',
      'tous.',
      'Je',
      'vais',
      'vous',
      'parler',
      'de',
      'mon',
      'projet.',
    ])
    const { pcm, prosodie } = priseSynthetique()
    const mesures = mesurer({ pcm, transcription, prosodie, listeBequilles: [] })
    expect(mesures.silences.tenus).toBe(2)
    expect(mesures.silences.hesitations).toBe(1)
    expect(mesures.phrases.nombre).toBe(2)
  })
})
