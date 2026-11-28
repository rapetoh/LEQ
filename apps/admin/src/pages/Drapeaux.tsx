import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSession } from '../auth/sessionContext'
import { DialogueConfirmation } from '../composants/Dialogue'
import { Squelette } from '../composants/Etats'
import { Interrupteur } from '../composants/Interrupteur'
import { useNotifier } from '../composants/toastContext'
import { ordreClesDrapeaux } from '../domaine'
import { fr } from '../fr'
import { estCleDrapeau, type CleDrapeau, type EntreeDrapeau } from '../modele/drapeaux'
import {
  chargerDrapeaux,
  cleRequeteDrapeaux,
  enregistrerDrapeau,
  type ModificationDrapeau,
} from '../services/drapeaux'
import styles from './Drapeaux.module.css'

/** What a switch asks before it acts: which one, and in which direction. */
type Bascule = { cle: CleDrapeau; actif: boolean }

/**
 * The switches of the app. Turning one on asks first: it becomes visible to everyone. Turning
 * La Ville off asks too, because it puts the défis and the games back in everyone's app. The
 * neighbourhood lives inside La Ville: its switch sits under it and leaves the page while the
 * city is off.
 */
export function Drapeaux() {
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const [aConfirmer, setAConfirmer] = useState<Bascule | null>(null)

  const requete = useQuery({ queryKey: cleRequeteDrapeaux, queryFn: chargerDrapeaux })

  const mutation = useMutation({
    mutationFn: enregistrerDrapeau,
    onMutate: async (modification: ModificationDrapeau) => {
      await clientRequetes.cancelQueries({ queryKey: cleRequeteDrapeaux })
      const precedent = clientRequetes.getQueryData<EntreeDrapeau[]>(cleRequeteDrapeaux)
      clientRequetes.setQueryData<EntreeDrapeau[]>(cleRequeteDrapeaux, (lignes) =>
        lignes?.map((ligne) =>
          ligne.cle === modification.cle ? { ...ligne, actif: modification.actif } : ligne,
        ),
      )
      return { precedent }
    },
    onError: (erreur: Error, _modification, contexte) => {
      if (contexte?.precedent) clientRequetes.setQueryData(cleRequeteDrapeaux, contexte.precedent)
      notifier({ type: 'erreur', message: fr.drapeaux.toasts.erreur, details: erreur.message })
    },
    onSuccess: (_resultat, modification) => {
      const nom = estCleDrapeau(modification.cle)
        ? fr.drapeaux.items[modification.cle].nom
        : modification.cle
      notifier({ type: 'succes', message: fr.drapeaux.toasts.succes(nom, modification.actif) })
    },
    onSettled: () => void clientRequetes.invalidateQueries({ queryKey: cleRequeteDrapeaux }),
  })

  function appliquer(cle: CleDrapeau, actif: boolean) {
    if (!session) return
    mutation.mutate({ cle, actif, modifiePar: session.user.id })
  }

  function basculer(cle: CleDrapeau, actif: boolean) {
    if (actif || cle === 'ville') setAConfirmer({ cle, actif })
    else appliquer(cle, false)
  }

  const lignes = new Map((requete.data ?? []).map((ligne) => [ligne.cle, ligne]))
  const villeActive = lignes.get('ville')?.actif === true
  // La Ville first: with it on, it is the app. The games live inside the défis, which La Ville
  // replaces, so their switch changes nothing anyone sees and leaves the page until it is off.
  // The neighbourhood is part of the city: right under it, and only while it is on.
  const rangDe = (cle: CleDrapeau) => (cle === 'ville' ? 0 : cle === 'quartier' ? 1 : 2)
  const cles = ordreClesDrapeaux
    .filter(estCleDrapeau)
    .filter((cle) => !(villeActive && cle === 'jeux'))
    .filter((cle) => villeActive || cle !== 'quartier')
    .sort((a, b) => rangDe(a) - rangDe(b))

  const message = (bascule: Bascule): string =>
    bascule.cle === 'ville' && !bascule.actif
      ? fr.drapeaux.items.ville.confirmationRetrait
      : fr.drapeaux.items[bascule.cle].confirmation

  return (
    <div className="page">
      <header className="page-entete">
        <h1>{fr.drapeaux.titre}</h1>
        <p>{fr.drapeaux.intro}</p>
      </header>

      {requete.isPending ? (
        <Squelette lignes={4} />
      ) : requete.isError ? (
        <div className="etat etat-erreur" role="alert">
          <p>{fr.drapeaux.erreurChargement}</p>
          <p className="mono">{requete.error.message}</p>
          <button
            type="button"
            className="bouton bouton-secondaire"
            onClick={() => void requete.refetch()}
          >
            {fr.commun.reessayer}
          </button>
        </div>
      ) : lignes.size === 0 ? (
        <p className="etat">{fr.drapeaux.vide}</p>
      ) : (
        <div className={`carte ${styles.liste}`}>
          {cles.map((cle) => {
            const ligne = lignes.get(cle)
            const textes = fr.drapeaux.items[cle]
            const actif = ligne?.actif === true
            const enCours = mutation.isPending && mutation.variables?.cle === cle
            return (
              <div key={cle} className={styles.ligne}>
                <div className={styles.texte}>
                  <div className={styles.titre}>
                    <h2 className={styles.nom}>{textes.nom}</h2>
                    <span className={actif ? styles.badgeEnLigne : styles.badgeHorsLigne}>
                      {ligne
                        ? actif
                          ? fr.drapeaux.etats.enLigne
                          : fr.drapeaux.etats.horsLigne
                        : fr.drapeaux.etats.absent}
                    </span>
                  </div>
                  <p className={styles.description}>{textes.description}</p>
                </div>
                <div className={styles.etat}>
                  <Interrupteur
                    actif={actif}
                    libelle={fr.drapeaux.basculer(textes.objet)}
                    disabled={!ligne || enCours}
                    onChange={(valeur) => basculer(cle, valeur)}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <DialogueConfirmation
        ouvert={aConfirmer !== null}
        titre={
          aConfirmer
            ? fr.drapeaux.confirmationTitre(
                fr.drapeaux.items[aConfirmer.cle].objet,
                aConfirmer.actif,
              )
            : ''
        }
        message={aConfirmer ? message(aConfirmer) : ''}
        libelleConfirmer={
          aConfirmer?.actif === false ? fr.drapeaux.mettreHorsLigne : fr.drapeaux.mettreEnLigne
        }
        libelleAnnuler={fr.commun.annuler}
        onConfirmer={() => {
          if (aConfirmer) appliquer(aConfirmer.cle, aConfirmer.actif)
          setAConfirmer(null)
        }}
        onAnnuler={() => setAConfirmer(null)}
      />
    </div>
  )
}
