import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useSession } from '../../auth/sessionContext'
import { Avis } from '../../composants/Avis'
import { DialogueConfirmation } from '../../composants/Dialogue'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { Chevron, Ouvrir } from '../../composants/LigneOuvrable'
import { Echec, Squelette, Vide } from '../../composants/Etats'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import type { CritereGrille } from '@leq/domaine'
import { saisieCritereVierge, saisieDepuisCritere, type CritereEditable } from '../../modele/grille'
import {
  chargerGrilles,
  cleRequeteGrilles,
  creerCritere,
  creerVersion,
  modifierCritere,
  publierGrille,
  supprimerCritere,
  supprimerVersion,
  type GrilleAvecCriteres,
} from '../../services/grille'
import { chargerConfiguration, cleRequeteConfiguration } from '../../services/configuration'
import styles from '../banques/Banques.module.css'
import { DicteeGrille } from './DicteeGrille'
import { FormulaireCritere } from './FormulaireCritere'
import local from './Grille.module.css'
import { nomMesure } from './mesures'

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' })

/**
 * Rebecca's grid, versioned. A draft is dictated or written criterion by criterion; publishing
 * is one-way and the worker scores every new take with the most recent published version from
 * then on.
 */
export function Grille() {
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const grilles = useQuery({ queryKey: cleRequeteGrilles, queryFn: chargerGrilles })
  // What every take is scored out of, whatever the number of criteria: the worker weighs the
  // measured and the judged halves into this total, so the sum of the criteria is never shown.
  const configuration = useQuery({
    queryKey: cleRequeteConfiguration,
    queryFn: chargerConfiguration,
  })
  const valeurNoteMax = configuration.data?.find((l) => l.cle === 'note_max_prestation')?.valeur
  const noteMax = typeof valeurNoteMax === 'number' ? valeurNoteMax : null
  const [choisie, setChoisie] = useState<string | null>(null)
  const [edition, setEdition] = useState<string | null>(null)
  const [dictee, setDictee] = useState(false)
  const [aPublier, setAPublier] = useState<GrilleAvecCriteres | null>(null)
  const [aSupprimer, setASupprimer] = useState<CritereGrille | null>(null)
  const [brouillonASupprimer, setBrouillonASupprimer] = useState<GrilleAvecCriteres | null>(null)

  const invalider = () => {
    void clientRequetes.invalidateQueries({ queryKey: ['tableau_de_bord'] })
    return clientRequetes.invalidateQueries({ queryKey: cleRequeteGrilles })
  }
  const erreur = (message: string) => (e: Error) =>
    notifier({ type: 'erreur', message, details: e.message })

  const nouvelleVersion = useMutation({
    mutationFn: (depuis: GrilleAvecCriteres | null) =>
      creerVersion({ depuis, notes: null, creePar: session?.user.id ?? '' }),
    onSuccess: (grille) => {
      notifier({ type: 'succes', message: fr.grille.versionCreee(grille.version) })
      setChoisie(grille.id)
      return invalider()
    },
    onError: erreur(fr.grille.erreur),
  })
  const creation = useMutation({
    mutationFn: ({ grilleId, valeur }: { grilleId: string; valeur: CritereEditable }) =>
      creerCritere(grilleId, valeur),
    onSuccess: () => {
      notifier({ type: 'succes', message: fr.grille.critereEnregistre })
      setEdition(null)
      return invalider()
    },
    onError: erreur(fr.grille.erreur),
  })
  const modification = useMutation({
    mutationFn: ({ id, valeur }: { id: string; valeur: CritereEditable }) =>
      modifierCritere(id, valeur),
    onSuccess: () => {
      notifier({ type: 'succes', message: fr.grille.critereEnregistre })
      setEdition(null)
      return invalider()
    },
    onError: erreur(fr.grille.erreur),
  })
  const suppression = useMutation({
    mutationFn: supprimerCritere,
    onSuccess: () => {
      notifier({ type: 'succes', message: fr.grille.critereSupprime })
      return invalider()
    },
    onError: erreur(fr.grille.erreur),
  })
  const suppressionBrouillon = useMutation({
    mutationFn: supprimerVersion,
    onSuccess: () => {
      notifier({ type: 'succes', message: fr.grille.brouillonSupprime })
      setChoisie(null)
      return invalider()
    },
    onError: erreur(fr.grille.erreur),
  })
  const publication = useMutation({
    mutationFn: publierGrille,
    onSuccess: () => {
      notifier({ type: 'succes', message: fr.grille.publiee })
      return invalider()
    },
    onError: erreur(fr.grille.erreur),
  })

  const entete = (action: ReactNode) => (
    <header className={styles.entete}>
      <div>
        <h1>{fr.grille.titre}</h1>
      </div>
      {action}
    </header>
  )

  if (grilles.isPending) {
    return (
      <div className="page">
        {entete(null)}
        <Squelette lignes={4} />
      </div>
    )
  }
  if (grilles.isError) {
    return (
      <div className="page">
        {entete(null)}
        <Echec titre={fr.grille.erreurChargement} detail={grilles.error.message} />
      </div>
    )
  }

  const liste = grilles.data
  const publiee = liste.find((g) => g.publiee_le !== null) ?? null
  const grille = liste.find((g) => g.id === choisie) ?? liste[0] ?? null
  const brouillon = grille !== null && grille.publiee_le === null
  const critereEnEdition = grille?.criteres.find((c) => c.id === edition) ?? null
  const enregistrement = creation.isPending || modification.isPending

  // A new version starts from a published one. Offered on a draft, it only stacked empty drafts
  // on top of each other; on a draft the work is to finish it.
  const actionEntete =
    liste.length === 0 ? (
      <button
        type="button"
        className="bouton bouton-principal"
        disabled={nouvelleVersion.isPending}
        onClick={() => nouvelleVersion.mutate(null)}
      >
        {fr.grille.premiereVersion}
      </button>
    ) : grille && !brouillon ? (
      <button
        type="button"
        className="bouton bouton-principal"
        disabled={nouvelleVersion.isPending}
        onClick={() => nouvelleVersion.mutate(grille)}
      >
        {fr.grille.nouvelleVersionDepuis(grille.version)}
      </button>
    ) : null

  return (
    <div className="page">
      {entete(actionEntete)}

      {publiee === null ? <Avis texte={fr.grille.sansVersionPubliee} /> : null}

      {liste.length === 0 ? (
        <Vide icone="grille" titre={fr.grille.vide} />
      ) : liste.length > 1 ? (
        <div className={`filtres ${local.versions}`} role="group" aria-label={fr.grille.versions}>
          {liste.map((g) => (
            <button
              key={g.id}
              type="button"
              className="filtre"
              aria-pressed={grille?.id === g.id}
              onClick={() => {
                setChoisie(g.id)
                setEdition(null)
              }}
            >
              {fr.grille.version(g.version)}
              {g.publiee_le
                ? ` · ${fr.grille.publieeLe(formatDate.format(new Date(g.publiee_le)))}`
                : ` · ${fr.grille.brouillon}`}
            </button>
          ))}
        </div>
      ) : null}

      {grille ? (
        <section aria-labelledby="grille-courante">
          <div className={local.entete}>
            <div className={styles.acteTitres}>
              <h2 id="grille-courante">{fr.grille.version(grille.version)}</h2>
              <span className={grille.publiee_le ? styles.badgeValide : styles.badge}>
                {grille.publiee_le ? fr.grille.publieeCourte : fr.grille.brouillon}
              </span>
              {publiee?.id === grille.id ? (
                <span className={styles.compte}>{fr.grille.enService}</span>
              ) : null}
              <span className={styles.compte}>
                {fr.grille.nbCriteres(grille.criteres.length)}
                {grille.criteres.length > 0 && noteMax !== null
                  ? ` · ${fr.grille.noteSur(noteMax)}`
                  : ''}
              </span>
            </div>
            {brouillon ? (
              <div className={local.actions}>
                {grille.criteres.length > 0 ? (
                  <>
                    <button
                      type="button"
                      className="bouton bouton-secondaire"
                      onClick={() => setDictee(true)}
                    >
                      {fr.grille.dictee.ouvrir}
                    </button>
                    <button
                      type="button"
                      className="bouton bouton-secondaire"
                      disabled={edition === 'nouveau'}
                      onClick={() => setEdition('nouveau')}
                    >
                      {fr.grille.ajouterCritere}
                    </button>
                    <button
                      type="button"
                      className="bouton bouton-principal"
                      disabled={publication.isPending}
                      onClick={() => setAPublier(grille)}
                    >
                      {fr.grille.publier}
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className="bouton bouton-discret"
                  disabled={suppressionBrouillon.isPending}
                  onClick={() => setBrouillonASupprimer(grille)}
                >
                  {fr.grille.supprimerBrouillon}
                </button>
              </div>
            ) : null}
          </div>

          {!brouillon ? <p className={local.aide}>{fr.grille.lectureSeule}</p> : null}

          {grille.criteres.length === 0 ? (
            // An empty draft opens on the way to fill it: dictated, or one criterion by hand.
            <Vide
              icone="grille"
              titre={fr.grille.brouillonVide}
              action={
                <div className={local.actionsVide}>
                  <button
                    type="button"
                    className="bouton bouton-principal"
                    onClick={() => setDictee(true)}
                  >
                    {fr.grille.dictee.ouvrir}
                  </button>
                  <button
                    type="button"
                    className="bouton bouton-secondaire"
                    onClick={() => setEdition('nouveau')}
                  >
                    {fr.grille.ajouterALaMain}
                  </button>
                </div>
              }
            />
          ) : (
            <div className={`carte ${styles.liste}`}>
              {grille.criteres.map((critere, i) => (
                <div
                  key={critere.id}
                  className={`${local.critere} ${brouillon ? 'ligne-ouvrable' : ''}`}
                >
                  <span className={styles.ordre}>{i + 1}</span>
                  <div className={local.critereTexte}>
                    {brouillon ? (
                      <Ouvrir onClick={() => setEdition(critere.id)} className={styles.titre}>
                        {critere.nom}
                      </Ouvrir>
                    ) : (
                      <span className={styles.titre}>{critere.nom}</span>
                    )}
                    <div className={local.critereMeta}>
                      <span
                        className={
                          critere.source === 'jugement' ? local.puceJuge : local.puceMesure
                        }
                      >
                        {fr.grille.sources[critere.source ?? 'mesure']}
                      </span>
                      <span className={local.surMax}>
                        {fr.grille.surMax(critere.regle.score_max)}
                      </span>
                      {critere.regle.elements.length > 0 ? (
                        <span className={local.mesures}>
                          {critere.regle.elements.map((e) => nomMesure(e.mesure)).join(' · ')}
                        </span>
                      ) : null}
                    </div>
                    <p className={local.definition}>{critere.definition}</p>
                  </div>
                  {brouillon ? <Chevron /> : null}
                </div>
              ))}
            </div>
          )}

          <DialogueEdition
            ouvert={edition !== null && brouillon}
            titre={edition === 'nouveau' ? fr.grille.nouveauCritere : fr.grille.modifierTitre}
            onFermer={() => setEdition(null)}
            large
          >
            {edition === 'nouveau' ? (
              <FormulaireCritere
                initiale={saisieCritereVierge()}
                ordre={grille.criteres.length + 1}
                clesPrises={grille.criteres.map((c) => c.cle)}
                enregistrement={enregistrement}
                onEnregistrer={(valeur) => creation.mutate({ grilleId: grille.id, valeur })}
                onAnnuler={() => setEdition(null)}
              />
            ) : critereEnEdition ? (
              <FormulaireCritere
                initiale={saisieDepuisCritere(critereEnEdition)}
                ordre={critereEnEdition.ordre}
                clesPrises={null}
                enregistrement={enregistrement}
                onEnregistrer={(valeur) => modification.mutate({ id: critereEnEdition.id, valeur })}
                onAnnuler={() => setEdition(null)}
                onSupprimer={() => {
                  setEdition(null)
                  setASupprimer(critereEnEdition)
                }}
              />
            ) : null}
          </DialogueEdition>

          <DialogueEdition
            ouvert={dictee && brouillon}
            titre={fr.grille.dictee.titre}
            onFermer={() => setDictee(false)}
            large
          >
            {dictee && brouillon ? (
              <DicteeGrille
                grille={grille}
                onGardee={() => {
                  notifier({ type: 'succes', message: fr.grille.dictee.garde(grille.version) })
                  setDictee(false)
                  void invalider()
                }}
              />
            ) : null}
          </DialogueEdition>
        </section>
      ) : null}

      <DialogueConfirmation
        ouvert={aPublier !== null}
        titre={aPublier ? fr.grille.publierTitre(aPublier.version) : ''}
        message={fr.grille.publierMessage}
        libelleConfirmer={fr.grille.publier}
        libelleAnnuler={fr.commun.annuler}
        onConfirmer={() => {
          if (aPublier) publication.mutate(aPublier.id)
          setAPublier(null)
        }}
        onAnnuler={() => setAPublier(null)}
      />
      <DialogueConfirmation
        ouvert={aSupprimer !== null}
        titre={aSupprimer ? fr.grille.supprimerTitre(aSupprimer.nom) : ''}
        libelleConfirmer={fr.grille.supprimer}
        libelleAnnuler={fr.commun.annuler}
        onConfirmer={() => {
          if (aSupprimer) suppression.mutate(aSupprimer.id)
          setASupprimer(null)
        }}
        onAnnuler={() => setASupprimer(null)}
      />
      <DialogueConfirmation
        ouvert={brouillonASupprimer !== null}
        titre={
          brouillonASupprimer ? fr.grille.supprimerBrouillonTitre(brouillonASupprimer.version) : ''
        }
        message={fr.grille.supprimerBrouillonMessage}
        libelleConfirmer={fr.grille.supprimer}
        libelleAnnuler={fr.commun.annuler}
        onConfirmer={() => {
          if (brouillonASupprimer) suppressionBrouillon.mutate(brouillonASupprimer.id)
          setBrouillonASupprimer(null)
        }}
        onAnnuler={() => setBrouillonASupprimer(null)}
      />
    </div>
  )
}
