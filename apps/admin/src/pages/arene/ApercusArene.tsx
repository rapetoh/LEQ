import type { ReactNode } from 'react'

import { fr } from '../../fr'
import styles from './ApercusArene.module.css'

const t = fr.sujets.semainesAPrix.apercu

// The three places of the app where a prize or the rules reach people, drawn with the app's
// sizes and colours: the week's card on the Arena tab, the top of the podium a closed week opens
// on, and the screen the « Règlement » link opens. Each preview of the admin is made of these, so
// the card Rebecca sees next to the prize field and the one next to the rules are the same card.

/** A phone, drawn the size of a phone: what fits here fits there. */
export function Telephone({
  legende,
  sombre = false,
  children,
}: {
  legende: string
  sombre?: boolean
  children: ReactNode
}) {
  return (
    <figure className={styles.cadre}>
      <figcaption className={styles.legende}>{legende}</figcaption>
      <div className={`${styles.telephone} ${sombre ? styles.sombre : ''}`}>{children}</div>
    </figure>
  )
}

/** The Arena tab during the week, for a person who has not spoken yet. */
export function CarteSemaine({
  texte,
  consigne,
  prix,
  dureeS,
  jour,
  jours,
}: {
  texte: string
  consigne: string
  prix: string | null
  dureeS: number
  jour: number
  jours: number
}) {
  return (
    <>
      <p className={styles.onglet}>{t.onglet}</p>
      <div className={styles.segments} aria-hidden="true">
        {t.segments.map((segment, index) => (
          <span key={segment} className={index === 0 ? styles.segmentActif : styles.segment}>
            {segment}
          </span>
        ))}
      </div>
      <div className={styles.carteSemaine}>
        <div className={styles.rangee}>
          <span className={styles.etiquette}>{t.sujetSemaine}</span>
          <span className={styles.etiquette}>{t.jour(jour, jours)}</span>
        </div>
        <p className={styles.sujet}>{texte}</p>
        {prix ? (
          <div className={styles.prix}>
            <span className={styles.prixIcone}>
              <Trophee />
            </span>
            <span className={styles.prixTextes}>
              <span className={styles.etiquette}>{t.aGagner}</span>
              <span className={styles.prixTexte}>{prix}</span>
              <span className={styles.lien}>{t.reglement}</span>
            </span>
          </div>
        ) : null}
        {consigne ? <p className={styles.consigne}>{consigne}</p> : null}
        <span className={styles.boutonOr}>
          {t.enregistrer(Math.max(1, Math.ceil(dureeS / 60)))}
        </span>
      </div>
    </>
  )
}

/**
 * The top of the podium of a closed week. The first place is unknown until the votes close, so
 * its name is a marked slot unless a real winner is passed.
 */
export function TetePodium({
  texte,
  prix,
  gagnant,
}: {
  texte: string
  prix: string
  gagnant: string | null
}) {
  return (
    <div className={styles.podium}>
      <p className={styles.podiumSurtitre}>{t.podium}</p>
      <p className={styles.podiumTitre}>
        {gagnant ?? <span className={styles.emplacement}>{t.prenom}</span>} {t.gagneLaSemaine}
      </p>
      {texte ? <p className={styles.podiumSujet}>{t.sujetCite(texte)}</p> : null}
      <p className={styles.podiumPrix}>{t.prixSemaine(prix)}</p>
      <div className={styles.marches} aria-hidden="true">
        <span className={`${styles.marche} ${styles.marche2}`}>2</span>
        <span className={`${styles.marche} ${styles.marche1}`}>1</span>
        <span className={`${styles.marche} ${styles.marche3}`}>3</span>
      </div>
    </div>
  )
}

/** The screen « Règlement » opens: her text word for word, then the sentence Apple asks for. */
export function EcranReglement({ texte }: { texte: string }) {
  return (
    <>
      <p className={styles.ecranTitre}>{t.reglementTitre}</p>
      <p className={styles.texte}>{texte}</p>
      <p className={styles.apple}>{t.apple}</p>
      <span className={styles.retour}>{t.retour}</span>
    </>
  )
}

function Trophee() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className={styles.trophee}>
      <path
        fill="currentColor"
        d="M7 2h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h4v4H7v-4h4v-2.1A5 5 0 0 1 7.6 12 5 5 0 0 1 3 7V4h4V2Zm0 4H5v1a3 3 0 0 0 2 2.8V6Zm10 0v3.8A3 3 0 0 0 19 7V6h-2Z"
      />
    </svg>
  )
}
