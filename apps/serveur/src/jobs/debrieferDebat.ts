// debriefer_debat: the note at the end of a face-à-face (cahier chapter 10, screen E4).
//
// It reads the written transcript and nothing else. There is no debate audio anywhere to read,
// which is the whole point of chapter 2: the voice is never kept. Idempotent: a debate that
// already has its note is left alone, so a retry after a crash never rewrites it.
import { z } from 'zod'

import {
  ajouterConsommationDebrief,
  debriefDejaEcrit,
  enregistrerDebrief,
  lireTranscriptionDebat,
  type Executeur,
} from '../db.js'
import { ajouterTexte, type ConsommationTexte } from '../debat/consommation.js'
import type { Adversaire } from '../debat/fournisseurs.js'
import type { HandlerJob } from './types.js'

export interface DependancesDebrief {
  ex: Executeur
  adversaire: Adversaire
}

const SchemaCharge = z.object({ debat_id: z.uuid() })

export function creerHandlerDebrieferDebat(deps: DependancesDebrief): HandlerJob {
  return async (job, contexte) => {
    const charge = SchemaCharge.safeParse(job.charge)
    if (!charge.success) {
      throw new Error(`Invalid charge for debriefer_debat: ${z.prettifyError(charge.error)}`)
    }
    const debatId = charge.data.debat_id
    const journal = contexte.log.child({ debat_id: debatId })

    if (await debriefDejaEcrit(deps.ex, debatId)) {
      journal.info('debriefing deja ecrit')
      return
    }

    const debat = await lireTranscriptionDebat(deps.ex, debatId)
    if (!debat) {
      journal.warn('debat introuvable, rien a debriefer')
      return
    }
    if (debat.tours.length === 0) {
      // The screen reads "no note yet" as "still being written" and polls. Writing the empty
      // note is what ends that: a debate with nothing in it has nothing to say, and says so.
      await enregistrerDebrief(deps.ex, debatId, {
        bilan: '',
        verdict: null,
        moments: [],
        levier: null,
        provisoire: false,
      })
      journal.info('debat sans aucun tour, debriefing vide ecrit')
      return
    }

    const consommation: ConsommationTexte = {
      jetons_entree: 0,
      jetons_caches: 0,
      jetons_sortie: 0,
      appels: 0,
      ...(deps.adversaire.modeleDebrief ? { modele: deps.adversaire.modeleDebrief } : {}),
    }
    const debrief = await deps.adversaire.debriefer({
      these: debat.these,
      ton: debat.ton,
      tours: debat.tours.map((tour) => ({
        numero: tour.numero,
        locuteur: tour.locuteur,
        texte: tour.texte,
      })),
      surConsommation: (partie) => ajouterTexte(consommation, partie),
    })
    await enregistrerDebrief(deps.ex, debatId, debrief)
    if (consommation.appels > 0) await ajouterConsommationDebrief(deps.ex, debatId, consommation)
    journal.info({ moments: debrief.moments.length }, 'debriefing ecrit')
  }
}
