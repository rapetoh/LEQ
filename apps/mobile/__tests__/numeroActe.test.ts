import { numeroActe, positionDefi } from '@/services/rythme'

// An act deleted from the bank leaves a gap in the stored orders (1, 2, 3, 5); the person still
// reads Acte I, II, III, IV.

describe('numeroActe', () => {
  const actes = [{ ordre: 1 }, { ordre: 2 }, { ordre: 3 }, { ordre: 5 }]

  it('numbers an act by its place, across a gap', () => {
    expect(numeroActe(actes, 5)).toBe(4)
    expect(numeroActe(actes, 3)).toBe(3)
  })

  it('falls back on the stored order while the acts are loading', () => {
    expect(numeroActe(undefined, 5)).toBe(5)
  })
})

describe('positionDefi', () => {
  it('reads the place when it is known', () => {
    expect(
      positionDefi({ ordre: 5, numero: 4, titre: 'Emporter la salle', sous_titre: null }, 1, 3),
    ).toMatchObject({ acte: 'IV' })
  })
})
