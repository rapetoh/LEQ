import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useSession } from './auth/sessionContext'
import { Icone } from './composants/Icone'
import { PaletteNavigation } from './composants/PaletteNavigation'
import { fr } from './fr'
import styles from './Layout.module.css'
import { groupesVisibles, pageDe } from './navigation'
import { useDrapeauxMenu } from './services/drapeaux'

const CLE_REPLIE = 'leq.admin.menuReplie'
const n = fr.navigation

/** Folded or not, as she left it; on a first visit, folded when the screen is narrow. */
function lireReplie(): boolean {
  try {
    const lu = localStorage.getItem(CLE_REPLIE)
    if (lu === 'oui' || lu === 'non') return lu === 'oui'
  } catch {
    // A browser that refuses storage still folds; it only forgets.
  }
  return typeof window !== 'undefined' && window.innerWidth < 1240
}

/** Under 900 px the menu is a drawer, always unfolded when open. */
function useEtroit(): boolean {
  const requete = '(max-width: 900px)'
  const [etroit, setEtroit] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(requete).matches,
  )
  useEffect(() => {
    const media = window.matchMedia(requete)
    const suivre = () => setEtroit(media.matches)
    media.addEventListener('change', suivre)
    return () => media.removeEventListener('change', suivre)
  }, [])
  return etroit
}

/**
 * The shell of the space: a floating menu that folds to its icons, the pages grouped by what
 * Rebecca does on them, a quick way to any page (⌘K), and the page itself. On a narrow screen the
 * menu becomes a drawer behind a button, so the page keeps the whole width.
 */
export function Layout() {
  const { session, deconnecter } = useSession()
  const email = session?.user.email ?? ''
  const { pathname } = useLocation()
  const drapeaux = useDrapeauxMenu()
  const page = pageDe(pathname, drapeaux)
  const [replie, setReplie] = useState(lireReplie)
  const etroit = useEtroit()
  const plie = replie && !etroit
  const [tiroir, setTiroir] = useState(false)
  const [palette, setPalette] = useState(false)
  const navigation = useRef<HTMLElement>(null)

  // The page in front of her stays in sight in the menu: on a laptop the last six pages sat under
  // its fold, the current one included, with nothing saying they were there (2026-12-15).
  useEffect(() => {
    const menu = navigation.current
    const lien = menu?.querySelector('[aria-current="page"]')
    if (!menu || !lien) return
    // The menu alone scrolls: scrollIntoView would also move the page, or the closed drawer.
    const cadre = menu.getBoundingClientRect()
    const place = lien.getBoundingClientRect()
    if (place.bottom > cadre.bottom) menu.scrollTop += place.bottom - cadre.bottom + 64
    else if (place.top < cadre.top) menu.scrollTop -= cadre.top - place.top + 8
  }, [pathname])

  const basculer = () =>
    setReplie((r) => {
      try {
        localStorage.setItem(CLE_REPLIE, r ? 'non' : 'oui')
      } catch {
        // See lireReplie.
      }
      return !r
    })

  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((o) => !o)
      } else if (e.key === 'Escape') setTiroir(false)
    }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [])

  return (
    <div className={styles.coquille} data-replie={plie ? 'oui' : undefined}>
      <aside
        className={styles.barre}
        data-tiroir={tiroir ? 'ouvert' : undefined}
        aria-label={n.libelle}
      >
        <div className={styles.barreInterieur}>
          <div className={styles.marque}>
            <img
              className={styles.sigle}
              src={`${import.meta.env.BASE_URL}marque/sigle-blanc.png`}
              alt={fr.app.nom}
              width={72}
              height={32}
            />
            <img
              className={styles.icone}
              src={`${import.meta.env.BASE_URL}marque/icone.png`}
              alt={fr.app.nom}
              width={36}
              height={36}
            />
            <button
              type="button"
              className={`${styles.outil} ${styles.basculer}`}
              onClick={basculer}
              aria-label={replie ? n.deplier : n.replier}
              title={replie ? n.deplier : n.replier}
              aria-expanded={!replie}
            >
              <Icone nom="panneau" taille={18} />
            </button>
            <button
              type="button"
              className={`${styles.outil} ${styles.fermerTiroir}`}
              onClick={() => setTiroir(false)}
              aria-label={n.fermerMenu}
            >
              <Icone nom="fermer" taille={18} />
            </button>
          </div>

          <nav ref={navigation} aria-label={n.libelle} className={styles.navigation}>
            {groupesVisibles(drapeaux).map((groupe) => (
              <div key={groupe.cle} className={styles.groupe}>
                {groupe.libelle ? <p className={styles.groupeTitre}>{groupe.libelle}</p> : null}
                {groupe.pages.map((lien) => (
                  <NavLink
                    key={lien.vers}
                    to={lien.vers}
                    end={lien.fin ?? false}
                    title={plie ? lien.libelle : undefined}
                    // A page opened from the drawer closes it.
                    onClick={() => setTiroir(false)}
                    className={({ isActive }) =>
                      `${styles.lien} ${isActive ? styles.lienActif : ''}`
                    }
                  >
                    <span className={styles.lienIcone}>
                      <Icone nom={lien.icone} />
                    </span>
                    <span className={styles.lienTexte}>{lien.libelle}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className={styles.compte}>
            <span className={styles.avatar} aria-hidden="true">
              {(email.charAt(0) || 'R').toUpperCase()}
            </span>
            <div className={styles.compteTextes}>
              <span className={styles.compteTitre}>{n.compte}</span>
              <span className={styles.email}>{email}</span>
            </div>
            <button
              type="button"
              className={styles.outil}
              onClick={() => void deconnecter()}
              aria-label={n.seDeconnecter}
              title={n.seDeconnecter}
            >
              <Icone nom="sortie" taille={18} />
            </button>
          </div>
        </div>
      </aside>

      {tiroir ? <div className={styles.voile} onClick={() => setTiroir(false)} /> : null}

      <div className={styles.principal}>
        <header className={styles.haut}>
          <div className={styles.hautInterieur}>
            <button
              type="button"
              className={`${styles.outilClair} ${styles.ouvrirTiroir}`}
              onClick={() => setTiroir(true)}
              aria-label={n.ouvrirMenu}
            >
              <Icone nom="menu" taille={20} />
            </button>
            {/* The path, for a page inside a group: on the home, it would only repeat the title. */}
            <p className={styles.fil}>
              {page?.groupe ? (
                <>
                  <span className={styles.filGroupe}>{page.groupe}</span>
                  <span className={styles.filPage}>{page.libelle}</span>
                </>
              ) : null}
            </p>
            <button type="button" className={styles.recherche} onClick={() => setPalette(true)}>
              <Icone nom="chercher" taille={16} />
              <span className={styles.rechercheTexte}>{n.rechercher}</span>
              <kbd className={styles.touche}>{n.raccourci}</kbd>
            </button>
          </div>
        </header>
        <main className={styles.contenu}>
          <Outlet />
        </main>
      </div>

      {palette ? <PaletteNavigation onFermer={() => setPalette(false)} /> : null}
    </div>
  )
}
