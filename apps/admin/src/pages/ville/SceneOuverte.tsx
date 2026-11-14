import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Activite, Lieu, ReponseDicteeScene, ScenarioRow } from '@leq/domaine'

import { DialogueConfirmation } from '../../composants/Dialogue'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { Echec, Squelette } from '../../composants/Etats'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import { reponseDepuisScene } from '../../modele/ville'
import { chargerPersonnages, clesVille, modifierScene } from '../../services/ville'
import { FormulaireScene } from './FormulaireScene'
import { SceneLue } from './SceneLue'
import styles from './Ville.module.css'

const t = fr.ville.scenes

/**
 * A saved scene, opened the way the creator shows a draft: read beside its decor, corrected by
 * voice or by hand, and written only by « Enregistrer ». Saving makes it hers, so a scene still to
 * review is validated by saving it as it is.
 */
export function SceneOuverte({
  scene,
  lieux,
  activites,
  onFermer,
}: {
  scene: ScenarioRow
  lieux: readonly Lieu[]
  activites: readonly Activite[]
  onFermer: () => void
}) {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const personnages = useQuery({ queryKey: clesVille.personnages, queryFn: chargerPersonnages })
  const cle = activites.find((a) => a.id === scene.activite_id)?.cle ?? ''
  // Read once: a refetch of the list behind must not count as a change she made.
  const [initiale] = useState(() => reponseDepuisScene(scene, cle))
  const [reponse, setReponse] = useState<ReponseDicteeScene>(initiale)
  const [tour, setTour] = useState(0)
  const [textes, setTextes] = useState(false)
  const [quitter, setQuitter] = useState(false)
  const modifiee = reponse.brouillon !== initiale.brouillon
  const aValider = !modifiee && scene.provisoire

  const enregistrement = useMutation({
    mutationFn: () =>
      modifierScene({
        id: scene.id,
        valeur: {
          titre: reponse.brouillon.titre,
          contenu: reponse.brouillon.scenario,
          provisoire: false,
        },
      }),
    onSuccess: () => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.scenes })
      notifier({ type: 'succes', message: aValider ? t.validee : t.enregistre })
      onFermer()
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message }),
  })

  function fermer() {
    if (modifiee) setQuitter(true)
    else onFermer()
  }

  return (
    <div className="page">
      <button type="button" className={styles.retour} onClick={fermer}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M15 5l-7 7 7 7"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {t.titre}
      </button>

      {personnages.isPending ? (
        <Squelette lignes={6} />
      ) : personnages.error ? (
        <Echec titre={t.erreurChargement} detail={personnages.error.message} />
      ) : (
        <SceneLue
          reponse={reponse}
          tour={tour}
          lieux={lieux}
          activites={activites}
          personnages={personnages.data}
          activite={cle}
          titrePrincipal
          onMiseAJour={(r) => {
            setReponse({ ...r, texte: [reponse.texte, r.texte].filter(Boolean).join('\n') })
            setTour((n) => n + 1)
          }}
          pied={({ bloquee }) => (
            <>
              <button
                type="button"
                className="bouton bouton-principal"
                disabled={bloquee || enregistrement.isPending || (!modifiee && !aValider)}
                onClick={() => enregistrement.mutate()}
              >
                {aValider ? t.valider : fr.commun.enregistrer}
              </button>
              <button
                type="button"
                className="bouton bouton-secondaire"
                onClick={() => setTextes(true)}
              >
                {t.modifierTextes}
              </button>
            </>
          )}
        />
      )}

      <DialogueEdition
        ouvert={textes}
        titre={t.modifierTextes}
        large
        onFermer={() => setTextes(false)}
      >
        {textes ? (
          <FormulaireScene
            scene={{ titre: reponse.brouillon.titre, contenu: reponse.brouillon.scenario }}
            libelleValider={t.appliquer}
            onValider={(valeur) => {
              setReponse((r) => ({
                ...r,
                brouillon: { ...r.brouillon, titre: valeur.titre, scenario: valeur.contenu },
              }))
              setTextes(false)
            }}
            onAnnuler={() => setTextes(false)}
          />
        ) : null}
      </DialogueEdition>

      <DialogueConfirmation
        ouvert={quitter}
        titre={t.quitter.titre}
        message={t.quitter.message}
        libelleConfirmer={t.quitter.confirmer}
        libelleAnnuler={t.quitter.rester}
        onConfirmer={onFermer}
        onAnnuler={() => setQuitter(false)}
      />
    </div>
  )
}
