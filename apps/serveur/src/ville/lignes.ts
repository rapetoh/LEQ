// Every line of a scene the phone fetches from the store of spoken lines (`/ville/voix`), as the
// step screens of apps/mobile ask for them: a conversation's first line, a plea's objection and
// its decision, the questions of an interview, the pleas of « Juge », the recording of « Les
// béquilles », every version of « Le ton juste ». What is written live (a reply, a debate) is not
// stored and is not here.
import type { RegistreTon, Scenario } from '@leq/domaine'

export interface LigneGardee {
  personnage: string
  texte: string
  ton?: string
  registre?: RegistreTon
}

export function lignesGardees(scenario: Pick<Scenario, 'etapes'>): LigneGardee[] {
  const lignes: LigneGardee[] = []
  for (const e of scenario.etapes) {
    switch (e.mecanique) {
      case 'dialoguer':
        lignes.push({ personnage: e.avec, texte: e.ouverture })
        break
      case 'plaider':
        if (e.objection) lignes.push({ personnage: e.objection.par, texte: e.objection.texte })
        lignes.push({ personnage: e.juge, texte: e.decision.gagnee })
        lignes.push({ personnage: e.juge, texte: e.decision.perdue })
        break
      case 'repondre':
        for (const q of e.questions) lignes.push({ personnage: e.par, texte: q.texte })
        break
      case 'juger':
        for (const p of e.plaidoiries) lignes.push({ personnage: p.par, texte: p.texte })
        break
      case 'reperer':
        lignes.push({ personnage: e.voix, texte: e.texte })
        break
      case 'ecouter_ton':
        for (const m of e.manches) {
          for (const v of m.versions) {
            lignes.push({
              personnage: m.par,
              texte: m.phrase,
              ton: v.ton,
              ...(v.registre ? { registre: v.registre } : {}),
            })
          }
        }
        break
      default:
        break
    }
  }
  return lignes
}
