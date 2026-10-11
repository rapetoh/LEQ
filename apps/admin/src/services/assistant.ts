import type { z } from 'zod'
import { supabase } from './supabase'

// Rebecca's assistant: her voice or her text goes to the server, a draft comes back for her to
// correct. Nothing is written by the call; each page saves what she keeps.

const SERVEUR = (import.meta.env.VITE_SERVEUR_URL ?? '').replace(/\/$/, '')

export type EntreeAssistant = {
  audio: Blob | null
  texte: string
  /** What the operation needs besides her words (the draft being completed, for instance). */
  parametres?: Record<string, unknown>
}

/**
 * One call to POST /admin-api/assistant/:operation. The answer can take a minute and arrives as
 * a stream of spaces then one JSON document; `ok: false` inside it is a failure like any other.
 */
export async function demanderAssistant<S extends z.ZodType>(
  operation: string,
  entree: EntreeAssistant,
  schema: S,
): Promise<z.output<S>> {
  const { data } = await supabase.auth.getSession()
  const jeton = data.session?.access_token
  if (!jeton) throw new Error('Session expirée.')
  const corps = new FormData()
  if (entree.audio) corps.append('audio', entree.audio, 'dictee')
  if (entree.texte.trim() !== '') corps.append('texte', entree.texte.trim())
  if (entree.parametres) corps.append('parametres', JSON.stringify(entree.parametres))
  const reponse = await fetch(`${SERVEUR}/admin-api/assistant/${operation}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${jeton}` },
    body: corps,
  })
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
  const lu = JSON.parse(await reponse.text()) as { ok?: boolean; erreur?: string }
  if (lu.ok === false) throw new Error(lu.erreur ?? 'echec')
  return schema.parse(lu)
}
