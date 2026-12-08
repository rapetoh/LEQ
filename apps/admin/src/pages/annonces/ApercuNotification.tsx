import { useState } from 'react'
import { fr } from '../../fr'
import styles from './ApercuNotification.module.css'

const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

/**
 * What the announcement will look like where it lands: a notification on a locked iPhone, its
 * title on one line and its message cut after four, as the lock screen cuts them.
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
  const [maintenant] = useState(() => new Date())
  const date = jour.format(maintenant)
  return (
    <aside aria-label={fr.annonces.apercu} className={styles.apercu}>
      <p className="etiquette">{fr.annonces.apercu}</p>
      <div className={styles.telephone}>
        <div className={styles.ecran}>
          <span className={styles.ilot} aria-hidden="true" />
          <p className={styles.date}>{date.charAt(0).toLocaleUpperCase('fr-FR') + date.slice(1)}</p>
          <p className={styles.heure}>{heure.format(maintenant)}</p>
          <div className={styles.notification}>
            <img
              className={styles.icone}
              src={`${import.meta.env.BASE_URL}marque/icone.png`}
              alt=""
            />
            <div className={styles.texte}>
              <p className={styles.ligneTitre}>
                {titre.trim() === '' ? (
                  <span className={styles.vide} style={{ width: '62%' }} aria-hidden="true" />
                ) : (
                  <span className={styles.titre}>{titre}</span>
                )}
                <span className={styles.quand}>{fr.annonces.maintenant}</span>
              </p>
              {corps.trim() === '' ? (
                <>
                  <span className={`${styles.vide} ${styles.videCorps}`} aria-hidden="true" />
                  <span
                    className={`${styles.vide} ${styles.videCorps}`}
                    style={{ width: '78%' }}
                    aria-hidden="true"
                  />
                </>
              ) : (
                <p className={styles.corps}>{corps}</p>
              )}
            </div>
          </div>
          <span className={styles.barre} aria-hidden="true" />
        </div>
      </div>
    </aside>
  )
}
