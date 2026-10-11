// The operations of Rebecca's assistant (admin), one per page where she can dictate instead of
// typing. Each reads the bank it needs, asks the model for drafts, and checks them against the
// contract; none writes. The route is POST /admin-api/assistant/:operation (http.ts).
import type pg from 'pg'
import type { OperationAssistant } from './http.js'
import {
  lireExercices,
  ProposeurExercicesOpenAI,
  type ContexteExercices,
} from './exercices/dicter.js'
import { creerProposeurGrille } from './grille/contexte.js'
import { RedacteurOpenAI } from './grille/proposer.js'
import type { ConfigOpenAI } from './openai/client.js'
import { lirePropositions, ProposeurOpenAI, type DefiDictee } from './regles/dicter.js'

export function creerOperationsAssistant(
  pool: pg.Pool,
  openai: ConfigOpenAI,
): Record<string, OperationAssistant> {
  const regles = new ProposeurOpenAI(openai)
  const exercices = new ProposeurExercicesOpenAI(openai)
  const grille = creerProposeurGrille(pool, new RedacteurOpenAI(openai))

  return {
    // /grille: a whole grid to correct, from what she says, or from nothing but what the app
    // knows. `parametres.grille_id` names the version she is correcting.
    grille: {
      accepteVide: true,
      executer: grille,
    },

    // /parcours: who gets which défi, from what she knows about people.
    regles: {
      async executer({ texte }) {
        const { rows } = await pool.query<DefiDictee>(
          `select d.id, d.cle, d.ordre_acte, m.titre as titre_acte, d.titre, d.consigne,
                  d.focus, d.competence, d.obligatoire
             from public.defis d join public.modeles_actes m on m.ordre = d.ordre_acte
            where d.actif order by d.ordre_acte, d.ordre`,
        )
        return lirePropositions(await regles.proposer(texte, rows), rows)
      },
    },

    // /exercices: the short exercises given after two failures, from how she runs them.
    exercices: {
      async executer({ texte }) {
        const [defis, banque] = await Promise.all([
          pool.query<{ competence: string; titre: string }>(
            `select competence, titre from public.defis
              where actif order by ordre_acte, ordre`,
          ),
          pool.query<{ titre: string; consigne: string; competence: string }>(
            `select titre, consigne, competence from public.exercices where actif order by titre`,
          ),
        ])
        const parCompetence = new Map<string, string[]>()
        for (const d of defis.rows) {
          parCompetence.set(d.competence, [...(parCompetence.get(d.competence) ?? []), d.titre])
        }
        for (const e of banque.rows) {
          if (!parCompetence.has(e.competence)) parCompetence.set(e.competence, [])
        }
        const contexte: ContexteExercices = {
          competences: [...parCompetence].map(([competence, titres]) => ({
            competence,
            defis: titres,
          })),
          exercices: banque.rows,
        }
        return lireExercices(await exercices.proposer(texte, contexte), contexte)
      },
    },
  }
}
