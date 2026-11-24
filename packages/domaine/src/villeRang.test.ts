import { describe, expect, it } from 'vitest'

import { RANGS, type EtapeDe, type Rang } from './ville.js'
import {
  avancerFoule,
  bonnesEnPremier,
  choqueFoule,
  erreursAuRang,
  minimumAuRang,
  minimumEchauffer,
  ordreAuHasard,
  reglagesReponse,
  secondesCarte,
  secondesReflexe,
  secondesSouffle,
  verdictChoisir,
  verdictCouper,
  verdictDire,
  verdictEchauffer,
  verdictJuger,
  verdictMemoire,
  verdictOrdonner,
  verdictPauses,
  verdictReflexe,
  verdictRepondre,
  verdictReperer,
  verdictTri,
  virelangueDit,
  type ReponseEntendue,
} from './villeRegles.js'

// What a difficulty changes (2026-11-24). Rebecca played at Facile on 2026-11-13 and won 6 of 19.
// Each « real » test below rebuilds one of her plays from what the production row kept, says
// whether it now wins at Facile, and checks that Expert still refuses it. Where the row does not
// keep the signals (taps, voice levels), the play is reconstructed and the test says how.

const tous = (f: (r: Rang) => boolean) => RANGS.map(f)

describe('the two rules every silent game shares', () => {
  it('forgives one mistake more at Facile and one fewer at Expert, never under zero', () => {
    expect(tous((r) => erreursAuRang(2, r) === [3, 2, 2, 1][r - 1]!)).toEqual([
      true,
      true,
      true,
      true,
    ])
    expect(erreursAuRang(0, 4)).toBe(0)
    expect(erreursAuRang(0, 1)).toBe(1)
  })

  it('asks one right answer fewer at Facile, never under half, and one more at Expert', () => {
    expect(minimumAuRang(3, 4, 1)).toBe(2)
    expect(minimumAuRang(2, 3, 1)).toBe(2)
    expect(minimumAuRang(2, 2, 1)).toBe(1)
    expect(minimumAuRang(4, 5, 1)).toBe(3)
    expect(minimumAuRang(3, 4, 2)).toBe(3)
    expect(minimumAuRang(3, 4, 4)).toBe(4)
    expect(minimumAuRang(4, 4, 4)).toBe(4)
    // A minimum above what there is to find is brought down to it.
    expect(minimumAuRang(7, 5, 3)).toBe(5)
  })
})

describe('Choisir', () => {
  const option = (juste: boolean) => ({ texte: 'x', juste, explication: 'y' })
  const etape: EtapeDe<'choisir'> = {
    mecanique: 'choisir',
    consigne: 'Choisis.',
    minimum: 2,
    manches: [0, 1, 2].map(() => ({
      question: 'Lequel ?',
      nombre: 1,
      options: [option(true), option(false), option(false), option(false)],
    })),
  }

  it('real: 1 right of 3 still loses at Facile, under half is not the gist', () => {
    expect(verdictChoisir(etape, 1, [[0], [1], [2]]).gagnee).toBe(false)
  })

  it('real: 2 right of 3 wins at Facile, and Expert asks all three', () => {
    expect(verdictChoisir(etape, 1, [[0], [0], [1]]).gagnee).toBe(true)
    expect(verdictChoisir(etape, 4, [[0], [0], [1]])).toMatchObject({ gagnee: false, minimum: 3 })
  })

  it('shows the options in an order of its own for each play, judged on the content’s', () => {
    expect(ordreAuHasard(7, 4)).toEqual(ordreAuHasard(7, 4))
    // Over many plays the right option (written first) lands on every row about as often.
    const rangees = [0, 0, 0, 0]
    for (let graine = 1; graine <= 4000; graine += 1) {
      const ordre = ordreAuHasard(graine, 4)
      expect([...ordre].sort()).toEqual([0, 1, 2, 3])
      rangees[ordre.indexOf(0)]! += 1
    }
    for (const n of rangees) expect(n / 4000).toBeGreaterThan(0.2)
    // Two options: the content's order stays possible, so the side tells nothing.
    const premiers = Array.from({ length: 1000 }, (_, g) => ordreAuHasard(g + 1, 2)[0])
    expect(premiers.filter((i) => i === 0).length).toBeGreaterThan(400)
    expect(premiers.filter((i) => i === 0).length).toBeLessThan(600)
    // The verdict reads the content's indexes, whatever row they were shown on.
    const ordre = ordreAuHasard(3, 4)
    const tapee = ordre.indexOf(0)
    expect(verdictChoisir(etape, 2, [[ordre[tapee]!], [0], [1]]).justes).toBe(2)
  })

  it('wins a two-round step with one right pick at Facile', () => {
    const deux = { ...etape, manches: etape.manches.slice(0, 2) }
    expect(verdictChoisir(deux, 1, [[0], [1]]).gagnee).toBe(true)
    expect(verdictChoisir(deux, 2, [[0], [1]]).gagnee).toBe(false)
  })
})

