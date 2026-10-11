// evaluer_jeu: the score of a game played by tapping (défi of format `jeu`, 2026-10-11).
//
// The phone already showed the person their result, computed with the same function from
// @leq/domaine. The worker computes it again from what the phone sent and the game as the bank
// holds it, then validates the step and pays the points in one transaction. A game is an
// attempt like a take: it counts for the streak, and its step moves only on the server's word.
import { evaluerJeuTactile, JeuSchema, ReponsesJeuSchema } from '@leq/domaine'
import { z } from 'zod'

import type { ResultatTentative } from '../db.js'
import type { HandlerJob } from './types.js'

export interface DependancesEvaluerJeu {
  lireStatut(tentativeId: string): Promise<string | null>
  lireJeu(tentativeId: string): Promise<{ jeu: unknown; reponses: unknown } | null>
  enregistrer(tentativeId: string, resultat: unknown): Promise<ResultatTentative | null>
  /** An attempt whose game or answers cannot be read: finished, scored on nothing. */
  abandonner(tentativeId: string, erreur: string): Promise<void>
}

const SchemaCharge = z.object({ tentative_id: z.uuid() })

export function creerHandlerEvaluerJeu(deps: DependancesEvaluerJeu): HandlerJob {
  return async (job, contexte) => {
    const charge = SchemaCharge.safeParse(job.charge)
    if (!charge.success) {
      throw new Error(`Invalid charge for evaluer_jeu: ${z.prettifyError(charge.error)}`)
    }
    const id = charge.data.tentative_id
    const journal = contexte.log.child({ tentative_id: id })

    const statut = await deps.lireStatut(id)
    if (statut === null) {
      journal.warn('tentative introuvable, rien a noter')
      return
    }
    if (statut === 'retour_disponible' || statut === 'abandon_technique') {
      journal.info('jeu deja note')
      return
    }
    const lu = await deps.lireJeu(id)
    const jeu = JeuSchema.safeParse(lu?.jeu)
    const reponses = ReponsesJeuSchema.safeParse(lu?.reponses)
    if (
      !lu ||
      !jeu.success ||
      !reponses.success ||
      jeu.data.mecanique !== reponses.data.mecanique
    ) {
      // Retrying would read the same rows: the attempt ends here, and the step does not move.
      await deps.abandonner(id, 'jeu ou reponses illisibles')
      journal.warn('jeu ou reponses illisibles, tentative abandonnee')
      return
    }
    const resultat = evaluerJeuTactile(jeu.data, reponses.data)
    const applique = await deps.enregistrer(id, resultat)
    journal.info({ reussi: resultat.reussi, etoiles: resultat.etoiles, applique }, 'jeu note')
  }
}
