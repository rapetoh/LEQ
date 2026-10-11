import { describe, expect, it } from 'vitest'
import type { Defi, ModeleActe } from './defis'
import {
  actesSansDefiCommun,
  defisJamaisAjoutes,
  mesuresEnJson,
  mesuresUtilisees,
  saisieDepuisRegle,
  saisieRegleVierge,
  seuilLisible,
  validerRegle,
  type RegleParcours,
} from './parcours'

function defi(surcharges: Partial<Defi>): Defi {
  return {
    id: 'a',
    cle: 'a',
    ordre_acte: 1,
    ordre: 1,
    format: 'standard',
    titre: 'Le premier bonjour',
    consigne: 'c',
    focus: null,
    plan: [],
    texte_a_lire: null,
    duree_lecture_s: null,
    duree_preparation_s: null,
    duree_max_s: 120,
    points: 25,
    competence: 'voix',
    seuil_reussite: 18,
    provisoire: true,
    actif: true,
    obligatoire: true,
    jeu: null,
    cree_le: 'x',
    modifie_le: 'x',
    ...surcharges,
  }
}

const acte = (ordre: number): ModeleActe => ({
  ordre,
  titre: `Acte ${ordre}`,
  sous_titre: null,
  objectif: null,
  cree_le: 'x',
  modifie_le: 'x',
})

const regleMesure: RegleParcours = {
  id: 'r2',
  defi_id: 'b',
  source: 'mesure',
  question: null,
  valeur: null,
  mesure: 'volume.ratio_chutes',
  comparaison: 'au_dessus',
  seuil: 0.4,
  effet: 'inclure',
  actif: true,
  cree_le: 'x',
  modifie_le: 'x',
}

describe('validerRegle', () => {
  it('needs a défi', () => {
    const r = validerRegle(saisieRegleVierge())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erreurs.defi_id).toBe('requis')
  })

  it('writes an answer rule with no measure fields', () => {
    const r = validerRegle({ ...saisieRegleVierge('d'), question: 'objectif', valeur: 'clarte' })
    expect(r).toEqual({
      ok: true,
      valeur: {
        defi_id: 'd',
        source: 'reponse',
        question: 'objectif',
        valeur: 'clarte',
        mesure: null,
        comparaison: null,
        seuil: null,
        effet: 'inclure',
        actif: true,
      },
    })
  })

  it('refuses an answer that does not belong to the question', () => {
    const r = validerRegle({ ...saisieRegleVierge('d'), question: 'contexte', valeur: 'trac' })
    expect(r.ok).toBe(false)
  })

  it('reads a French decimal and stores a percentage as a ratio', () => {
    const r = validerRegle({
      ...saisieRegleVierge('d'),
      source: 'mesure',
      mesure: 'volume.ratio_chutes',
      seuil: '40',
    })
    expect(r.ok && r.valeur.seuil).toBe(0.4)
    const s = validerRegle({
      ...saisieRegleVierge('d'),
      source: 'mesure',
      mesure: 'debit.stabilite',
      seuil: '0,3',
    })
    expect(s.ok && s.valeur.seuil).toBe(0.3)
  })

  it('needs a threshold for a measure rule', () => {
    const r = validerRegle({ ...saisieRegleVierge('d'), source: 'mesure', seuil: ' ' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erreurs.seuil).toBe('requis')
  })

  it('reads a stored rule back as Rebecca typed it', () => {
    expect(saisieDepuisRegle(regleMesure).seuil).toBe('40')
    expect(seuilLisible('volume.ratio_chutes', 0.4)).toBe('40')
    expect(seuilLisible('debit.stabilite', 0.35)).toBe('0,35')
  })
})

describe('what the page warns about', () => {
  it('names a défi kept for rules that no active rule brings in', () => {
    const defis = [
      defi({ id: 'a' }),
      defi({ id: 'b', obligatoire: false }),
      defi({ id: 'c', obligatoire: false }),
    ]
    const regles = [regleMesure, { ...regleMesure, id: 'r3', defi_id: 'c', actif: false }]
    expect(defisJamaisAjoutes(defis, regles).map((d) => d.id)).toEqual(['c'])
  })

  it('names an act with no défi for everyone', () => {
    const defis = [
      defi({ id: 'a', ordre_acte: 1 }),
      defi({ id: 'b', ordre_acte: 2, obligatoire: false }),
      defi({ id: 'c', ordre_acte: 3, obligatoire: false, actif: false }),
    ]
    expect(actesSansDefiCommun([acte(1), acte(2), acte(3)], defis).map((a) => a.ordre)).toEqual([2])
  })
})

describe('the preview', () => {
  it('asks only for the measures active rules read', () => {
    expect(
      mesuresUtilisees([
        regleMesure,
        { ...regleMesure, id: 'x', mesure: 'debit.stabilite', actif: false },
      ]),
    ).toEqual(['volume.ratio_chutes'])
  })

  it('nests the measures the way the diagnostic stores them', () => {
    expect(mesuresEnJson({ 'debit.mots_par_minute': '182', 'volume.ratio_chutes': '40' })).toEqual({
      debit: { mots_par_minute: 182 },
      volume: { ratio_chutes: 0.4 },
    })
    expect(mesuresEnJson({ 'debit.mots_par_minute': '' })).toBeNull()
  })
})