describe('Juger', () => {
  const etape: EtapeDe<'juger'> = {
    mecanique: 'juger',
    consigne: 'Trouve ce qui ne tient pas.',
    plaidoiries: [{ par: 'retor', texte: 'Tout le quartier se plaint.' }],
    question: 'Quel argument est faible ?',
    options: [
      { texte: 'Le relevé', faible: false, explication: 'Il mesure.' },
      { texte: 'Tout le quartier', faible: true, explication: 'Personne ne le prouve.' },
      { texte: 'La date', faible: false, explication: 'Elle tient.' },
    ],
  }

  it('gives a second try at Facile, one try after', () => {
    expect(verdictJuger(etape, 1, [0, 1])).toEqual({ gagnee: true, essai: 2 })
    expect(verdictJuger(etape, 2, [0, 1]).gagnee).toBe(false)
    expect(verdictJuger(etape, 4, [1])).toEqual({ gagnee: true, essai: 1 })
  })
})

describe('Ordonner, Trier, Sans notes', () => {
  it('forgives one more misplaced piece at Facile and one fewer at Expert', () => {
    const ordonner = {
      mecanique: 'ordonner' as const,
      consigne: 'Remets dans l’ordre.',
      max_erreurs: 2,
      morceaux: [1, 2, 3, 4, 5, 6].map((n) => ({ role: 'r', texte: String(n) })),
    }
    expect(tous((r) => verdictOrdonner(ordonner, r, 3).gagnee)).toEqual([true, false, false, false])
    expect(tous((r) => verdictOrdonner(ordonner, r, 1).gagnee)).toEqual([true, true, true, true])
    expect(verdictOrdonner(ordonner, 4, 2).gagnee).toBe(false)
  })

  it('sorts ideas with one more wrong box at Facile, none at Expert when the step allows one', () => {
    const tri = {
      mecanique: 'tri' as const,
      consigne: 'Range.',
      max_erreurs: 1,
      categories: [
        { cle: 'fait', nom: 'Fait' },
        { cle: 'avis', nom: 'Avis' },
      ],
      elements: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ texte: String(n), categorie: 'fait' })),
    }
    expect(tous((r) => verdictTri(tri, r, 2).gagnee)).toEqual([true, false, false, false])
    expect(tous((r) => verdictTri(tri, r, 1).gagnee)).toEqual([true, true, true, false])
  })

  it('rebuilds a plan with two wrong taps at Facile, as before from Difficile', () => {
    expect(tous((r) => verdictMemoire(r, 2).gagnee)).toEqual([true, false, false, false])
    expect(tous((r) => verdictMemoire(r, 1).gagnee)).toEqual([true, true, false, false])
  })
})

describe('Place les pauses', () => {
  const etape = {
    mecanique: 'pauses' as const,
    consigne: 'Place les pauses.',
    texte:
      'Un deux trois, / quatre cinq six, / sept huit neuf, / dix onze douze, / treize quatorze.',
    tolerance: 1,
    max_erreurs: 1,
  }

  it('wins at Facile with half the pauses found and one mistake more', () => {
    // Marks after words 2, 5, 8, 11. Two found, two missed, nothing extra: two mistakes.
    expect(verdictPauses(etape, 1, [2, 5]).gagnee).toBe(true)
    expect(verdictPauses(etape, 2, [2, 5]).gagnee).toBe(false)
  })

  it('places a pause to the word at Expert', () => {
    expect(verdictPauses(etape, 3, [3, 5, 8, 11]).gagnee).toBe(true)
    expect(verdictPauses(etape, 4, [3, 5, 8, 11])).toMatchObject({ gagnee: false, tolerance: 0 })
  })
})

