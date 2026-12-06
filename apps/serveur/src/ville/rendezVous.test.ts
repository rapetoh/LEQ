import { describe, expect, it } from 'vitest'

import { ecrireRendezVous, lireRendezVous } from './rendezVous.js'

// The person describes a moment of their own life and a model writes the scene. These run on a
// fake model: what is tested is what the server does with its answers.

const CONFIG = { cle: 'test' }

function brouillon(change: Record<string, unknown> = {}): string {
  return JSON.stringify({
    genre: 'entretien',
    titre: 'Entretien chez Vélo Plus',
    accroche: 'Jeudi, un entretien pour un poste de vendeur dans un magasin de vélos.',
    situation:
      'Tu passes jeudi un entretien pour un poste de vendeur. Nadia, la responsable, veut savoir ce que tu connais du vélo et comment tu parles aux clients.',
    consigne: 'Réponds à chaque question en donnant un exemple précis.',
    questions: [
      {
        texte: 'Pourquoi notre magasin ?',
        attendu: [{ cle: 'motivation', description: 'Une raison précise: un détail du magasin' }],
        conseil: 'Cite un détail du magasin que tu as vu toi-même.',
      },
      {
        texte: 'Un client furieux revient avec un vélo crevé!',
        attendu: [{ cle: 'calme', description: "Écouter d'abord, proposer ensuite" }],
        conseil: 'Commence par reformuler ce que le client te reproche.',
      },
    ],
    sujets: [],
    duree_s: 0,
    cartes: [],
    conseil: '',
    ...change,
  })
}

function modele(...reponses: Array<string | Error>) {
  const appels: Array<{ corps: Record<string, unknown>; delaiMs: number }> = []
  const transport = async (corps: Record<string, unknown>, delaiMs: number) => {
    appels.push({ corps, delaiMs })
    const r = reponses.shift()
    if (r === undefined) throw new Error('plus de réponse')
    if (r instanceof Error) throw r
    return { choices: [{ message: { content: r } }] }
  }
  return { appels, transport }
}

const dernierMessage = (corps: Record<string, unknown>) => {
  const messages = corps.messages as Array<{ role: string; content: string }>
  return messages[messages.length - 1]!.content
}

describe("the person's own scene", () => {
  it("ships a clean answer from one call, set in the app's typography", async () => {
    const m = modele(brouillon())
    const r = await ecrireRendezVous(CONFIG, 'Jeudi, entretien chez Vélo Plus', m)
    expect(m.appels).toHaveLength(1)
    expect(r.activite).toBe('entretien')
    expect(r.titre).toBe('Entretien chez Vélo Plus')
    const etape = r.contenu.etapes[0]!
    if (etape.mecanique !== 'repondre') throw new Error('repondre attendu')
    // The recruiter's line keeps its « ! », with the narrow space before it.
    expect(etape.questions[1]!.texte).toBe('Un client furieux revient avec un vélo crevé\u202f!')
    expect(etape.questions[0]!.attendu[0]!.description).toBe(
      'Une raison précise\u00a0: un détail du magasin',
    )
    expect(etape.questions[1]!.attendu[0]!.description).toBe("Écouter d'abord, proposer ensuite")
  })

  it('sends a title too long back once and ships the second answer whole', async () => {
    const long = 'Entretien chez Vélo Plus pour le poste de vendeur en magasin'
    const m = modele(brouillon({ titre: long }), brouillon({ titre: 'Entretien chez Vélo Plus' }))
    const r = await ecrireRendezVous(CONFIG, 'Jeudi, entretien chez Vélo Plus', m)
    expect(m.appels).toHaveLength(2)
    expect(dernierMessage(m.appels[1]!.corps)).toContain(
      `titre : ${long.length} caractères, 40 au plus`,
    )
    expect(r.titre).toBe('Entretien chez Vélo Plus')
  })

  it('refuses a situation still too long after the correction, rather than cutting it', async () => {
    const situation = 'Tu passes un entretien. '.repeat(15)
    const m = modele(brouillon({ situation }), brouillon({ situation }))
    await expect(ecrireRendezVous(CONFIG, 'Jeudi, entretien', m)).rejects.toThrow(
      /situation : \d+ caractères, 280 au plus/u,
    )
    expect(m.appels).toHaveLength(2)
  })

  it('sends a banned shape back once, and ships the better answer when it stays', async () => {
    const contraste = "Ce n'est pas une épreuve, c'est une conversation."
    const m = modele(
      brouillon({ consigne: contraste, accroche: 'Voici ton entretien de jeudi.' }),
      brouillon({ consigne: contraste }),
    )
    const r = await ecrireRendezVous(CONFIG, 'Jeudi, entretien', m)
    expect(dernierMessage(m.appels[1]!.corps)).toContain('« Voici » annonce au lieu de dire')
    expect(r.contenu.accroche).not.toContain('Voici')
  })

  it('keeps the first answer when the correction fails or there is no time left for it', async () => {
    const accroche = 'Voici ton entretien de jeudi.'
    const echec = modele(brouillon({ accroche }), new Error('délai dépassé'))
    const r = await ecrireRendezVous(CONFIG, 'Jeudi, entretien', echec)
    expect(echec.appels).toHaveLength(2)
    expect(r.contenu.accroche).toBe(accroche)

    const presse = modele(brouillon({ accroche }))
    await ecrireRendezVous(CONFIG, 'Jeudi, entretien', { ...presse, budgetMs: 10_000 })
    expect(presse.appels).toHaveLength(1)
    expect(presse.appels[0]!.delaiMs).toBe(10_000)
  })

  it('reads an answer that is not JSON as one to send back', () => {
    const lu = lireRendezVous('{"genre":')
    expect(lu.contenu).toBeNull()
    expect(lu.bloquants).toEqual(["réponse : JSON illisible, renvoie l'objet entier"])
  })
})
