import { sansLesRepliques } from '@/components/ville/etapes/commun'

jest.mock('@/services/enDirect/sons', () => ({ Sons: class {} }))
jest.mock('@/services/micro', () => ({ demanderMicro: jest.fn() }))
jest.mock('@/services/ville/seance', () => ({ Seance: class {} }))
jest.mock('@/services/ville/voix', () => ({ prechargerLigne: jest.fn() }))

// A character's line is never the person's silence (2026-12-23): Rétor's objection came a second
// after the person paused, and the result listed « silence de 12,1 s », his line included.

const OBJECTION: [number, number] = [31, 38]

describe('the silences a scene holds against the person', () => {
  it('leaves out the line a character says in the middle of a silence', () => {
    expect(sansLesRepliques([{ t: 30, duree: 12 }], [OBJECTION])).toEqual([
      { t: 30, duree: 1 },
      { t: 38, duree: 4 },
    ])
  })

  it('keeps a silence that starts during the line from its end', () => {
    expect(sansLesRepliques([{ t: 33, duree: 9 }], [OBJECTION])).toEqual([{ t: 38, duree: 4 }])
  })

  it('drops what is left when it is too short to be a pause', () => {
    expect(sansLesRepliques([{ t: 30.5, duree: 8 }], [OBJECTION])).toEqual([])
  })

  it('cuts around every line a silence crosses, in time order', () => {
    expect(
      sansLesRepliques(
        [{ t: 0, duree: 30 }],
        [
          [20, 25],
          [5, 10],
        ],
      ),
    ).toEqual([
      { t: 0, duree: 5 },
      { t: 10, duree: 10 },
      { t: 25, duree: 5 },
    ])
  })

  it('keeps a silence no line touches as it is', () => {
    expect(sansLesRepliques([{ t: 10, duree: 4 }], [OBJECTION])).toEqual([{ t: 10, duree: 4 }])
  })
})