describe('Va à l’essentiel', () => {
  const segments = (superflus: number, utiles: number) => [
    ...Array.from({ length: utiles }, (_, i) => ({ texte: `utile ${i}`, superflu: false })),
    ...Array.from({ length: superflus }, (_, i) => ({ texte: `en trop ${i}`, superflu: true })),
  ]
  // Five superfluous pieces after five useful ones (indexes 5 to 9), two mistakes at Moyen.
  const etape: EtapeDe<'couper'> = {
    mecanique: 'couper',
    consigne: 'Touche les morceaux en trop, puis valide.',
    max_erreurs: 2,
    passages: [{ segments: segments(5, 5), explication: 'Les précautions font douter.' }],
  }

  it('real: one superfluous piece of five removed in five seconds still loses at Facile', () => {
    expect(verdictCouper(etape, 1, [[5]])).toMatchObject({ gagnee: false, erreurs: 4, permises: 3 })
  })

  it('wins at Facile with three of five removed and a useful one struck', () => {
    expect(verdictCouper(etape, 1, [[5, 6, 7, 0]]).gagnee).toBe(true)
    expect(verdictCouper(etape, 2, [[5, 6, 7, 0]]).gagnee).toBe(false)
  })

  it('never wins with fewer than half the superfluous pieces found', () => {
    // Two found, three left: three mistakes, forgiven at Facile, but under half.
    expect(verdictCouper(etape, 1, [[5, 6]]).gagnee).toBe(false)
  })

  it('forgives one mistake fewer at Expert', () => {
    expect(verdictCouper(etape, 3, [[5, 6, 7, 8]]).gagnee).toBe(true)
    expect(verdictCouper(etape, 4, [[5, 6, 7, 8, 0]]).gagnee).toBe(false)
  })
})

describe('Du tac au tac', () => {
  const carte = (situation: string) => ({
    situation,
    bonne: 'Je reprends ton idée et je la complète avec un chiffre précis.',
    mauvaise: 'Je change de sujet pour ne pas avoir à répondre tout de suite.',
    pourquoi: 'Reprendre l’idée montre que tu as écouté.',
  })
  const longue = carte(
    'En pleine réunion, ta collègue présente ton idée comme la sienne devant la directrice.',
  )
  const courte = carte('On te coupe.')
  const etape: EtapeDe<'reflexe'> = {
    mecanique: 'reflexe',
    consigne: 'Choisis vite.',
    secondes: 7,
    minimum: 5,
    cartes: [longue, courte, longue, courte, longue, courte, longue, courte],
  }

  it('gives a card the time to read it, then the difficulty shortens it', () => {
    const lettres = (longue.situation + longue.bonne + longue.mauvaise).length
    const lecture = 2.5 + lettres / 15
    expect(lecture).toBeGreaterThan(7)
    expect(secondesCarte(etape, 0, 1)).toBe(Math.round(lecture * 10) / 10)
    expect(secondesCarte(etape, 0, 4)).toBe(Math.round(lecture * 0.7 * 10) / 10)
    // A short card keeps the step's seconds.
    expect(secondesCarte(etape, 1, 1)).toBeGreaterThanOrEqual(7)
    const bornes = secondesReflexe(etape, 1)
    expect(bornes.min).toBeLessThan(bornes.max)
  })

  it('real: 4 of 8 with cards run out still loses, the time is what changed', () => {
    // Half right on cards of two answers is a coin's toss: Facile does not forgive it.
    expect(verdictReflexe(etape, [true, null, true, false, null, true, null, true]).gagnee).toBe(
      false,
    )
    expect(verdictReflexe(etape, [true, true, false, true, true, true, true, false]).gagnee).toBe(
      true,
    )
  })

  it('places the right answer at random, the same for a given play', () => {
    expect(bonnesEnPremier(42, 8)).toEqual(bonnesEnPremier(42, 8))
    let enPremier = 0
    let alternees = 0
    for (let graine = 1; graine <= 1000; graine += 1) {
      const ordre = bonnesEnPremier(graine, 8)
      enPremier += ordre.filter(Boolean).length
      if (ordre.every((b, i) => i === 0 || b !== ordre[i - 1])) alternees += 1
    }
    expect(enPremier / 8000).toBeGreaterThan(0.45)
    expect(enPremier / 8000).toBeLessThan(0.55)
    // Strict alternation is what it was before: now about 2 plays in 256.
    expect(alternees).toBeLessThan(30)
  })
})

