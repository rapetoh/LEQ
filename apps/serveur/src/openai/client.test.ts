import { describe, expect, it } from 'vitest'
import {
  contientContraste,
  contientFormuleInterdite,
  contientVocabulaireInterne,
  redresserApostrophes,
  typographier,
} from './client.js'

// docs/STRINGS.md, « How the text must not sound », applied to the only French the codebase does
// not write itself. The prompt bans these and the model produces them about one turn in three.
describe('ce que Rétor ne doit pas avoir écrit', () => {
  it('reconnaît la paire contrastive', () => {
    expect(
      contientContraste(
        "Dire la vérité n'est jamais pour se faire plaisir : c'est respecter l'autre.",
      ),
    ).toBe(true)
    expect(contientContraste("Ce n'est pas un argument, c'est une intuition.")).toBe(true)
    expect(contientContraste('Mentir n’est pas aider, mais tromper.')).toBe(true)
  })

  it('laisse passer une phrase plate', () => {
    expect(contientContraste('Dire la vérité respecte la personne en face.')).toBe(false)
    expect(contientContraste("Tu n'as pas répondu à la question sur le coût.")).toBe(false)
  })

  it('redresse les apostrophes', () => {
    expect(redresserApostrophes('C’est l’autre qui décide')).toBe("C'est l'autre qui décide")
  })
})

// The same rule on the judge's remarks and the debrief, which reach the feedback screen.
describe('ce que Bulle ne doit pas avoir écrit', () => {
  it('reconnaît les formes interdites', () => {
    expect(contientFormuleInterdite('Tu appuies ton idée, pas ta preuve.')).toBe(true)
    expect(contientFormuleInterdite("Voici ce que j'ai remarqué dans ta prise.")).toBe(true)
    expect(contientFormuleInterdite('Et toi, tu as cité un chiffre sans source.')).toBe(true)
    expect(contientFormuleInterdite('Tu as tenu ta ligne — jusqu’au bout.')).toBe(true)
    expect(contientFormuleInterdite('Bien joué !')).toBe(true)
    expect(contientFormuleInterdite("Ce n'est pas un argument, c'est une intuition.")).toBe(true)
  })

  it('laisse passer une remarque plate et précise', () => {
    expect(
      contientFormuleInterdite('Tu as donné deux exemples, tous les deux tirés de ton travail.'),
    ).toBe(false)
    expect(contientFormuleInterdite('Ta conclusion reprend mot pour mot ta première phrase.')).toBe(
      false,
    )
    expect(contientFormuleInterdite('Tu ne cites aucune source pour le chiffre de 40 %.')).toBe(
      false,
    )
  })
})

// A feedback talks about what the person did: never about itself, the transcript or the app.
describe('ce que Bulle ne dit jamais d’elle-même', () => {
  it('reconnaît nos mots et une phrase qui commence par « Je »', () => {
    expect(contientVocabulaireInterne('La transcription montre trois « euh ».')).toBe(true)
    expect(contientVocabulaireInterne("Tu as tenu. J'ai relevé deux béquilles.")).toBe(true)
    expect(contientVocabulaireInterne('Je te conseille de finir ta phrase.')).toBe(true)
    expect(contientVocabulaireInterne("L'application a mesuré ton débit.")).toBe(true)
  })

  it('laisse passer une phrase sur ce que la personne a fait, même quand elle cite un « je »', () => {
    expect(contientVocabulaireInterne('Tu as dit « je pense » trois fois de suite.')).toBe(false)
    expect(contientVocabulaireInterne('On sait tout de suite qui tu es.')).toBe(false)
  })
})

describe('la typographie de ce que la personne lit', () => {
  it('remplace le tiret et le point d’exclamation, et pose les espaces', () => {
    expect(typographier('Tu as tenu \u2014 jusqu’au bout !')).toBe("Tu as tenu, jusqu'au bout.")
    expect(typographier('Une idée: une phrase? Oui.')).toBe(
      'Une idée\u00a0: une phrase\u202f? Oui.',
    )
  })
})
