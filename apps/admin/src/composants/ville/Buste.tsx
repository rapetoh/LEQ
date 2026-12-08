import type { ApparenceVille } from '@leq/domaine'
import styles from './Buste.module.css'

const COURTS = new Set(['court', 'plaque'])
const ATTACHES = new Set(['chignon', 'queue', 'couronne'])
const LONGS = new Set(['long', 'tresses'])

/**
 * A character drawn flat from their appearance in La Ville: skin, hair and its cut, the colour
 * of the top, beard and glasses. The list of 134 characters reads by faces, as the city does,
 * without rendering 134 portraits in 3D.
 */
export function Buste({ apparence, taille = 44 }: { apparence: ApparenceVille; taille?: number }) {
  const { peau, cheveux } = apparence
  const style = cheveux.style
  const haut = apparence.haut ?? apparence.tablier ?? apparence.bas ?? '#7d8aa3'
  const calotte = style !== 'chauve' && style !== 'afro'
  return (
    <svg
      className={styles.buste}
      width={taille}
      height={taille}
      viewBox="0 0 44 44"
      aria-hidden="true"
    >
      {style === 'afro' ? <circle cx="22" cy="17" r="11.5" fill={cheveux.couleur} /> : null}
      {LONGS.has(style) ? (
        <path d="M13 19c0-7.5 4-9.5 9-9.5s9 2 9 9.5v13H13z" fill={cheveux.couleur} />
      ) : null}
      <path d="M5 46c0-11 7.5-16 17-16s17 5 17 16z" fill={haut} />
      {apparence.cravate ? (
        <path d="M20.6 30h2.8l1 9-2.4 3-2.4-3z" fill={apparence.cravate} />
      ) : null}
      <path d="M19 24h6v6.5c-1 1-2 1.5-3 1.5s-2-.5-3-1.5z" fill={peau} />
      <path
        d="M19 28.5c1 .9 2 1.3 3 1.3s2-.4 3-1.3V30c-1 1-2 1.5-3 1.5s-2-.5-3-1.5z"
        fill="#000"
        opacity="0.12"
      />
      <circle cx="22" cy="19" r="8" fill={peau} />
      {calotte ? (
        <path
          d={
            COURTS.has(style)
              ? 'M14 19.5c-.6-6.4 3.2-9.7 8-9.7s8.6 3.3 8 9.7c-1.6-3.4-4.6-4.9-8-4.9s-6.4 1.5-8 4.9z'
              : 'M14 20c-.6-6.6 3.2-10.2 8-10.2s8.6 3.6 8 10.2c-1.2-3.8-4.3-5.8-8-5.8s-6.8 2-8 5.8z'
          }
          fill={cheveux.couleur}
        />
      ) : null}
      {ATTACHES.has(style) ? <circle cx="22" cy="9.2" r="3.4" fill={cheveux.couleur} /> : null}
      {apparence.barbe ? (
        <path
          d="M14.4 20.5c.3 5 3.6 7.5 7.6 7.5s7.3-2.5 7.6-7.5c-2 2.6-4.6 3.3-7.6 3.3s-5.6-.7-7.6-3.3z"
          fill={cheveux.couleur}
        />
      ) : null}
      {apparence.lunettes ? (
        <g fill="none" stroke={apparence.lunettes} strokeWidth="1.2">
          <circle cx="18.6" cy="19.4" r="2.5" />
          <circle cx="25.4" cy="19.4" r="2.5" />
          <path d="M21.1 19.4h1.8" />
        </g>
      ) : null}
    </svg>
  )
}