describe('Repérer', () => {
  const etape: EtapeDe<'reperer'> = {
    mecanique: 'reperer',
    consigne: 'Touche chaque béquille.',
    voix: 'sam',
    texte: 'texte',
    cibles: ['euh'],
    minimum: 6,
  }
  const fillers = [2, 6, 10, 14, 18, 22, 26, 30].map((t) => ({ t }))

  it('real: 2 caught of 8 with 5 taps beside them; late taps now count at Facile', () => {
    // Reconstructed: the row keeps the counts, not the taps. Two taps half a second after their
    // filler, five between 1.4 and 1.9 s after, the late reaction a first listen gives.
    const taps = [2.5, 6.5, 11.4, 15.6, 19.8, 23.5, 27.9]
    expect(verdictReperer(etape, 3, fillers, taps)).toMatchObject({ attrapees: 2, fausses: 5 })
    expect(verdictReperer(etape, 1, fillers, taps)).toMatchObject({
      gagnee: true,
      attrapees: 7,
      fausses: 0,
    })
    expect(verdictReperer(etape, 4, fillers, taps).gagnee).toBe(false)
  })

  it('forgives taps beside the fillers more at Facile and less at Expert', () => {
    const justes = fillers.map((f) => f.t + 0.5)
    const enTrop = [4, 8, 12]
    expect(verdictReperer(etape, 1, fillers, [...justes, ...enTrop]).gagnee).toBe(true)
    expect(verdictReperer(etape, 4, fillers, [...justes, ...enTrop]).gagnee).toBe(false)
  })
})

describe('Répondre', () => {
  const question = {
    texte: 'Pourquoi ce poste ?',
    attendu: [{ cle: 'raison', description: 'Une raison précise.' }],
    duree_max_s: 45,
    conseil: 'Donne une raison.',
  }
  const etape: EtapeDe<'repondre'> = {
    mecanique: 'repondre',
    consigne: 'Réponds.',
    par: 'karim',
    minimum: 3,
    questions: [question, question, question, question],
  }
  const reponse = (paroleS: number): ReponseEntendue => ({
    demarrageS: 1.5,
    paroleS,
    elements: ['raison'],
  })

  it('real: two short answers that carried their point now count at Facile', () => {
    // « Réponse trop courte » on questions 2 and 3: three seconds of voice each, point made.
    const reponses = [reponse(8), reponse(3), reponse(3), reponse(7)]
    expect(verdictRepondre(etape, 1, reponses)).toMatchObject({ gagnee: true, comptees: 4 })
    expect(verdictRepondre(etape, 4, reponses)).toMatchObject({ gagnee: false, comptees: 2 })
  })

  it('gives more time to start at Facile, less at Expert', () => {
    expect(RANGS.map((r) => reglagesReponse(r).demarrageMaxS)).toEqual([7, 6, 5, 4])
    expect(RANGS.map((r) => reglagesReponse(r).paroleMinS)).toEqual([2, 3, 4, 4])
  })

  it('still refuses an answer without its point', () => {
    const sansPoint = { demarrageS: 1, paroleS: 12, elements: [] }
    expect(verdictRepondre(etape, 1, [sansPoint, sansPoint, reponse(8), sansPoint]).gagnee).toBe(
      false,
    )
  })
})

