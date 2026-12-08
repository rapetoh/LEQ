import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSession } from '../../auth/sessionContext'
import { Echec, Filtres, Squelette, Vide } from '../../composants/Etats'
import { FeuilleDate } from '../../composants/Lignes'
import lignes from '../../composants/Lignes.module.css'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  chargerDemandesExport,
  cleRequeteDemandesExport,
  marquerDemandesTraitees,
  telechargerCopie,
  type DemandeExport,
} from '../../services/exports'
import styles from '../banques/Banques.module.css'

const x = fr.exports

function formaterDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  )
}

type Filtre = 'a_traiter' | 'traitees'

/** One person's requests: one copy answers them all, so a second tap on the phone is one row. */
type Personne = {
  utilisateur_id: string
  email: string | null
  prenom: string | null
  demandes: DemandeExport[]
}

function parPersonne(demandes: readonly DemandeExport[]): Personne[] {
  const groupes = new Map<string, Personne>()
  for (const d of demandes) {
    const groupe = groupes.get(d.utilisateur_id)
    if (groupe) groupe.demandes.push(d)
    else
      groupes.set(d.utilisateur_id, {
        utilisateur_id: d.utilisateur_id,
        email: d.email,
        prenom: d.profils?.prenom ?? null,
        demandes: [d],
      })
  }
  return [...groupes.values()]
}

/** The inbox of chapter 2: people who asked for a copy of their data; Rebecca answers by e-mail. */
export function DemandesExport() {
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const demandes = useQuery({ queryKey: cleRequeteDemandesExport, queryFn: chargerDemandesExport })
  const [filtre, setFiltre] = useState<Filtre>('a_traiter')
  const traitement = useMutation({
    mutationFn: ({ ids, traitee }: { ids: string[]; traitee: boolean }) =>
      marquerDemandesTraitees(ids, session?.user.id ?? '', traitee),
    onSuccess: (_, { traitee }) => {
      notifier({ type: 'succes', message: traitee ? x.traiteeFait : x.rouverte })
      return clientRequetes.invalidateQueries({ queryKey: cleRequeteDemandesExport })
    },
    onError: (e: Error) => notifier({ type: 'erreur', message: x.erreur, details: e.message }),
  })
  const copie = useMutation({
    mutationFn: (personne: Personne) => telechargerCopie(personne.utilisateur_id),
    onSuccess: (_, personne) =>
      notifier({
        type: 'succes',
        message: personne.email ? x.telechargee(personne.email) : x.telechargeeSansEmail,
      }),
    onError: (e: Error) => notifier({ type: 'erreur', message: x.erreurCopie, details: e.message }),
  })

  const toutes = demandes.data ?? []
  const aTraiter = parPersonne(toutes.filter((d) => d.traitee_le === null))
  const visibles =
    filtre === 'a_traiter' ? aTraiter : parPersonne(toutes.filter((d) => d.traitee_le !== null))

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{x.titre}</h1>
          <p>{x.intro}</p>
        </div>
      </header>

      <div className="barre-outils">
        <Filtres
          valeur={filtre}
          libelle={x.filtrer}
          onChange={setFiltre}
          options={[
            {
              cle: 'a_traiter',
              libelle: fr.etats.avecNombre(x.filtres.a_traiter, aTraiter.length),
            },
            { cle: 'traitees', libelle: x.filtres.traitees },
          ]}
        />
      </div>

      {demandes.isPending ? (
        <Squelette lignes={3} />
      ) : demandes.isError ? (
        <Echec
          titre={x.erreurChargement}
          detail={demandes.error.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => void demandes.refetch()}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : visibles.length === 0 ? (
        <Vide icone="coche" titre={x.vides[filtre]} />
      ) : (
        <div className={`carte ${lignes.liste}`}>
          {visibles.map((p) => {
            const derniere = p.demandes[0]
            if (!derniere) return null
            const traitee = derniere.traitee_le !== null
            const meta =
              traitee && derniere.traitee_le
                ? x.traiteeLe(formaterDate(derniere.traitee_le))
                : p.demandes.length > 1
                  ? x.plusieurs(p.demandes.length, formaterDate(derniere.cree_le))
                  : x.demandeeLe(formaterDate(derniere.cree_le))
            const ids = p.demandes.map((d) => d.id)
            return (
              <div key={p.utilisateur_id} className={lignes.ligne}>
                <FeuilleDate
                  iso={derniere.cree_le}
                  libelle={x.demandeeLe(formaterDate(derniere.cree_le))}
                />
                <div className={lignes.corps}>
                  <span className={lignes.titre}>{p.email ?? x.sansEmail}</span>
                  <p className={lignes.texte}>{p.prenom ?? fr.utilisateurs.sansPrenom}</p>
                  <p className={lignes.meta}>{meta}</p>
                </div>
                <div className={lignes.cote}>
                  <div className={lignes.actions}>
                    {traitee ? (
                      <button
                        type="button"
                        className="bouton bouton-discret"
                        disabled={traitement.isPending}
                        onClick={() => traitement.mutate({ ids, traitee: false })}
                      >
                        {x.rouvrir}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="bouton bouton-secondaire"
                          disabled={copie.isPending}
                          onClick={() => copie.mutate(p)}
                        >
                          {x.telecharger}
                        </button>
                        <button
                          type="button"
                          className="bouton bouton-principal"
                          disabled={traitement.isPending}
                          onClick={() => traitement.mutate({ ids, traitee: true })}
                        >
                          {x.marquerTraitee}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
