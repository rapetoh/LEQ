import type { ReactNode } from 'react'

import styles from './Lignes.module.css'

const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric' })
const mois = new Intl.DateTimeFormat('fr-FR', { month: 'short' })

/** A date at the head of a row, as a calendar leaf: the day, the month under it. */
export function FeuilleDate({ iso, libelle }: { iso: string; libelle: string }) {
  const date = new Date(iso)
  return (
    <span className={styles.date} role="img" aria-label={libelle}>
      <span className={styles.dateJour} aria-hidden="true">
        {jour.format(date)}
      </span>
      <span className={styles.dateMois} aria-hidden="true">
        {mois.format(date).replace(/\.$/, '')}
      </span>
    </span>
  )
}

/** A picture at the head of a row, or the first letter of its name when there is none. */
export function Vignette({
  url,
  initiale,
  ronde = false,
  calme = false,
  children,
}: {
  url?: string | null | undefined
  initiale?: string | undefined
  ronde?: boolean
  calme?: boolean
  children?: ReactNode
}) {
  const classes = [styles.vignette, ronde ? styles.ronde : '', calme ? styles.calme : '']
    .filter(Boolean)
    .join(' ')
  return (
    <span className={classes} aria-hidden="true">
      {url ? <img src={url} alt="" loading="lazy" /> : (children ?? initiale)}
    </span>
  )
}
