import { BUCKET_AVATARS } from '@leq/domaine'

/**
 * The public address of a picture in the `avatars` bucket, which is public by itself: no session,
 * no signature. Null without a path or without the project's address, so the letter shows.
 */
export function urlAvatar(chemin: string | null): string | null {
  const base = import.meta.env.VITE_SUPABASE_URL
  if (!chemin || !base) return null
  return `${base}/storage/v1/object/public/${BUCKET_AVATARS}/${chemin}`
}
