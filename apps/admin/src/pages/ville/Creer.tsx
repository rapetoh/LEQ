import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { ReponseDicteeScene } from '@leq/domaine'

import { useSession } from '../../auth/sessionContext'
import { DialogueConfirmation } from '../../composants/Dialogue'
import { SaisieDictee } from '../../composants/dictee/SaisieDictee'
import { Echec, Squelette } from '../../composants/Etats'
import { Icone } from '../../composants/Icone'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  chargerActivites,
  chargerLieux,
  chargerPersonnages,
  clesVille,
  dicterScene,
  publierScene,
} from '../../services/ville'
import { ChoixActivite, SceneLue } from './SceneLue'
import styles from './Ville.module.css'

const t = fr.ville.creer

type Publiee = { id: string; titre: string; lieu: string; activite: string }

/**
 * Rebecca's creator (docs/VILLE.md): she says the scene she wants, sees it in its decor and read
 * step by step, answers what only she can decide, corrects by voice, and publishes. Nothing is
 * saved before « Publier la scène ».
 */
export function Creer() {
  const lieux = useQuery({ queryKey: clesVille.lieux, queryFn: chargerLieux })
  const activites = useQuery({ queryKey: clesVille.activites, queryFn: chargerActivites })
  const personnages = useQuery({ queryKey: clesVille.personnages, queryFn: chargerPersonnages })
  const [parametres] = useSearchParams()
  const [reponse, setReponse] = useState<ReponseDicteeScene | null>(null)
  // « Créer sa première scène » on a new game opens here with the game chosen (`?activite=`).
  const [activite, setActivite] = useState(() => parametres.get('activite') ?? '')
  // A new answer box after each update, so what she said last is not left in it.
  const [tour, setTour] = useState(0)
  const [publiee, setPubliee] = useState<Publiee | null>(null)
  const [abandon, setAbandon] = useState(false)
  const id = useId()
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()

  const chargement = lieux.isPending || activites.isPending || personnages.isPending
  const erreur = lieux.error ?? activites.error ?? personnages.error
  const listeLieux = lieux.data ?? []
  const listeActivites = activites.data ?? []
  // A game the city does not have (an old link, a deleted game) leaves the choice to her words.
  const choisie = listeActivites.some((a) => a.cle === activite) ? activite : ''

  function recommencer() {
    setAbandon(false)
    setReponse(null)
    setPubliee(null)
    setActivite('')
    setTour((n) => n + 1)
  }

  const publication = useMutation({
    mutationFn: (brouillon: ReponseDicteeScene['brouillon']) => {
      const act = listeActivites.find((a) => a.cle === brouillon.activite)
      if (!act) throw new Error('Unknown activity')
      return publierScene({ brouillon, activiteId: act.id, creePar: session?.user.id ?? null })
    },
    onSuccess: (scene, brouillon) => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.scenes })
      const act = listeActivites.find((a) => a.cle === brouillon.activite)
      setPubliee({
        id: scene.id,
        titre: brouillon.titre,
        lieu: listeLieux.find((l) => l.cle === act?.lieu)?.nom ?? '',
        activite: act?.titre ?? '',
      })
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreurPublication, details: erreur.message }),
  })

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
        </div>
      </header>

      {chargement ? (
        <Squelette lignes={4} />
      ) : erreur ? (
        <Echec titre={t.erreurChargement} detail={erreur.message} />
      ) : publiee ? (
        <div className={styles.succes} role="status">
          <span className="vide-marque" aria-hidden="true">
            <Icone nom="coche" taille={20} />
          </span>
          <h2>{t.publiee(publiee.titre)}</h2>
          <p>{fr.ville.lieuActivite(publiee.lieu, publiee.activite)}</p>
          <div className={styles.succesActions}>
            <button type="button" className="bouton bouton-principal" onClick={recommencer}>
              {t.autre}
            </button>
            <Link to={`/ville/scenes?scene=${publiee.id}`} className="bouton bouton-secondaire">
              {t.voirScene}
            </Link>
          </div>
        </div>
      ) : reponse === null ? (
        <div className={`carte ${styles.saisie}`}>
          <p className={styles.intro}>{t.intro}</p>
          <div className={styles.choix}>
            <ChoixActivite
              id={`${id}-activite`}
              valeur={choisie}
              libre
              lieux={listeLieux}
              activites={listeActivites}
              onChange={setActivite}
            />
          </div>
          <SaisieDictee
            key={tour}
            intro=""
            exemple={t.exemple}
            libelleProposer={t.proposer}
            attente={t.attente}
            erreur={t.erreurPreparation}
            envoyer={(entree) =>
              dicterScene(entree, { brouillon: null, activite: choisie || null })
            }
            onResultat={(r) => {
              setReponse(r)
              setActivite(r.brouillon.activite)
            }}
          />
        </div>
      ) : (
        <SceneLue
          reponse={reponse}
          tour={tour}
          lieux={listeLieux}
          activites={listeActivites}
          personnages={personnages.data ?? []}
          activite={activite}
          onActivite={setActivite}
          onMiseAJour={(r) => {
            // Everything she said, in order: the transcript keeps the whole conversation.
            setReponse({ ...r, texte: [reponse.texte, r.texte].filter(Boolean).join('\n') })
            setActivite(r.brouillon.activite)
            setTour((n) => n + 1)
          }}
          pied={({ bloquee, activite: act }) => (
            <>
              <button
                type="button"
                className="bouton bouton-principal"
                disabled={bloquee || !act || publication.isPending}
                onClick={() => publication.mutate(reponse.brouillon)}
              >
                {t.publier}
              </button>
              <button
                type="button"
                className="bouton bouton-discret"
                onClick={() => setAbandon(true)}
              >
                {fr.dictee.recommencer}
              </button>
            </>
          )}
        />
      )}

      <DialogueConfirmation
        ouvert={abandon}
        titre={t.abandon.titre}
        message={t.abandon.message}
        libelleConfirmer={fr.dictee.recommencer}
        libelleAnnuler={t.abandon.garder}
        onConfirmer={recommencer}
        onAnnuler={() => setAbandon(false)}
      />
    </div>
  )
}
