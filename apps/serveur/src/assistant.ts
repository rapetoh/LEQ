// The operations of Rebecca's assistant (admin), one per page where she can dictate instead of
// typing. Each reads the bank it needs, asks the model for drafts, and checks them against the
// contract; none writes. The route is POST /admin-api/assistant/:operation (http.ts).
import { BrouillonDefiSchema, MOTS_BEQUILLES_V1 } from '@leq/domaine'
import type pg from 'pg'
import {
  aujourdhui,
  consignesAnnonce,
  consignesAtelier,
  consignesRecompense,
  lireAnnonce,
  lireAtelier,
  lireRecompense,
  RedacteurCommunauteOpenAI,
  SCHEMA_ANNONCE,
  SCHEMA_ATELIER,
  SCHEMA_RECOMPENSE,
  type AtelierConnu,
  type RecompenseConnue,
} from './communaute/dicter.js'
import {
  lireBrouillon,
  RedacteurDefiOpenAI,
  RelecteurJeuOpenAI,
  relireBrouillon,
  type ContexteDefi,
} from './defis/dicter.js'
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
import { operationScene, RedacteurSceneOpenAI, RelecteurSceneOpenAI } from './ville/creer.js'
import {
  operationActivite,
  operationEcoute,
  operationLieu,
  operationPersonnage,
  RedacteurFicheOpenAI,
} from './ville/fiches.js'
import { synthetiser } from './ville/voix.js'
import type { ConfigElevenLabs } from './elevenlabs/voix.js'

export function creerOperationsAssistant(
  pool: pg.Pool,
  openai: ConfigOpenAI,
  /** The voices she hears when she picks one for a character (ADR-014). */
  elevenlabs: ConfigElevenLabs | null = null,
): Record<string, OperationAssistant> {
  const regles = new ProposeurOpenAI(openai)
  const exercices = new ProposeurExercicesOpenAI(openai)
  const grille = creerProposeurGrille(pool, new RedacteurOpenAI(openai))
  const defi = new RedacteurDefiOpenAI(openai)
  const relecteur = new RelecteurJeuOpenAI(openai)
  const communaute = new RedacteurCommunauteOpenAI(openai)
  // The form she is correcting, when she dictates a change to it rather than a new one.
  const brouillonDe = (parametres: Record<string, unknown>) =>
    typeof parametres.brouillon === 'object' && parametres.brouillon !== null
      ? parametres.brouillon
      : null
  const fiche = new RedacteurFicheOpenAI(openai)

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

    // /defis: one challenge or game, from how she describes it; `parametres.brouillon` is the
    // draft she is completing by answering its questions.
    defi: {
      async executer({ texte, parametres }) {
        const contexte = await contexteDefi(pool)
        const lu = BrouillonDefiSchema.safeParse(parametres.brouillon)
        const brouillon = lu.success ? lu.data : null
        const redige = lireBrouillon(await defi.rediger({ texte, brouillon }, contexte), contexte)
        return relireBrouillon(redige, relecteur)
      },
    },

    // /annonces: one announcement, from what she wants to say; the workshops to come are given
    // so that a date or a place comes from them, never from the model.
    annonce: {
      async executer({ texte, parametres }) {
        const { rows } = await pool.query<AtelierConnu>(
          `select titre, date_debut, lieu, en_ligne, places from public.ateliers
            where publie and date_debut > now() order by date_debut limit 12`,
        )
        const ateliers = rows.map((r) => ({
          ...r,
          date_debut: new Date(r.date_debut).toISOString(),
        }))
        const brut = await communaute.rediger(
          consignesAnnonce(ateliers, brouillonDe(parametres)),
          texte,
          'annonce',
          SCHEMA_ANNONCE,
        )
        return { brouillon: lireAnnonce(brut) }
      },
    },

    // /ateliers: one workshop's sheet, from how she describes it.
    atelier: {
      async executer({ texte, parametres }) {
        const brut = await communaute.rediger(
          consignesAtelier(aujourdhui(new Date()), brouillonDe(parametres)),
          texte,
          'atelier',
          SCHEMA_ATELIER,
        )
        return { brouillon: lireAtelier(brut) }
      },
    },

    // /recompenses: one reward of the shop, from how she describes it. The shop as it stands is
    // given so that a new reward is not a copy of one already there.
    recompense: {
      async executer({ texte, parametres }) {
        const { rows } = await pool.query<RecompenseConnue>(
          `select titre, type, cout_points from public.recompenses where actif order by ordre`,
        )
        const brut = await communaute.rediger(
          consignesRecompense(rows, brouillonDe(parametres)),
          texte,
          'recompense',
          SCHEMA_RECOMPENSE,
        )
        return { brouillon: lireRecompense(brut) }
      },
    },

    // /ville/creer: one scene of La Ville, from how she describes it; `parametres.brouillon` is
    // the draft she is correcting, `parametres.activite` the activity she chose.
    scene: operationScene(pool, new RedacteurSceneOpenAI(openai), new RelecteurSceneOpenAI(openai)),

    // /ville/lieux and /ville/personnages: what she wants changed in one place or one character,
    // `parametres.lieu` or `parametres.personnage` being the record as the dialog holds it.
    lieu: operationLieu(pool, fiche),
    personnage: operationPersonnage(fiche),
    // /ville/jeux: a game of the city, new from how she describes it or changed by her words;
    // `parametres.activite` is the game as the dialog holds it, absent for a new one.
    activite: operationActivite(pool, fiche),
    // A character's voice, heard in the dialog before she picks it.
    ecoute: operationEcoute((voix, texte) =>
      synthetiser({ openai, elevenlabs }, voix, texte, undefined, {}, true),
    ),
  }
}

