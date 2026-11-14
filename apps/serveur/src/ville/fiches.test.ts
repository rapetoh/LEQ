import { describe, expect, it, vi } from 'vitest'

import type { Executeur } from '../db.js'
import {
  consignesLieu,
  lireLieu,
  operationEcoute,
  lirePersonnage,
  operationLieu,
  operationPersonnage,
  type CarriereFiche,
  type RedacteurFiche,
} from './fiches.js'

// Rebecca corrects a place or a character by voice: the record comes back whole, her change
// made, and nothing the city cannot read gets through.

const MARCHE = {
  nom: 'Marché',
  description: 'Vends à la criée et négocie au bon prix.',
  ouverture: { genre: 'victoires' as const, n: 1 },
}

const CARRIERES: CarriereFiche[] = [
  { cle: 'avocat', nom: 'Avocat', rangs: ['Stagiaire', 'Collaboratrice ou Collaborateur'] },
]

const MAMADOU = {
  nom: 'Mamadou',
  role: 'Primeur au marché',
  caractere: 'Jovial et têtu. Il cède si on lui parle de ses fruits.',
}

function redacteur(reponse: unknown) {
  const appels: Array<{ systeme: string; texte: string }> = []
  const fake: RedacteurFiche = {
    rediger: vi.fn(async (systeme: string, texte: string) => {
      appels.push({ systeme, texte })
      return reponse
    }),
  }
  return { fake, appels }
}

describe('a place, corrected by voice', () => {
  it('tells the model the place as it is and the careers it can open on', () => {
    const consignes = consignesLieu(MARCHE, CARRIERES)
    expect(consignes).toContain('« Marché »')
    expect(consignes).toContain('après une scène gagnée')
    expect(consignes).toContain('- avocat : Avocat (rangs : 1 Stagiaire, 2 Collaboratrice ou')
  })

  it('takes the new opening and sets the texts in the city typography', () => {
    const lu = lireLieu(
      {
        nom: 'Marché',
        description: 'Vends à la criée : négocie au bon prix !',
        ouverture: { genre: 'victoires', n: 3, carriere: null, rang: null },
        incompris: ['et le café aussi'],
      },
      MARCHE,
      CARRIERES,
    )
    expect(lu.lieu.ouverture).toEqual({ genre: 'victoires', n: 3 })
    expect(lu.lieu.description).toBe('Vends à la criée : négocie au bon prix !')
    expect(lu.incompris).toEqual(['et le café aussi'])
  })

  it('keeps her opening when the model names a career the city does not have', () => {
    const lu = lireLieu(
      {
        nom: '',
        description: '',
        ouverture: { genre: 'rang', n: null, carriere: 'pompier', rang: 2 },
        incompris: [],
      },
      MARCHE,
      CARRIERES,
    )
    expect(lu.lieu).toEqual(MARCHE)
  })

  it('reads the careers, writes nothing, and refuses a request without the place', async () => {
    const requetes: string[] = []
    const db: Executeur = {
      query: vi.fn(async (sql: string) => {
        requetes.push(sql)
        const rows = [
          {
            cle: 'avocat',
            nom: 'Avocat',
            rangs: [{ titre_f: 'Stagiaire', titre_m: 'Stagiaire' }],
          },
        ]
        return { rows, rowCount: 1, command: 'SELECT', oid: 0, fields: [] }
      }) as Executeur['query'],
    }
    const r = redacteur({
      nom: 'Marché',
      description: MARCHE.description,
      ouverture: { genre: 'rang', n: null, carriere: 'avocat', rang: 1 },
      incompris: [],
    })
    const operation = operationLieu(db, r.fake)
    await expect(operation.executer({ texte: 'Ouvre-le.', parametres: {} })).rejects.toThrow()
    const resultat = (await operation.executer({
      texte: "Ouvre-le au premier rang d'avocat.",
      parametres: { lieu: MARCHE },
    })) as { lieu: { ouverture: unknown } }
    expect(resultat.lieu.ouverture).toEqual({ genre: 'rang', carriere: 'avocat', rang: 1 })
    expect(requetes.every((q) => /^\s*select\b/i.test(q))).toBe(true)
    expect(r.appels[0]?.texte).toBe("Ouvre-le au premier rang d'avocat.")
  })
})

describe('a character, corrected by voice', () => {
  it('keeps what she did not change and drops the final period of a role', () => {
    const lu = lirePersonnage(
      {
        nom: 'Mamadou',
        role: 'Primeur au marché depuis vingt ans.',
        caractere: '',
        incompris: [],
      },
      MAMADOU,
    )
    expect(lu.personnage).toEqual({ ...MAMADOU, role: 'Primeur au marché depuis vingt ans' })
  })

  it('sends the character as it is with her words', async () => {
    const r = redacteur({ ...MAMADOU, caractere: 'Bourru et têtu.', incompris: [] })
    const resultat = (await operationPersonnage(r.fake).executer({
      texte: 'Rends-le plus bourru.',
      parametres: { personnage: MAMADOU },
    })) as { personnage: { caractere: string } }
    expect(resultat.personnage.caractere).toBe('Bourru et têtu.')
    expect(r.appels[0]?.systeme).toContain(
      '« Jovial et têtu. Il cède si on lui parle de ses fruits. »',
    )
  })
})

describe('a voice, heard before it is chosen', () => {
  it('says the line in the voice asked for, and refuses anything else', async () => {
    const dire = vi.fn(async () => new Uint8Array([1, 2, 3]))
    const operation = operationEcoute(dire)
    expect(operation.accepteVide).toBe(true)
    const resultat = (await operation.executer({
      texte: '',
      parametres: { voix: 'coral', texte: 'Bonjour.' },
    })) as { audio: string }
    expect(dire).toHaveBeenCalledWith('coral', 'Bonjour.')
    expect(resultat.audio).toBe('AQID')
    await expect(
      operation.executer({ texte: '', parametres: { voix: '../x', texte: 'Bonjour.' } }),
    ).rejects.toThrow()
    await expect(
      operation.executer({ texte: '', parametres: { voix: 'coral', texte: '' } }),
    ).rejects.toThrow()
  })
})
