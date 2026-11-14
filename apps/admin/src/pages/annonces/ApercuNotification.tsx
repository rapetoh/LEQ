import { fr } from '../../fr'
import styles from './Annonces.module.css'

/**
 * What the announcement will look like where it lands: a notification on a locked phone.
 *
 * An announcement is the one thing in this space that leaves the building and cannot be taken
 * back. Composing it blind, in a stack of fields, is how a title gets written that is beautiful
 * in a text area and truncated on a lock screen.
 *
 * The push carries the title and the message, nothing else: the image goes with the
 * announcement inside the app, so it is not drawn here. Before anything is typed, the lines
 * the text will take are drawn empty rather than filled with words about themselves.
 */
export function ApercuNotification({ titre, corps }: { titre: string; corps: string }) {
  return (
    <aside aria-label={fr.annonces.apercu}>
      <p className="etiquette">{fr.annonces.apercu}</p>
      <div className="apercu-telephone">
        <div className="apercu-ecran">
          <div className="apercu-notification">
            <p className="apercu-entete">
              <img src={`${import.meta.env.BASE_URL}marque/icone.png`} alt="" />
              {fr.app.nom}
            </p>
            {titre.trim() === '' ? (
              <span className={styles.vide} style={{ width: '62%' }} aria-hidden="true" />
            ) : (
              <p className="apercu-titre">{titre}</p>
            )}
            {corps.trim() === '' ? (
              <>
                <span className={`${styles.vide} ${styles.videFin}`} aria-hidden="true" />
                <span
                  className={`${styles.vide} ${styles.videFin}`}
                  style={{ width: '78%' }}
                  aria-hidden="true"
                />
              </>
            ) : (
              <p className="apercu-corps">{corps}</p>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}