/** The acts with their défis, the compétences, and the settings a draft takes as defaults. */
async function contexteDefi(pool: pg.Pool): Promise<ContexteDefi> {
  const [actes, defis, exercices, reglages] = await Promise.all([
    pool.query<{ ordre: number; titre: string; sous_titre: string | null }>(
      `select ordre, titre, sous_titre from public.modeles_actes order by ordre`,
    ),
    pool.query<{ ordre_acte: number; titre: string; format: string; competence: string }>(
      `select ordre_acte, titre, format, competence from public.defis
        where actif order by ordre_acte, ordre`,
    ),
    pool.query<{ competence: string }>(`select distinct competence from public.exercices`),
    pool.query<{ cle: string; valeur: unknown }>(
      `select cle, valeur from public.configuration
        where cle in ('points_par_defi', 'seuil_reussite_defaut', 'mots_bequilles')`,
    ),
  ])
  const reglage = (cle: string) => reglages.rows.find((r) => r.cle === cle)?.valeur
  const nombre = (cle: string, defaut: number) => {
    const v = reglage(cle)
    return typeof v === 'number' ? v : defaut
  }
  const bequilles = reglage('mots_bequilles')
  return {
    actes: actes.rows.map((a, i) => ({
      ordre: a.ordre,
      numero: i + 1,
      titre: a.titre,
      sous_titre: a.sous_titre,
      defis: defis.rows
        .filter((d) => d.ordre_acte === a.ordre)
        .map((d) => ({ titre: d.titre, format: d.format })),
    })),
    competences: [
      ...new Set([
        ...defis.rows.map((d) => d.competence),
        ...exercices.rows.map((e) => e.competence),
      ]),
    ].sort((a, b) => a.localeCompare(b, 'fr')),
    points_par_defi: nombre('points_par_defi', 25),
    seuil_reussite_defaut: nombre('seuil_reussite_defaut', 18),
    mots_bequilles: Array.isArray(bequilles)
      ? bequilles.filter((m): m is string => typeof m === 'string')
      : [...MOTS_BEQUILLES_V1],
  }
}
