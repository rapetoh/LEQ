import { useQuery } from '@tanstack/react-query'

import { fr } from '../../fr'
import { chargerSujets, cleRequeteSujets } from '../../services/arene'
import styles from './ApercuReglement.module.css'
import { semaineEnCours } from './semaineEnCours'

const t = fr.configuration.apercuReglement

/**
 * The contest rules as people will meet them in the app, drawn from what is really there: the
 * card of the week running now, with its prize badge only if that week has a prize and the rules
 * are written, then the screen the « Règlement » link opens, with her text word for word and the
 * sentence Apple asks for. Nothing in it is invented: a preview with a made-up prize next to her
 * real text read as if the prize came from this box (Roch, 2026-10-11).
 */
export function ApercuReglement({ texte }: { texte: string }) {
  const sujets = useQuery({ queryKey: cleRequeteSujets, queryFn: chargerSujets })
  const semaine = semaineEnCours(sujets.data ?? [])
  const propre = texte.trim()
  const prix = semaine?.prix && propre !== '' ? semaine.prix : null

  const note =
    propre === ''
      ? t.vide
      : !semaine
        ? sujets.isPending
          ? null
          : t.sansSemaine
        : !semaine.prix
          ? t.sansPrix
          : null

  return (
    <section className={styles.apercu} aria-label={t.titre}>
      <div className={styles.entete}>
        <p className={styles.titre}>{t.titre}</p>
        {note ? <p className={styles.note}>{note}</p> : null}
      </div>
      <div className={styles.ecrans}>
        {semaine ? (
          <figure className={styles.cadre}>
            <figcaption className={styles.legende}>{t.carte}</figcaption>
            <div className={styles.telephone}>
              <div className={styles.carteSemaine}>
                <p className={styles.etiquette}>{t.sujetSemaine}</p>
                <p className={styles.sujet}>{semaine.texte}</p>
                {prix ? (
                  <div className={styles.prix}>
                    <span className={styles.pilule}>{t.aGagner(prix)}</span>
                    <span className={styles.lien}>{t.reglement}</span>
                  </div>
                ) : null}
              </div>
            </div>
          </figure>
        ) : null}
        {propre !== '' ? (
          <figure className={styles.cadre}>
            <figcaption className={styles.legende}>{t.ecran}</figcaption>
            <div className={`${styles.telephone} ${styles.clair}`}>
              <p className={styles.ecranTitre}>{t.reglementTitre}</p>
              <p className={styles.texte}>{propre}</p>
              <p className={styles.apple}>{t.apple}</p>
              <span className={styles.retour}>{t.retour}</span>
            </div>
          </figure>
        ) : null}
      </div>
    </section>
  )
}
