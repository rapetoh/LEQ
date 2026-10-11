import { useQuery } from '@tanstack/react-query'

import { fr } from '../../fr'
import { chargerSujets, cleRequeteSujets } from '../../services/arene'
import { CarteSemaine, EcranReglement, Telephone } from './ApercusArene'
import { useJoursSemaine } from './useJoursSemaine'
import styles from './ApercusArene.module.css'
import { jourDeLaSemaine, semaineAMontrer } from './semaineEnCours'

const t = fr.sujets.semainesAPrix.apercu

/**
 * The contest rules as people will meet them in the app, drawn from what is really there: the
 * card of the week running now if it has a prize, or else of the next week with one, its prize
 * shown only once the rules are written, then the screen the « Règlement » link opens, with her text word for word and the
 * sentence Apple asks for. Nothing in it is invented: a preview with a made-up prize next to her
 * real text read as if the prize came from this box (Roch, 2026-10-11).
 */
export function ApercuReglement({ texte }: { texte: string }) {
  const sujets = useQuery({ queryKey: cleRequeteSujets, queryFn: chargerSujets })
  const jours = useJoursSemaine()
  const montree = semaineAMontrer(sujets.data ?? [])
  const propre = texte.trim()
  const prix = montree?.sujet.prix && propre !== '' ? montree.sujet.prix : null

  const note =
    propre === ''
      ? t.vide
      : !montree
        ? sujets.isPending
          ? null
          : t.sansSemaine
        : !montree.sujet.prix
          ? t.sansPrix
          : null

  return (
    <section className={styles.apercu} aria-label={t.titre}>
      <div className={styles.entete}>
        <p className={styles.titre}>{t.titre}</p>
        {note ? <p className={styles.note}>{note}</p> : null}
      </div>
      <div className={styles.ecrans}>
        {montree ? (
          <Telephone legende={montree.enCours ? t.carte : t.carteProchaine}>
            <CarteSemaine
              texte={montree.sujet.texte}
              consigne={montree.sujet.consigne ?? ''}
              prix={prix}
              dureeS={montree.sujet.duree_max_s}
              jour={montree.enCours ? jourDeLaSemaine(montree.sujet.actif_le, jours) : 1}
              jours={jours}
            />
          </Telephone>
        ) : null}
        {propre !== '' ? (
          <Telephone legende={t.ecran}>
            <EcranReglement texte={propre} />
          </Telephone>
        ) : null}
      </div>
    </section>
  )
}
