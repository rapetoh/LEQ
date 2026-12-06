import { BUCKET_MEDIAS, cheminMedia, urlMedia, verifierMedia } from '@leq/domaine'
import { useId, useRef, useState } from 'react'

import { fr } from '../fr'
import { supabase } from '../services/supabase'

/**
 * The picture on a workshop, an announcement or a reward. Drag one in or pick one; it is
 * uploaded at once and the field holds the path, never a full URL, so the project can move
 * hosts without rewriting a single row.
 *
 * An invitation with no image reads as a system message, which is the whole reason this exists.
 */
export function ChampImage({
  usage,
  valeur,
  onChange,
  libelle,
  aide,
}: {
  usage: 'ateliers' | 'annonces' | 'recompenses'
  valeur: string | null
  onChange: (chemin: string | null) => void
  libelle: string
  aide?: string
}) {
  const id = useId()
  const entree = useRef<HTMLInputElement | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [survol, setSurvol] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const url = urlMedia(import.meta.env.VITE_SUPABASE_URL ?? '', valeur)

  /**
   * Removes an image nothing points at any more. Best effort on purpose: an image that stays is
   * a file to clean up later, while a row left pointing at a deleted object is a broken card in
   * the application.
   */
  const supprimerFichier = async (chemin: string | null) => {
    if (!chemin) return
    const { error } = await supabase.storage.from(BUCKET_MEDIAS).remove([chemin])
    if (error) console.warn('media: suppression impossible', error.message)
  }

  const televerser = async (fichier: File) => {
    setErreur(null)
    const refus = verifierMedia(fichier)
    if (refus) {
      setErreur(refus === 'type' ? fr.media.refusType : fr.media.refusTaille)
      return
    }
    setEnvoi(true)
    try {
      // A fresh name every time, so the upload never overwrites and never has to ask for the
      // right to: Storage refuses an upsert under a policy that only grants insert, which is
      // exactly what an image picker needs and all it needs.
      const chemin = cheminMedia(usage, crypto.randomUUID(), fichier.type)
      const { error } = await supabase.storage
        .from(BUCKET_MEDIAS)
        .upload(chemin, fichier, { contentType: fichier.type })
      if (error) throw new Error(error.message)
      const remplace = valeur
      onChange(chemin)
      // The one it replaces is nobody's now.
      await supprimerFichier(remplace)
    } catch (cause) {
      // The storage error is for the console; Rebecca reads that the image did not go.
      console.error(fr.media.erreur, cause)
      setErreur(fr.media.erreur)
    } finally {
      setEnvoi(false)
      if (entree.current) entree.current.value = ''
    }
  }

  return (
    <div className="media">
      <label className="etiquette" htmlFor={id}>
        {libelle}
      </label>

      {url ? (
        <div className="media-apercu">
          <img src={url} alt="" />
        </div>
      ) : (
        <div
          className="media-zone"
          data-survol={survol ? 'true' : undefined}
          onDragOver={(e) => {
            e.preventDefault()
            setSurvol(true)
          }}
          onDragLeave={() => setSurvol(false)}
          onDrop={(e) => {
            e.preventDefault()
            setSurvol(false)
            const fichier = e.dataTransfer.files[0]
            if (fichier) void televerser(fichier)
          }}
        >
          <input
            id={id}
            ref={entree}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={envoi}
            onChange={(e) => {
              const fichier = e.target.files?.[0]
              if (fichier) void televerser(fichier)
            }}
          />
          <span aria-hidden="true" style={{ fontSize: 22 }}>
            ⊕
          </span>
          <p>{envoi ? fr.media.envoi : fr.media.deposer}</p>
          <p className="media-aide">{fr.media.formats}</p>
        </div>
      )}

      {url ? (
        <div className="media-actions">
          <button
            type="button"
            className="bouton bouton-secondaire bouton-petit"
            disabled={envoi}
            onClick={() => entree.current?.click()}
          >
            {fr.media.remplacer}
          </button>
          <button
            type="button"
            className="bouton bouton-discret bouton-petit"
            disabled={envoi}
            onClick={() => {
              const retire = valeur
              onChange(null)
              void supprimerFichier(retire)
            }}
          >
            {fr.media.retirer}
          </button>
          <input
            ref={entree}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            hidden
            onChange={(e) => {
              const fichier = e.target.files?.[0]
              if (fichier) void televerser(fichier)
            }}
          />
        </div>
      ) : null}

      {aide && !erreur ? <p className="media-aide">{aide}</p> : null}
      {erreur ? <p className="erreur-champ">{erreur}</p> : null}
    </div>
  )
}
