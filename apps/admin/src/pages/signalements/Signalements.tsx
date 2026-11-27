import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSession } from '../../auth/sessionContext'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { Echec, Filtres, Squelette, Vide } from '../../composants/Etats'
import { FeuilleDate } from '../../composants/Lignes'
import lignes from '../../composants/Lignes.module.css'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  adresseDePersonne,
  quiEst,
  signalementsAffiches,
  type FiltreSignalements,
  type Signalement,
} from '../../modele/signalements'
import {
  chargerSignalements,
  cleRequeteSignalements,
  traiterSignalement,
  traiterSignalementsDe,
} from '../../services/signalements'
import {
  cleRequeteProfils,
  cleRequeteSuspensions,
  suspendreCompte,
} from '../../services/utilisateurs'
import styles from '../banques/Banques.module.css'
import { FormulaireSuspension } from '../utilisateurs/FormulaireSuspension'

const s = fr.signalements
const FILTRES: readonly FiltreSignalements[] = ['ouvert', 'traite', 'tous']
const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' })
const formatDateHeure = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

/**
 * The players reported from a house of La Ville. Each row is the person reported, with their
 * house, the reason and what the author wrote, then who sent it. Rebecca closes a report, or
 * suspends the account, which closes every open report about that person.
 */
export function Signalements() {
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const requete = useQuery({ queryKey: cleRequeteSignalements, queryFn: chargerSignalements })
  const [filtre, setFiltre] = useState<FiltreSignalements>('ouvert')
  const [aSuspendre, setASuspendre] = useState<Signalement | null>(null)

  const invalider = () => clientRequetes.invalidateQueries({ queryKey: cleRequeteSignalements })

  const traitement = useMutation({
    mutationFn: (id: string) => traiterSignalement(id, session!.user.id),
    onSuccess: () => {
      notifier({ type: 'succes', message: s.traite })
      return invalider()
    },
    onError: (e: Error) => notifier({ type: 'erreur', message: s.erreur, details: e.message }),
  })

  const suspension = useMutation({
    // The suspension first; then its reports close. A suspension that landed is said as such
    // even when the reports could not be closed: they stay in the list, still to handle.
    mutationFn: async ({ cible, motif }: { cible: string; motif: string }) => {
      await suspendreCompte(cible, motif)
      return traiterSignalementsDe(cible, session!.user.id).then(
        () => true,
        () => false,
      )
    },
    onSuccess: (fermes) => {
      notifier({ type: 'succes', message: fermes ? s.suspenduFait : fr.utilisateurs.suspenduFait })
      setASuspendre(null)
      void clientRequetes.invalidateQueries({ queryKey: cleRequeteProfils })
      void clientRequetes.invalidateQueries({ queryKey: cleRequeteSuspensions })
      return invalider()
    },
    onError: (e: Error) =>
      notifier({ type: 'erreur', message: fr.utilisateurs.erreur, details: e.message }),
  })

  const toutes = requete.data ?? []
  const affiches = signalementsAffiches(toutes, filtre)
  const ouverts = toutes.filter((x) => x.statut === 'ouvert').length

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{s.titre}</h1>
        </div>
      </header>

      <div className="barre-outils">
        <Filtres
          libelle={s.filtrer}
          valeur={filtre}
          onChange={setFiltre}
          options={FILTRES.map((cle) => ({
            cle,
            libelle:
              cle === 'ouvert' ? fr.etats.avecNombre(s.filtres.ouvert, ouverts) : s.filtres[cle],
          }))}
        />
      </div>

      {requete.isPending ? (
        <Squelette lignes={4} />
      ) : requete.isError ? (
        <Echec
          titre={s.erreurChargement}
          detail={requete.error.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => void requete.refetch()}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : affiches.length === 0 ? (
        <Vide marque={filtre === 'ouvert' ? '✓' : '·'} titre={s.vides[filtre]} />
      ) : (
        <div className={`carte ${lignes.liste}`}>
          {affiches.map((signalement) => {
            const traite = signalement.statut === 'traite'
            const suspendu = Boolean(signalement.cible?.suspendu_le)
            const meta = [
              signalement.auteur
                ? s.signalePar(
                    signalement.auteur.prenom?.trim() || null,
                    adresseDePersonne(signalement.auteur),
                  )
                : null,
              traite && signalement.traite_le
                ? s.traiteLe(formatDate.format(new Date(signalement.traite_le)))
                : null,
            ].filter(Boolean)
            return (
              <div
                key={signalement.id}
                className={`${lignes.ligne} ${traite ? lignes.eteinte : ''}`}
              >
                <FeuilleDate
                  iso={signalement.cree_le}
                  libelle={s.signaleLe(formatDateHeure.format(new Date(signalement.cree_le)))}
                />
                <div className={lignes.corps}>
                  <span className={lignes.titre}>{quiEst(signalement.cible)}</span>
                  {signalement.detail ? (
                    <p className={lignes.texte}>{s.detail(signalement.detail)}</p>
                  ) : null}
                  {meta.length > 0 ? <p className={lignes.meta}>{meta.join(' · ')}</p> : null}
                </div>
                <div className={lignes.cote}>
                  <div className={lignes.pastilles}>
                    <span className={lignes.pastille}>{s.motifs[signalement.motif]}</span>
                    {suspendu ? <span className={lignes.pastilleCalme}>{s.suspendu}</span> : null}
                  </div>
                  {traite ? null : (
                    <div className={lignes.actions}>
                      <button
                        type="button"
                        className="bouton bouton-secondaire"
                        disabled={traitement.isPending || !session}
                        onClick={() => traitement.mutate(signalement.id)}
                      >
                        {s.marquerTraite}
                      </button>
                      {suspendu || !signalement.cible ? null : (
                        <button
                          type="button"
                          className="bouton bouton-discret"
                          disabled={!session}
                          onClick={() => setASuspendre(signalement)}
                        >
                          {s.suspendre}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <DialogueEdition
        ouvert={aSuspendre !== null}
        titre={fr.utilisateurs.suspendreTitre(aSuspendre?.cible?.prenom ?? null)}
        onFermer={() => setASuspendre(null)}
      >
        {aSuspendre?.cible ? (
          <FormulaireSuspension
            // A fresh form per report: a reason typed for someone else never pre-fills it.
            key={aSuspendre.id}
            prenom={aSuspendre.cible.prenom}
            motifInitial={s.motifs[aSuspendre.motif]}
            enCours={suspension.isPending}
            onSuspendre={(motif) => suspension.mutate({ cible: aSuspendre.cible!.id, motif })}
            onAnnuler={() => setASuspendre(null)}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}
