import { CompteurExpressions, motsALire, nombreEnMots, normaliser, SuiviMots, suivreLecture, syllabes, trouverExpressions, type Mot } from '@/services/mots'

// The words of the voice games: what the recogniser sends, read back as the games need it.

function mots(texte: string, debut = 0, pas = 0.3): Mot[] {
  return normaliser(texte)
    .split(' ')
    .map((norme, i) => ({ brut: norme, norme, debut: debut + i * pas, fin: debut + (i + 1) * pas }))
}

describe('SuiviMots', () => {
  it('keeps the final words and replaces the provisional ones', () => {
    const suivi = new SuiviMots()
    suivi.recevoir({
      texte: 'Bonjour',
      definitif: false,
      mots: [{ mot: 'Bonjour', debut: 0, fin: 0.4 }],
    })
    suivi.recevoir({
      texte: 'Bonjour à tous.',
      definitif: true,
      mots: [
        { mot: 'Bonjour', debut: 0, fin: 0.4 },
        { mot: 'à', debut: 0.4, fin: 0.5 },
        { mot: 'tous.', debut: 0.5, fin: 0.8 },
      ],
    })
    suivi.recevoir({ texte: 'Ce', definitif: false, mots: [{ mot: 'Ce', debut: 1, fin: 1.1 }] })
    suivi.recevoir({
      texte: 'Ce soir',
      definitif: false,
      mots: [
        { mot: 'Ce', debut: 1, fin: 1.1 },
        { mot: 'soir', debut: 1.1, fin: 1.4 },
      ],
    })
    expect(suivi.texte()).toBe('bonjour à tous ce soir')
  })

  it('splits a piece that holds two words', () => {
    const suivi = new SuiviMots()
    suivi.recevoir({
      texte: 'du coup',
      definitif: true,
      mots: [{ mot: 'du coup,', debut: 2, fin: 2.4 }],
    })
    expect(suivi.mots().map((m) => [m.norme, m.debut])).toEqual([
      ['du', 2],
      ['coup', 2.2],
    ])
  })
})

describe('expressions', () => {
  it('finds an expression of several words, wherever it is', () => {
    const trouvees = trouverExpressions(mots("Alors du coup je pense, en fait, qu'on y va"), [
      'du coup',
      'en fait',
      'genre',
    ])
    expect(trouvees.map((o) => o.expression)).toEqual(['du coup', 'en fait'])
  })

  it('counts an occurrence once, however often the text is revised', () => {
    const compteur = new CompteurExpressions(['du coup'])
    expect(compteur.examiner(mots('alors du'))).toHaveLength(0)
    expect(compteur.examiner(mots('alors du coup'))).toHaveLength(1)
    expect(compteur.examiner(mots('alors du coup on'))).toHaveLength(0)
    expect(compteur.examiner(mots('alors du coup on y va du coup', 0, 0.3))).toHaveLength(1)
    expect(compteur.total()).toBe(2)
  })
})

describe('suivreLecture', () => {
  const texte = "Bonsoir à tous, et bienvenue dans l'émission de la nuit."

  it('follows the text word by word', () => {
    expect(suivreLecture(texte, mots('bonsoir à tous et bienvenue')).position).toBe(5)
  })

  it('forgives one letter in a long word, and leaves a skipped word unread', () => {
    const lecture = suivreLecture(texte, mots("bonsoir à tous bienvenu dans l'émission"))
    expect(lecture.position).toBe(7)
    expect(lecture.lus.slice(0, 7)).toEqual([true, true, true, false, true, true, true])
  })

  it('does not jump far ahead on a word said out of place', () => {
    expect(suivreLecture(texte, mots('nuit')).position).toBe(0)
  })
})

describe('syllabes', () => {
  it('counts the syllables a French speaker says', () => {
    expect(syllabes('bonjour')).toBe(2)
    expect(syllabes('pense')).toBe(1)
    expect(syllabes('télétravail')).toBe(4)
    expect(syllabes('collègues')).toBe(2)
    expect(syllabes('à')).toBe(1)
  })
})

describe('numbers, written or heard', () => {
  it('spells numbers the French way', () => {
    expect(nombreEnMots(2015)).toEqual(['deux', 'mille', 'quinze'])
    expect(nombreEnMots(71)).toEqual(['soixante', 'et', 'onze'])
    expect(nombreEnMots(80)).toEqual(['quatre-vingts'])
    expect(nombreEnMots(97)).toEqual(['quatre-vingt-dix-sept'])
    expect(nombreEnMots(21)).toEqual(['vingt', 'et', 'un'])
    expect(nombreEnMots(300)).toEqual(['trois', 'cents'])
    expect(motsALire('Rendez-vous à 6h30, quai 2.')).toEqual(['rendez-vous', 'à', 'six', 'heures', 'trente', 'quai', 'deux'])
  })

  it('follows a reading when the recogniser writes digits for words in the text', () => {
    const texte = 'Fernand chante depuis deux mille quinze, chaque matin.'
    const entendus = ['Fernand', 'chante', 'depuis', '2015', 'chaque', 'matin'].map((m, i) => ({
      brut: m,
      norme: m.toLowerCase(),
      debut: i * 0.4,
      fin: i * 0.4 + 0.3,
    }))
    expect(suivreLecture(texte, entendus).position).toBe(8)
  })
})
