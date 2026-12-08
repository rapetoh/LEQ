import { useEffect, type ReactNode } from 'react'

import { Icone, type NomIcone } from './Icone'

/**
 * What a page shows when it has nothing, when it is waiting, and when it failed. Written once:
 * a bare sentence floating in an empty page was the same admin tell as a form with no rhythm.
 */

export function Vide({
  icone = 'coche',
  titre,
  texte,
  action,
}: {
  /** The page's own icon, the magnifier for a search with no result, the tick for « all done ». */
  icone?: NomIcone
  titre: string
  texte?: string | undefined
  action?: ReactNode
}) {
  return (
    <div className="vide">
      <span className="vide-marque" aria-hidden="true">
        <Icone nom={icone} taille={20} />
      </span>
      <h2>{titre}</h2>
      {texte ? <p>{texte}</p> : null}
      {action}
    </div>
  )
}

/** Waiting looks like the rows that are coming, not like the word "chargement". */
export function Squelette({ lignes = 4 }: { lignes?: number }) {
  return (
    <div className="carte squelette-liste" role="status" aria-live="polite">
      {Array.from({ length: lignes }, (_, i) => (
        <div key={i} className="squelette squelette-ligne" />
      ))}
    </div>
  )
}

/**
 * A failure says what failed and, when the page passes one, offers the way out (« Réessayer »).
 * The technical cause (`detail`) goes to the console, never under the sentence Rebecca reads.
 */
export function Echec({
  titre,
  detail,
  action,
}: {
  titre: string
  detail?: string | undefined
  action?: ReactNode
}) {
  useEffect(() => {
    if (detail) console.error(titre, detail)
  }, [titre, detail])
  return (
    <div className="etat etat-erreur" role="alert">
      <p>{titre}</p>
      {action ? <div>{action}</div> : null}
    </div>
  )
}

/** Search plus filters plus the page's own action, in one row. */
export function BarreOutils({
  recherche,
  onRecherche,
  placeholder,
  compte,
  children,
}: {
  recherche?: string | undefined
  onRecherche?: ((valeur: string) => void) | undefined
  placeholder?: string | undefined
  compte?: string | undefined
  children?: ReactNode
}) {
  return (
    <div className="barre-outils">
      {onRecherche ? (
        <div className="recherche">
          <input
            type="search"
            className="champ"
            value={recherche ?? ''}
            placeholder={placeholder}
            aria-label={placeholder}
            onChange={(e) => onRecherche(e.target.value)}
          />
        </div>
      ) : null}
      {children}
      {/* The count closes the toolbar on the right, after the filters it counts. */}
      {compte ? <span className="compte pousse">{compte}</span> : null}
    </div>
  )
}

export function Filtres<T extends string>({
  valeur,
  options,
  onChange,
  libelle,
}: {
  valeur: T
  options: ReadonlyArray<{ cle: T; libelle: string }>
  onChange: (cle: T) => void
  libelle: string
}) {
  return (
    <div className="filtres" role="group" aria-label={libelle}>
      {options.map((option) => (
        <button
          key={option.cle}
          type="button"
          className="filtre"
          aria-pressed={valeur === option.cle}
          onClick={() => onChange(option.cle)}
        >
          {option.libelle}
        </button>
      ))}
    </div>
  )
}
