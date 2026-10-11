// What the grid draft is written from, read from the database at the moment Rebecca asks.
//
// The values real takes produce, the version she is correcting, the path and the filler list
// she edits. All of it is read as the server, with its own connection: the admin never sends it,
// so a draft is always written from the state of the app and not from a stale page.
import { MOTS_BEQUILLES_V1 } from '@leq/domaine'
import { lireListeMotsBequilles, type Executeur } from '../db.js'
import {
  CHEMINS_GRILLE,
  proposerGrille,
  type CritereExistant,
  type MesureGrille,
  type Redacteur,
  type RepereMesure,
} from './proposer.js'

/** Only recent takes: a grid is written for the people using the app now. */
const JOURS_REPERES = 180

/**
 * Where each measure lands across analysed takes: 10th percentile, median, 90th. One query per
 * measure keeps the SQL plain; there are fourteen and the table is small.
 */
export async function lireReperes(
  ex: Executeur,
): Promise<Partial<Record<MesureGrille, RepereMesure>>> {
  const reperes: Partial<Record<MesureGrille, RepereMesure>> = {}
  for (const chemin of CHEMINS_GRILLE) {
    const { rows } = await ex.query(
      `select count(v)::int as n,
              percentile_cont(0.1) within group (order by v) as p10,
              percentile_cont(0.5) within group (order by v) as p50,
              percentile_cont(0.9) within group (order by v) as p90
         from (select (mesures #>> $1::text[])::numeric as v
                 from public.analyses
                where cree_le > now() - make_interval(days => $2)) valeurs
        where v is not null`,
      [chemin.split('.'), JOURS_REPERES],
    )
    const ligne = rows[0]
    const n = Number(ligne?.['n'] ?? 0)
    if (n === 0) continue
    reperes[chemin] = {
      n,
      p10: Number(ligne?.['p10']),
      p50: Number(ligne?.['p50']),
      p90: Number(ligne?.['p90']),
    }
  }
  return reperes
}

/** The criteria of the version she is correcting, in her order. */
export async function lireCriteres(ex: Executeur, grilleId: string): Promise<CritereExistant[]> {
  const { rows } = await ex.query(
    `select cle, nom, definition, source, exemple_cinq, exemple_deux, regle
       from public.criteres_grille where grille_id = $1 order by ordre`,
    [grilleId],
  )
  return rows.map((r) => ({
    cle: String(r['cle']),
    nom: String(r['nom']),
    definition: String(r['definition']),
    source: r['source'] === 'jugement' ? 'jugement' : 'mesure',
    exemple_cinq: (r['exemple_cinq'] as string | null) ?? null,
    exemple_deux: (r['exemple_deux'] as string | null) ?? null,
    regle: r['regle'] as CritereExistant['regle'],
  }))
}

export async function lireDefisPourGrille(
  ex: Executeur,
): Promise<Array<{ acte: string; titre: string; competence: string }>> {
  const { rows } = await ex.query(
    `select m.titre as acte, d.titre, d.competence
       from public.defis d join public.modeles_actes m on m.ordre = d.ordre_acte
      where d.actif order by d.ordre_acte, d.ordre`,
  )
  return rows.map((r) => ({
    acte: String(r['acte']),
    titre: String(r['titre']),
    competence: String(r['competence']),
  }))
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The handler the admin's dictation route calls for the grid: what she said (possibly nothing),
 * and the version she is correcting when there is one (`parametres.grille_id`).
 */
export function creerProposeurGrille(ex: Executeur, redacteur: Redacteur) {
  return async (entree: { texte: string; parametres: Record<string, unknown> }) => {
    const grilleId = entree.parametres['grille_id']
    // One after the other: the executor may be a single connection, which takes one query at a
    // time.
    const reperes = await lireReperes(ex)
    const defis = await lireDefisPourGrille(ex)
    const motsBequilles = await lireListeMotsBequilles(ex, MOTS_BEQUILLES_V1)
    const actuelle =
      typeof grilleId === 'string' && UUID.test(grilleId) ? await lireCriteres(ex, grilleId) : null
    return proposerGrille(redacteur, {
      consignes: entree.texte,
      actuelle,
      defis,
      motsBequilles,
      reperes,
    })
  }
}
