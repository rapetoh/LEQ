import { fr } from '../../fr'
import styles from './Ville.module.css'

/**
 * A text field of La Ville: its label, its error or its help, and how many characters it holds
 * against what the phone shows.
 */
export function ChampTexte({
  id,
  libelle,
  aide,
  valeur,
  max,
  lignes,
  erreur,
  onChange,
}: {
  id: string
  libelle: string
  aide?: string
  valeur: string
  /** The most characters the phone shows; the counter turns red past it. */
  max?: number
  /** A text area of that many lines; a one-line field without it. */
  lignes?: number
  erreur: string | null
  onChange: (valeur: string) => void
}) {
  const longueur = valeur.trim().length
  return (
    <div>
      <label htmlFor={id} className="etiquette">
        {libelle}
      </label>
      {lignes ? (
        <textarea
          id={id}
          className="champ"
          rows={lignes}
          value={valeur}
          aria-invalid={erreur ? 'true' : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          className="champ"
          value={valeur}
          aria-invalid={erreur ? 'true' : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {erreur ? (
        <p className="erreur-champ">{erreur}</p>
      ) : aide ? (
        <p className={styles.compteur}>{aide}</p>
      ) : null}
      {max !== undefined ? (
        <p className={`${styles.compteur} ${longueur > max ? styles.compteurDepasse : ''}`}>
          {fr.configuration.caracteres(longueur, max)}
        </p>
      ) : null}
    </div>
  )
}
