import { describe, expect, it } from 'vitest'
import { estModifie, texteDeValeur, validerSaisie } from './validation'

describe('validerSaisie', () => {
  it('parses numbers, accepting a French decimal comma', () => {
    expect(validerSaisie('points_par_defi', 'nombre', '30')).toEqual({ ok: true, valeur: 30 })
    expect(validerSaisie('x', 'nombre', '2,5')).toEqual({ ok: true, valeur: 2.5 })
  })

  it('refuses an empty or non-numeric number', () => {
    expect(validerSaisie('x', 'nombre', '')).toEqual({ ok: false, erreur: 'Saisis une valeur.' })
    expect(validerSaisie('x', 'nombre', 'abc')).toEqual({ ok: false, erreur: 'Saisis un nombre.' })
  })

  it('applies the contract rule of a known key', () => {
    expect(validerSaisie('points_par_defi', 'nombre', '-1').ok).toBe(false)
  })

  it('stores in the key unit what Rebecca typed in the unit people use', () => {
    expect(validerSaisie('purge_anonymes_heures', 'nombre', '30')).toEqual({
      ok: true,
      valeur: 720,
    })
    expect(validerSaisie('silence_fin_tour_debat_ms', 'nombre', '2,2')).toEqual({
      ok: true,
      valeur: 2200,
    })
    expect(validerSaisie('poids_jugement', 'nombre', '35')).toEqual({ ok: true, valeur: 0.35 })
  })

  it('reads the filler words as a list typed with commas', () => {
    expect(validerSaisie('mots_bequilles', 'json', 'Euh, du coup ,, en fait, euh')).toEqual({
      ok: true,
      valeur: ['euh', 'du coup', 'en fait'],
    })
    expect(validerSaisie('mots_bequilles', 'json', ' , ').ok).toBe(false)
  })

  it('parses JSON and reports a broken document', () => {
    expect(validerSaisie('x', 'json', '{"a": 1}')).toEqual({ ok: true, valeur: { a: 1 } })
    expect(validerSaisie('x', 'json', '{')).toEqual({ ok: false, erreur: 'Format invalide.' })
  })

  it('keeps booleans and text, and lets the booking link be emptied', () => {
    expect(validerSaisie('x', 'booleen', true)).toEqual({ ok: true, valeur: true })
    expect(validerSaisie('x', 'texte', 'bonjour')).toEqual({ ok: true, valeur: 'bonjour' })
    expect(validerSaisie('x', 'texte', '   ').ok).toBe(false)
    expect(validerSaisie('lien_reservation_rebecca', 'texte', '')).toEqual({ ok: true, valeur: '' })
  })
})

describe('texteDeValeur and estModifie', () => {
  it('round-trips a stored value into the field and back', () => {
    expect(texteDeValeur('x', 'nombre', 25)).toBe('25')
    expect(texteDeValeur('purge_anonymes_heures', 'nombre', 720)).toBe('30')
    expect(texteDeValeur('silence_fin_tour_debat_ms', 'nombre', 2200)).toBe('2,2')
    expect(texteDeValeur('poids_mesure', 'nombre', 0.65)).toBe('65')
    expect(texteDeValeur('mots_bequilles', 'json', ['euh', 'du coup'])).toBe('euh, du coup')
    expect(estModifie('x', 'nombre', 25, '25')).toBe(false)
    expect(estModifie('x', 'nombre', 25, '26')).toBe(true)
    expect(estModifie('silence_fin_tour_debat_ms', 'nombre', 2200, '2,2')).toBe(false)
    expect(estModifie('x', 'json', { a: 1 }, '{"a":1}')).toBe(false)
    expect(estModifie('x', 'booleen', false, true)).toBe(true)
  })
})
