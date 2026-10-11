import { useQuery } from '@tanstack/react-query'

import { fr } from '../../fr'
import { chargerReglement, cleRequeteReglement } from '../../services/arene'
import { CarteSemaine, TetePodium, Telephone } from './ApercusArene'
import { useJoursSemaine } from './useJoursSemaine'
import styles from './ApercusArene.module.css'

const t = fr.sujets.semainesAPrix.apercu

/**
 * The prize of a week, under its field, where people will read it: on the week's card while it
 * runs, and at the top of the podium once it is closed. Drawn from the form as it is being typed,
 * so a prize too long for the badge shows before it is saved.
 */
export function ApercuPrix({
  texte,
  consigne,
  prix,
  dureeS,
}: {
  texte: string
  consigne: string
  prix: string
  dureeS: number
}) {
  const reglement = useQuery({ queryKey: cleRequeteReglement, queryFn: chargerReglement })
  const jours = useJoursSemaine()
  const sansReglement = reglement.isSuccess && reglement.data.trim() === ''

  return (
    <section className={styles.apercu} aria-label={t.titre}>
      <div className={styles.entete}>
        <p className={styles.titre}>{t.titre}</p>
        {sansReglement ? <p className={styles.note}>{t.prixSansReglement}</p> : null}
      </div>
      <div className={styles.ecrans}>
        <Telephone legende={t.pendant}>
          <CarteSemaine
            texte={texte.trim()}
            consigne={consigne.trim()}
            prix={prix}
            dureeS={dureeS}
            jour={1}
            jours={jours}
          />
        </Telephone>
        <Telephone legende={t.fin} sombre>
          <TetePodium texte={texte.trim()} prix={prix} gagnant={null} />
        </Telephone>
      </div>
    </section>
  )
}
