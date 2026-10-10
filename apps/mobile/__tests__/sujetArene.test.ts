import { premiereLigne } from '@/services/arene'

// With no subject open, Postgres answers a composite whose every field is null. Parsing it threw
// and the Arena showed its loading state for seconds of retries before saying anything.

jest.mock('@/services/supabase', () => ({ supabase: {} }))

describe('premiereLigne', () => {
  it("reads a row of nulls as no subject, without throwing", () => {
    const vide = { id: null, cle: null, texte: null, consigne: null, ordre: null }
    expect(premiereLigne(vide)).toBeNull()
    expect(premiereLigne([vide])).toBeNull()
    expect(premiereLigne([])).toBeNull()
    expect(premiereLigne(null)).toBeNull()
  })
})
