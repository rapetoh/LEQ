import {
  aDesPrisesRecentes,
  arrondir,
  debitAffiche,
  estPremierJour,
  evolutionAppuis,
  lireGrille,
  initialeJour,
  moinsDAppuis,
  positionDebit,
  zoneDebit,
} from '@/services/progresVue'
import { lireHeure, planifier, textesRappels } from '@/services/rappels'

describe('evolutionAppuis', () => {
  const semaines = [
    { semaine: '2026-07-27', prises: 2, par_type: { euh: 28, 'du coup': 18 } },
    { semaine: '2026-08-03', prises: 0, par_type: {} },
    { semaine: '2026-08-31', prises: 3, par_type: { euh: 15, 'du coup': 9, 'en fait': 12 } },
  ]

  it('reads per take, first week with takes against the last, most used words first', () => {
    expect(evolutionAppuis(semaines)).toEqual([
      { mot: 'euh', avant: 14, apres: 5 },
      { mot: 'du coup', avant: 9, apres: 3 },
      { mot: 'en fait', avant: 0, apres: 4 },
    ])
    expect(moinsDAppuis(evolutionAppuis(semaines))).toBe(true)
  })

  it('gives no before while every take sits in the same week', () => {
    const uneSemaine = [{ semaine: '2026-10-05', prises: 2, par_type: { 'du coup': 2 } }]
    expect(evolutionAppuis(uneSemaine)).toEqual([{ mot: 'du coup', avant: null, apres: 1 }])
    expect(moinsDAppuis(evolutionAppuis(uneSemaine))).toBe(false)
  })

  it('is empty without an analysed take', () => {
    expect(evolutionAppuis([])).toEqual([])
    expect(moinsDAppuis([])).toBe(false)
  })
})

describe('the pace bar', () => {
  it('names the zone that carries', () => {
    expect(zoneDebit(121)).toBe('pose')
    expect(zoneDebit(140)).toBe('zone')
    expect(zoneDebit(160)).toBe('presse')
  })

  it('clamps the marker between the ends of the bar', () => {
    expect(positionDebit(80)).toBe(0)
    expect(positionDebit(200)).toBe(1)
    expect(positionDebit(140)).toBeCloseTo(0.5)
    expect(positionDebit(20)).toBe(0)
  })

  it('formats through Intl with a French comma', () => {
    expect(arrondir(148.4)).toBe('148')
    expect(arrondir(2.25, 1)).toBe('2,3')
  })

  it('gives the initial of a day', () => {
    expect(initialeJour('2026-09-07')).toBe('L')
    expect(initialeJour('2026-09-06')).toBe('D')
  })
})

describe('planifier', () => {
  const base = {
    notif_rappel: true,
    heure_rappel: '21:30:00',
    notif_serie: true,
    heure_alerte_serie: 20,
    validee_aujourdhui: false,
  }
  const midi = new Date(2026, 8, 6, 12, 0, 0)

  it('schedules the daily reminder at the chosen hour and the alert this evening', () => {
    const plan = planifier(base, midi)
    expect(plan.quotidien).toEqual({ heure: 21, minute: 30 })
    expect(plan.alerte?.getHours()).toBe(20)
    expect(plan.alerte?.getDate()).toBe(6)
  })

  it('drops the alert once today is validated, or when the hour is past, or when switched off', () => {
    expect(planifier({ ...base, validee_aujourdhui: true }, midi).alerte).toBeNull()
    expect(planifier(base, new Date(2026, 8, 6, 20, 30, 0)).alerte).toBeNull()
    expect(planifier({ ...base, notif_serie: false }, midi).alerte).toBeNull()
  })

  it('drops the reminder when switched off and survives a broken hour', () => {
    expect(planifier({ ...base, notif_rappel: false }, midi).quotidien).toBeNull()
    expect(lireHeure('bidon')).toEqual({ heure: 21, minute: 30 })
    expect(lireHeure('07:05')).toEqual({ heure: 7, minute: 5 })
  })

  it('speaks of the scene of the day once La Ville replaced the défis', () => {
    const ville = textesRappels(true)
    expect(ville.quotidien.title).toBe("La scène du jour t'attend.")
    expect(JSON.stringify(ville)).not.toMatch(/défi|prise/i)
    expect(textesRappels(false).quotidien.title).toBe("Ton défi du jour t'attend.")
    expect(textesRappels(false).serie.body).toBe('Une prise avant minuit pour la conserver.')
  })
})

describe('the page after La Ville', () => {
  const resume = {
    serie: {} as never,
    points: { solde: 0, cumul: 0, cette_semaine: 0, formule: 'gratuit' as const },
    mois: { prises: 0, duree_parole_s: 61, defis_releves: 0, parties: 1, scenes_gagnees: 1 },
    ensemble: { prises: 0, parties: 1, debats: 0 },
    debit_recent: { valeur: 128, quand: '2026-11-12T10:00:00+00:00' },
    premiere: null,
    derniere: null,
    bequilles_semaines: [],
  }

  it('leaves the first-day screen to someone who has done nothing at all', () => {
    expect(estPremierJour(resume)).toBe(false)
    expect(estPremierJour({ ...resume, ensemble: { prises: 0, parties: 0, debats: 0 } })).toBe(true)
    // A server from before the city was counted: the first take decides, as it did.
    expect(estPremierJour({ ...resume, ensemble: null })).toBe(true)
  })

  it('states the most recent pace, from a scene or a take', () => {
    expect(debitAffiche(resume)).toEqual({ valeur: 128, quand: '2026-11-12T10:00:00+00:00' })
    const derniere = {
      enregistre_le: '2026-11-01T10:00:00+00:00',
      debit: 140,
      bequilles_par_minute: 2,
      silences_tenus: 1,
    }
    expect(debitAffiche({ ...resume, debit_recent: null, derniere })).toEqual({
      valeur: 140,
      quand: '2026-11-01T10:00:00+00:00',
    })
    expect(debitAffiche({ ...resume, debit_recent: null })).toBeNull()
  })

  it('draws the crutch words only with a take in the six weeks', () => {
    expect(aDesPrisesRecentes([])).toBe(false)
    expect(aDesPrisesRecentes([{ semaine: '2026-11-09', prises: 1, par_type: {} }])).toBe(true)
  })
})

describe("Rebecca's grid", () => {
  it('never shows an axis without a take this month as stable at last month', () => {
    const lecture = lireGrille([
      { cle: 'debit', nom: 'Débit', mois: 70, precedent: 60 },
      { cle: 'structure', nom: 'Structure', mois: null, precedent: 50 },
    ])
    expect(lecture?.periode).toBe('mois')
    expect(lecture?.lignes).toEqual([
      { cle: 'debit', nom: 'Débit', valeur: 70, sens: 'hausse', delta: 10 },
    ])
  })

  it('shows last month for what it is when this month has no scored take yet', () => {
    const lecture = lireGrille([{ cle: 'debit', nom: 'Débit', mois: null, precedent: 60 }])
    expect(lecture?.periode).toBe('moisDernier')
    expect(lecture?.lignes[0]?.sens).toBeNull()
  })

  it('says once that every axis is new', () => {
    expect(
      lireGrille([
        { cle: 'a', nom: 'A', mois: 40, precedent: null },
        { cle: 'b', nom: 'B', mois: 50, precedent: null },
      ])?.toutNouveau,
    ).toBe(true)
    expect(lireGrille([])).toBeNull()
  })
})
