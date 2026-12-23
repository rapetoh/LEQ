// A person's store subscription, written where the rest of the product reads it: the
// `revenuecat` row of `abonnements`, next to any offer from Rebecca (`manuel`), which it never
// touches. `formule_de()` then picks the higher of the two.
import { z } from 'zod'
import type { Executeur } from '../db.js'
import type { LecteurDroits } from './revenuecat.js'

export interface EtatAbonnement {
  /** The formule the store grants today, or null when nothing is active. */
  formule: string | null
  /** When it ends without a renewal; null with a formule means no end. */
  jusqua: Date | null
}

const Uuid = z.uuid()

/** Only a signed-up person can hold a store subscription: their Supabase uid is the RevenueCat id. */
export async function estUnePersonne(ex: Executeur, uid: string): Promise<boolean> {
  if (!Uuid.safeParse(uid).success) return false
  const { rows } = await ex.query('select 1 from public.profils where id = $1', [uid])
  return rows.length > 0
}

export async function synchroniserAbonne(
  ex: Executeur,
  lecteur: LecteurDroits,
  uid: string,
): Promise<EtatAbonnement> {
  const droits = await lecteur.droitsDe(uid)
  // `produit_store` holds the lookup key of the entitlement that grants the formule.
  const { rows } = await ex.query<{ cle: string; produit_store: string }>(
    `select cle, produit_store from public.formules
      where produit_store is not null and actif
      order by ordre desc`,
  )
  for (const formule of rows) {
    const siens = droits.filter((d) => d.cle === formule.produit_store)
    if (siens.length === 0) continue
    const jusqua = siens.some((d) => d.expire === null)
      ? null
      : new Date(Math.max(...siens.map((d) => d.expire?.getTime() ?? 0)))
    await ex.query(
      `insert into public.abonnements (utilisateur_id, formule, source, actif_jusqu_a)
       values ($1, $2, 'revenuecat', $3)
       on conflict (utilisateur_id, source)
       do update set formule = excluded.formule, actif_jusqu_a = excluded.actif_jusqu_a`,
      [uid, formule.cle, jusqua],
    )
    return { formule: formule.cle, jusqua }
  }
  // Nothing active: the row ends now, and stays as the record of what was.
  await ex.query(
    `update public.abonnements set actif_jusqu_a = now()
      where utilisateur_id = $1 and source = 'revenuecat'
        and (actif_jusqu_a is null or actif_jusqu_a > now())`,
    [uid],
  )
  return { formule: null, jusqua: null }
}
