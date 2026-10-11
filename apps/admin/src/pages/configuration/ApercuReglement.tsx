import { fr } from '../../fr'
import styles from './ApercuReglement.module.css'

const t = fr.configuration.apercuReglement

/**
 * The contest rules as people will meet them in the app: the week's card with a prize and its
 * « Règlement » link, then the screen that link opens, with her text word for word and the
 * sentence Apple asks for. It follows what she types, before anything is saved.
 */
export function ApercuReglement({ texte }: { texte: string }) {
  const propre = texte.trim()
  return (
    <section className={styles.apercu} aria-label={t.titre}>
      <div className={styles.entete}>
        <p className={styles.titre}>{t.titre}</p>
        <p className={styles.note}>{propre === '' ? t.vide : t.note}</p>
      </div>
      <div className={styles.ecrans}>
        <figure className={styles.cadre}>
          <figcaption className={styles.legende}>{t.carte}</figcaption>
          <div className={styles.telephone}>
            <div className={styles.carteSemaine}>
              <p className={styles.etiquette}>{t.sujetSemaine}</p>
              <p className={styles.sujet}>{t.exempleSujet}</p>
              {propre !== '' ? (
                <div className={styles.prix}>
                  <span className={styles.pilule}>{t.aGagner(t.exemplePrix)}</span>
                  <span className={styles.lien}>{t.reglement}</span>
                </div>
              ) : null}
            </div>
          </div>
        </figure>
        <figure className={styles.cadre}>
          <figcaption className={styles.legende}>{t.ecran}</figcaption>
          <div className={`${styles.telephone} ${styles.clair}`}>
            <p className={styles.ecranTitre}>{t.reglementTitre}</p>
            <p className={styles.texte}>{propre}</p>
            <p className={styles.apple}>{t.apple}</p>
            <span className={styles.retour}>{t.retour}</span>
          </div>
        </figure>
      </div>
    </section>
  )
}