describe('Dire', () => {
  const etape: EtapeDe<'dire'> = {
    mecanique: 'dire',
    consigne: 'Dis la fable.',
    texte:
      'La Cigale, ayant chanté / Tout l’été, / Se trouva fort dépourvue / Quand la bise fut venue. / Pas un seul petit morceau / De mouche ou de vermisseau. /',
    duree_cible_s: 45,
    conseil: 'Respire aux traits.',
  }

  it('real: a reading the prompter never followed still loses, at every difficulty', () => {
    expect(tous((r) => verdictDire(etape, r, { dureeS: 66, lu: 0, pauses: 1 }).gagnee)).toEqual([
      false,
      false,
      false,
      false,
    ])
  })

  it('wins at Facile with most of the text, a slow pace and a third of the pauses', () => {
    const lecture = { dureeS: 60, lu: 0.85, pauses: 2 }
    expect(tous((r) => verdictDire(etape, r, lecture).gagnee)).toEqual([true, false, false, false])
  })

  it('asks Expert for the pace close to its faster aim', () => {
    const v = verdictDire(etape, 4, { dureeS: 36, lu: 1, pauses: 4 })
    expect(v.cible).toBeCloseTo(36, 5)
    expect(v.gagnee).toBe(true)
    expect(verdictDire(etape, 4, { dureeS: 45, lu: 1, pauses: 4 }).gagnee).toBe(false)
  })
})

describe('Échauffer', () => {
  it('real: one drill of four still loses at Facile, two win', () => {
    expect(verdictEchauffer(4, 1, [false, false, false, true]).gagnee).toBe(false)
    expect(verdictEchauffer(4, 1, [true, false, false, true]).gagnee).toBe(true)
    expect(RANGS.map((r) => minimumEchauffer(4, r))).toEqual([2, 3, 3, 4])
    expect(RANGS.map((r) => minimumEchauffer(5, r))).toEqual([3, 4, 4, 5])
  })

  it('counts a tongue twister with its last word swallowed until Moyen', () => {
    // Ten words, the last one not heard, seven of ten recognised.
    const lus = [true, true, false, true, true, true, false, true, true, false]
    const lecture = { position: 9, lus }
    expect(tous((r) => virelangueDit(r, lecture))).toEqual([true, true, false, false])
    expect(virelangueDit(3, { position: 10, lus: lus.map(() => true) })).toBe(true)
  })

  it('asks a shorter held sound at Facile', () => {
    expect(RANGS.map((r) => secondesSouffle(10, r))).toEqual([7, 9, 10, 10])
  })
})

describe('Tenir la foule', () => {
  /**
   * A minute in front of the crowd, as a newcomer speaks it: sentences of 3.5 s with a breath of
   * 1.5 s between them, two silences of 5 s to think, three filler words; the voice is quiet
   * (-41 dBFS, under the band Difficile asks) and moves (4 semitones). Rebecca ended with 1 person
   * of 20 and 3 of 17; the row keeps the crowd, not the voice, so the voice is reconstructed.
   */
  function jouer(rang: Rang, profil: { volumeDb: number; parle: number; pause: number }) {
    let part = 0.2
    let silence = 0
    for (let t = 0; t < 60; t += 0.1) {
      const reflexion = (t >= 20 && t < 25) || (t >= 40 && t < 45)
      const cycle = t % (profil.parle + profil.pause)
      const parle = !reflexion && cycle < profil.parle
      silence = parle ? 0 : silence + 0.1
      part = avancerFoule(
        part,
        { parle, silenceS: silence, volumeDb: profil.volumeDb, melodie: 4 },
        0.1,
        rang,
      )
      if ([10, 30, 50].some((b) => Math.abs(t - b) < 0.05))
        part = choqueFoule(part, 'bequille', rang)
    }
    return part
  }
  const novice = { volumeDb: -41, parle: 3.5, pause: 1.5 }

  it('real: a quiet voice that keeps speaking now holds the crowd at Facile', () => {
    expect(jouer(1, novice)).toBeGreaterThanOrEqual(0.55)
    expect(jouer(3, novice)).toBeLessThan(0.2)
    expect(jouer(4, novice)).toBeLessThan(0.2)
  })

  it('still loses at Facile when the silences outweigh the words', () => {
    expect(jouer(1, { volumeDb: -30, parle: 1, pause: 6 })).toBeLessThan(0.4)
  })

  it('keeps Expert as demanding as before: a filler costs more there', () => {
    expect(choqueFoule(0.5, 'bequille', 4)).toBeCloseTo(0.425, 5)
    expect(choqueFoule(0.5, 'bequille', 1)).toBeCloseTo(0.47, 5)
  })
})
