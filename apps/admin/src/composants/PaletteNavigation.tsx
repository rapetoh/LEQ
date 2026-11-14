import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { fr } from '../fr'
import { chercherPages } from '../navigation'
import { useDrapeauxMenu } from '../services/drapeaux'
import { Icone } from './Icone'
import styles from './PaletteNavigation.module.css'

/**
 * Go to any page by typing a few letters of its name: ⌘K (Ctrl K elsewhere), or the search
 * button. Arrows move, Enter opens, Escape closes. With twenty pages, it is faster than the menu.
 */
export function PaletteNavigation({ onFermer }: { onFermer: () => void }) {
  const naviguer = useNavigate()
  const idListe = useId()
  const [terme, setTerme] = useState('')
  const [index, setIndex] = useState(0)
  const champ = useRef<HTMLInputElement>(null)
  const drapeaux = useDrapeauxMenu()
  const pages = chercherPages(terme, drapeaux)
  const choisie = pages[Math.min(index, pages.length - 1)]

  // Mounted at each opening, so it starts empty without resetting anything.
  useEffect(() => {
    champ.current?.focus()
    const debordement = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = debordement
    }
  }, [])

  const aller = (vers: string) => {
    onFermer()
    void naviguer(vers)
  }

  return (
    <div className={styles.fond} onMouseDown={onFermer}>
      <div
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label={fr.navigation.rechercher}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={styles.recherche}>
          <Icone nom="chercher" taille={18} />
          <input
            ref={champ}
            className={styles.champ}
            placeholder={fr.navigation.rechercherPlaceholder}
            aria-label={fr.navigation.rechercher}
            role="combobox"
            aria-expanded="true"
            aria-controls={idListe}
            aria-activedescendant={choisie ? `${idListe}-${choisie.vers}` : undefined}
            value={terme}
            onChange={(e) => {
              setTerme(e.target.value)
              setIndex(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onFermer()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setIndex((i) => Math.min(i + 1, pages.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setIndex((i) => Math.max(i - 1, 0))
              } else if (e.key === 'Enter' && choisie) aller(choisie.vers)
            }}
          />
          <kbd className={styles.touche}>Esc</kbd>
        </div>
        {pages.length === 0 ? (
          <p className={styles.vide}>{fr.navigation.aucunePage}</p>
        ) : (
          <ul id={idListe} role="listbox" className={styles.liste}>
            {pages.map((page, i) => (
              <li
                key={page.vers}
                id={`${idListe}-${page.vers}`}
                role="option"
                aria-selected={page === choisie}
                className={`${styles.option} ${page === choisie ? styles.optionChoisie : ''}`}
                onMouseEnter={() => setIndex(i)}
                onClick={() => aller(page.vers)}
              >
                <span className={styles.optionIcone}>
                  <Icone nom={page.icone} taille={17} />
                </span>
                <span className={styles.optionNom}>{page.libelle}</span>
                {page.groupe ? <span className={styles.optionGroupe}>{page.groupe}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
