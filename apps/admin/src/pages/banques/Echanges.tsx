import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { DialogueConfirmation } from '../../composants/Dialogue'
import { Echec, Filtres, Squelette, Vide } from '../../composants/Etats'
import { Icone } from '../../composants/Icone'
import { Vignette } from '../../composants/Lignes'
import lignes from '../../composants/Lignes.module.css'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import type { StatutEchange } from '../../modele/recompenses'
import {
  chargerEchanges,
  cleRequeteEchanges,
  traiterEchange,
  type EchangeAdmin,
} from '../../services/recompenses'
import { chargerComptes, cleRequeteComptes } from '../../services/utilisateurs'
import styles from './Banques.module.css'

const e = fr.echanges

function formaterDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  )
}

type Filtre = StatutEchange | 'tous'
const FILTRES: readonly Filtre[] = ['a_traiter', 'honore', 'annule', 'tous']

const MESSAGES: Record<StatutEchange, string> = {
  honore: e.honore,
  annule: e.annule,
  a_traiter: e.rouvert,
}

/** What people exchanged their points for; Rebecca honours by hand, or cancels (points return). */
export function Echanges() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const echanges = useQuery({ queryKey: cleRequeteEchanges, queryFn: chargerEchanges })
  const ids = (echanges.data ?? []).map((x) => x.utilisateur_id)
  // Honouring an exchange means writing to the person: their address, read for the admin only.
  const comptes = useQuery({
    queryKey: [...cleRequeteComptes, ...ids],
    queryFn: () => chargerComptes(ids),
    enabled: ids.length > 0,
  })
  const [filtre, setFiltre] = useState<Filtre>('a_traiter')
  const [annulation, setAnnulation] = useState<EchangeAdmin | null>(null)

  const traitement = useMutation({
    mutationFn: traiterEchange,
    onSuccess: (_, { statut }) => {
      notifier({ type: 'succes', message: MESSAGES[statut] })
      return clientRequetes.invalidateQueries({ queryKey: cleRequeteEchanges })
    },
    onError: (erreur: Error) =>
      notifier({
        type: 'erreur',
        message: /points_insuffisants/.test(erreur.message) ? e.pointsInsuffisants : e.erreur,
        details: erreur.message,
      }),
  })

  const tous = echanges.data ?? []
  const nombre = (f: Filtre) => (f === 'tous' ? 0 : tous.filter((x) => x.statut === f).length)
  const visibles = tous.filter((x) => filtre === 'tous' || x.statut === filtre)

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{e.titre}</h1>
          <p>{e.intro}</p>
        </div>
      </header>

      <div className="barre-outils">
        <Filtres
          valeur={filtre}
          libelle={e.filtrer}
          onChange={setFiltre}
          options={FILTRES.map((f) => ({
            cle: f,
            libelle:
              f === 'a_traiter' ? fr.etats.avecNombre(e.filtres[f], nombre(f)) : e.filtres[f],
          }))}
        />
      </div>

      {echanges.isPending ? (
        <Squelette lignes={3} />
      ) : echanges.isError ? (
        <Echec
          titre={e.erreurChargement}
          detail={echanges.error.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => void echanges.refetch()}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : visibles.length === 0 ? (
        <Vide icone="echanges" titre={e.vides[filtre]} />
      ) : (
        <div className={`carte ${lignes.liste}`}>
          {visibles.map((echange) => {
            const email = comptes.data?.get(echange.utilisateur_id)?.email ?? null
            const prenom = echange.prenom ?? e.sansPrenom
            return (
              <div
                key={echange.id}
                className={`${lignes.ligne} ${echange.statut === 'annule' ? lignes.eteinte : ''}`}
              >
                <Vignette ronde initiale={echange.prenom?.charAt(0).toLocaleUpperCase('fr-FR')}>
                  {echange.prenom ? undefined : <Icone nom="utilisateurs" taille={18} />}
                </Vignette>
                <div className={lignes.corps}>
                  <span className={lignes.titre}>{echange.titre}</span>
                  <p className={lignes.texte}>{email ? `${prenom} · ${email}` : prenom}</p>
                  <p className={lignes.meta}>
                    {[fr.recompenses.cout(echange.cout_points), formaterDate(echange.cree_le)]
                      .concat(echange.note ? [echange.note] : [])
                      .join(' · ')}
                  </p>
                </div>
                <div className={lignes.cote}>
                  {filtre === 'tous' ? (
                    <div className={lignes.pastilles}>
                      <span
                        className={
                          echange.statut === 'honore'
                            ? lignes.pastilleSucces
                            : echange.statut === 'annule'
                              ? lignes.pastilleCalme
                              : lignes.pastille
                        }
                      >
                        {e.statuts[echange.statut]}
                      </span>
                    </div>
                  ) : null}
                  <div className={lignes.actions}>
                    {echange.statut === 'a_traiter' ? (
                      <>
                        {email ? (
                          <a
                            className="bouton bouton-discret"
                            href={`mailto:${email}?subject=${encodeURIComponent(e.objetCourriel(echange.titre))}`}
                          >
                            {e.ecrire}
                          </a>
                        ) : null}
                        <button
                          type="button"
                          className="bouton bouton-discret"
                          disabled={traitement.isPending}
                          onClick={() => setAnnulation(echange)}
                        >
                          {e.annuler}
                        </button>
                        <button
                          type="button"
                          className="bouton bouton-principal"
                          disabled={traitement.isPending}
                          onClick={() => traitement.mutate({ id: echange.id, statut: 'honore' })}
                        >
                          {e.honorer}
                        </button>
                      </>
                    ) : echange.statut === 'honore' ? (
                      <button
                        type="button"
                        className="bouton bouton-discret"
                        disabled={traitement.isPending}
                        onClick={() => setAnnulation(echange)}
                      >
                        {e.annuler}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="bouton bouton-secondaire"
                        disabled={traitement.isPending}
                        onClick={() => traitement.mutate({ id: echange.id, statut: 'a_traiter' })}
                      >
                        {e.rouvrir}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <DialogueConfirmation
        ouvert={annulation !== null}
        titre={e.annulerTitre}
        message={
          annulation
            ? e.annulerMessage(
                annulation.titre,
                annulation.cout_points,
                annulation.prenom ?? e.laPersonne,
              )
            : ''
        }
        libelleConfirmer={e.confirmerAnnulation}
        libelleAnnuler={e.garder}
        onConfirmer={() => {
          if (annulation) traitement.mutate({ id: annulation.id, statut: 'annule' })
          setAnnulation(null)
        }}
        onAnnuler={() => setAnnulation(null)}
      />
    </div>
  )
}
