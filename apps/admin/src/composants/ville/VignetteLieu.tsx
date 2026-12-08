import { Icone } from '../Icone'
import styles from './VignetteLieu.module.css'

/**
 * The places drawn for the app (`apps/mobile/assets/lieux`), copied small into
 * `apps/admin/public/lieux` so the admin shows each place as people see it on the map. A place
 * Rebecca creates has no drawing yet and keeps the icon.
 */
const DESSINES = new Set([
  'auditorium',
  'banque',
  'bibliotheque',
  'bureau',
  'cabinet',
  'cafe',
  'chez_toi',
  'ecole',
  'fac',
  'gare',
  'incubateur',
  'mairie',
  'marche',
  'musee',
  'parc',
  'radio',
  'restaurant',
  'salle_des_fetes',
  'stade',
  'studio_tv',
  'telephone',
  'theatre',
  'tribunal',
])

export function VignetteLieu({
  cle,
  taille = 48,
}: {
  cle: string | null | undefined
  taille?: number
}) {
  return (
    <span className={styles.vignette} style={{ width: taille, height: taille }} aria-hidden="true">
      {cle && DESSINES.has(cle) ? (
        <img src={`${import.meta.env.BASE_URL}lieux/${cle}.jpg`} alt="" loading="lazy" />
      ) : (
        <Icone nom="villeLieux" taille={Math.round(taille * 0.42)} />
      )}
    </span>
  )
}
