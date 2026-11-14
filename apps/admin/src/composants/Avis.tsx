import { Link } from 'react-router'

import styles from './Avis.module.css'

/**
 * One line about the state of the product that changes how the page reads, above the page's own
 * content: the feature the page feeds is offline, nothing is published yet. With the way to act
 * on it when there is one.
 */
export function Avis({
  texte,
  lien,
}: {
  texte: string
  lien?: { vers: string; libelle: string } | undefined
}) {
  return (
    <div className={styles.avis} role="note">
      <p>{texte}</p>
      {lien ? (
        <Link to={lien.vers} className={styles.lien}>
          {lien.libelle}
        </Link>
      ) : null}
    </div>
  )
}
