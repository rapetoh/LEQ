import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { estParlee, type Activite, type ScenarioRow } from '@leq/domaine'

import { BarreOutils, Echec, Squelette, Vide } from '../../composants/Etats'
import { VignetteLieu } from '../../composants/ville/VignetteLieu'
import { Chevron, Ouvrir } from '../../composants/LigneOuvrable'
import { Interrupteur } from '../../composants/Interrupteur'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  etatScene,
  etatsPresents,
  filtrerScenes,
  grouperScenes,
  trierScenes,
  type EtatScene,
  type FiltreScenes,
} from '../../modele/ville'
import {
  chargerActivites,
  chargerLieux,
  chargerScenes,
  clesVille,
  modifierScene,
  type ModificationScene,
} from '../../services/ville'
import { SceneOuverte } from './SceneOuverte'
import styles from './Ville.module.css'

const t = fr.ville.scenes

const CLASSES_ETAT: Record<EtatScene, string | undefined> = {
  provisoire: styles.etatProvisoire,
  validee: styles.etatValidee,
  rebecca: styles.etatRebecca,
  generateur: styles.etatGenerateur,
}

const formatDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })

/**
 * Every scene people can play, by place and activity: whether it is live, whether Rebecca has
 * reviewed it, and the scene itself to read and correct (`?scene=` opens one).
 */
export function Scenes() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const scenes = useQuery({ queryKey: clesVille.scenes, queryFn: chargerScenes })
  const activites = useQuery({ queryKey: clesVille.activites, queryFn: chargerActivites })
  const lieux = useQuery({ queryKey: clesVille.lieux, queryFn: chargerLieux })
  const [filtre, setFiltre] = useState<FiltreScenes>({
    lieu: '',
    activite: '',
    recherche: '',
    etat: '',
  })
  // Each place folds to one line: 529 scenes open at once made a page forty thousand pixels long.
  // A filter or a search opens every place it keeps.
  const [ouverts, setOuverts] = useState<ReadonlySet<string>>(() => new Set())
  const filtreActif =
    filtre.lieu !== '' ||
    filtre.activite !== '' ||
    filtre.recherche.trim() !== '' ||
    filtre.etat !== ''
  const basculerLieu = (cle: string) =>
    setOuverts((avant) => {
      const apres = new Set(avant)
      if (apres.has(cle)) apres.delete(cle)
      else apres.add(cle)
      return apres
    })
  const [parametres, setParametres] = useSearchParams()
  const ouverte = parametres.get('scene')
  const id = useId()

  const listeActivites = activites.data ?? []
  const listeLieux = lieux.data ?? []
  const ordreLieux = new Map(listeLieux.map((l) => [l.cle, l.ordre]))
  const toutes = trierScenes(scenes.data ?? [], listeActivites, ordreLieux)
  const etats = etatsPresents(toutes)
  // A state every scene shares is said once, in the count; a badge only tells scenes apart.
  const marquer = etats.length > 1
  const visibles = filtrerScenes(toutes, listeActivites, filtre)
  const aRelire = visibles.filter((s) => etatScene(s) === 'provisoire').length
  const groupes = grouperScenes(visibles, listeActivites, listeLieux)
  const activitesDuLieu = listeActivites.filter((a) => filtre.lieu === '' || a.lieu === filtre.lieu)
  const nomsLieux = new Map(listeLieux.map((l) => [l.cle, l.nom]))
  const enVue = ouverte ? (toutes.find((s) => s.id === ouverte) ?? null) : null

  // Opening a scene starts at the top of its page, and the list comes back where it was left.
  const position = useRef(0)
  useEffect(() => {
    window.scrollTo(0, ouverte ? 0 : position.current)
  }, [ouverte])

  const libelleDe = (activite: Activite) =>
    fr.ville.lieuActivite(nomsLieux.get(activite.lieu) ?? activite.lieu, activite.titre)

  const ouvrir = (scene: ScenarioRow) => {
    position.current = window.scrollY
    setParametres({ scene: scene.id })
  }
  const fermer = () => setParametres({})

  const bascule = useMutation({
    mutationFn: modifierScene,
    onMutate: async (modification: ModificationScene) => {
      await clientRequetes.cancelQueries({ queryKey: clesVille.scenes })
      const precedent = clientRequetes.getQueryData<ScenarioRow[]>(clesVille.scenes)
      clientRequetes.setQueryData<ScenarioRow[]>(clesVille.scenes, (lignes) =>
        lignes?.map((s) =>
          s.id === modification.id ? { ...s, actif: modification.valeur.actif ?? s.actif } : s,
        ),
      )
      return { precedent }
    },
    onError: (erreur: Error, _modification, contexte) => {
      if (contexte?.precedent) clientRequetes.setQueryData(clesVille.scenes, contexte.precedent)
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message })
    },
    onSuccess: (_rien, modification) =>
      notifier({
        type: 'succes',
        message: modification.valeur.actif ? t.enLigne : t.horsLigneFait,
      }),
    onSettled: () => void clientRequetes.invalidateQueries({ queryKey: clesVille.scenes }),
  })

  const chargement = scenes.isPending || activites.isPending || lieux.isPending
  const erreur = scenes.error ?? activites.error ?? lieux.error

  if (ouverte && !chargement && !erreur) {
    return enVue ? (
      <SceneOuverte
        key={enVue.id}
        scene={enVue}
        lieux={listeLieux}
        activites={listeActivites}
        onFermer={fermer}
      />
    ) : (
      <div className="page">
        <Vide
          icone="chercher"
          titre={t.introuvable}
          action={
            <button type="button" className="bouton bouton-secondaire" onClick={fermer}>
              {t.retour}
            </button>
          }
        />
      </div>
    )
  }

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
        </div>
        <Link to="/ville/creer" className="bouton bouton-principal">
          {t.creer}
        </Link>
      </header>

      {chargement ? (
        <Squelette lignes={8} />
      ) : erreur ? (
        <Echec titre={t.erreurChargement} detail={erreur.message} />
      ) : toutes.length === 0 ? (
        <Vide
          icone="villeScenes"
          titre={t.vide}
          action={
            <Link to="/ville/creer" className="bouton bouton-principal">
              {t.creer}
            </Link>
          }
        />
      ) : (
        <>
          <BarreOutils
            recherche={filtre.recherche}
            onRecherche={(recherche) => setFiltre((f) => ({ ...f, recherche }))}
            placeholder={t.rechercher}
            compte={t.nombre(visibles.length, aRelire)}
          >
            <div className={styles.filtres}>
              <label htmlFor={`${id}-lieu`} className="visuellement-cache">
                {t.lieu}
              </label>
              <select
                id={`${id}-lieu`}
                className="champ"
                value={filtre.lieu}
                onChange={(e) => setFiltre((f) => ({ ...f, lieu: e.target.value, activite: '' }))}
              >
                <option value="">{t.tousLieux}</option>
                {listeLieux.map((l) => (
                  <option key={l.cle} value={l.cle}>
                    {l.nom}
                  </option>
                ))}
              </select>
              <label htmlFor={`${id}-activite`} className="visuellement-cache">
                {t.activite}
              </label>
              <select
                id={`${id}-activite`}
                className="champ"
                value={filtre.activite}
                onChange={(e) => setFiltre((f) => ({ ...f, activite: e.target.value }))}
              >
                <option value="">{t.toutesActivites}</option>
                {activitesDuLieu.map((a) => (
                  <option key={a.cle} value={a.cle}>
                    {filtre.lieu === '' ? libelleDe(a) : a.titre}
                  </option>
                ))}
              </select>
              {marquer ? (
                <>
                  <label htmlFor={`${id}-etat`} className="visuellement-cache">
                    {t.etat}
                  </label>
                  <select
                    id={`${id}-etat`}
                    className="champ"
                    value={filtre.etat ?? ''}
                    onChange={(e) =>
                      setFiltre((f) => ({ ...f, etat: e.target.value as EtatScene | '' }))
                    }
                  >
                    <option value="">{t.tousEtats}</option>
                    {etats.map((etat) => (
                      <option key={etat} value={etat}>
                        {t.filtreEtats[etat]}
                      </option>
                    ))}
                  </select>
                </>
              ) : null}
            </div>
          </BarreOutils>

          {visibles.length === 0 ? (
            <Vide
              icone="chercher"
              titre={fr.etats.aucunResultat}
              texte={fr.etats.aucunResultatTexte}
            />
          ) : (
            <div className={styles.groupes}>
              {groupes.map((groupe) => {
                const ouvert = filtreActif || ouverts.has(groupe.cle)
                return (
                  <section key={groupe.cle} className={styles.groupeLieu}>
                    <h2 className={styles.groupeTitre}>
                      <button
                        type="button"
                        className={`carte ${styles.groupeEntete}`}
                        aria-expanded={ouvert}
                        disabled={filtreActif}
                        onClick={() => basculerLieu(groupe.cle)}
                      >
                        <VignetteLieu cle={groupe.lieu?.cle} taille={44} />
                        <span className={styles.groupeNom}>{groupe.lieu?.nom ?? t.sansLieu}</span>
                        {groupe.lieu && !groupe.lieu.actif ? (
                          <span className={`${styles.badge} ${styles.etatHors}`}>
                            {fr.ville.horsLigne}
                          </span>
                        ) : null}
                        <span className={styles.groupeCompte}>{t.nombreLieu(groupe.total)}</span>
                        <span className={styles.chevron} data-ouvert={ouvert} aria-hidden="true" />
                      </button>
                    </h2>
                    {ouvert ? (
                      <div className={`carte ${styles.listeCarte}`}>
                        {groupe.activites.map((sous) => (
                          <div key={sous.cle} role="group" aria-label={sous.activite?.titre}>
                            <div className={styles.sousEntete}>
                              <h3>{sous.activite?.titre ?? t.sansActivite}</h3>
                              {sous.activite && !estParlee(sous.activite.mecanique) ? (
                                <span className={styles.pastille}>{fr.ville.sansParler}</span>
                              ) : null}
                              {sous.activite && !sous.activite.actif ? (
                                <span className={`${styles.badge} ${styles.etatHors}`}>
                                  {fr.ville.horsLigne}
                                </span>
                              ) : null}
                            </div>
                            {sous.scenes.map((scene) => (
                              <LigneScene
                                key={scene.id}
                                scene={scene}
                                marquer={marquer}
                                bascule={bascule.isPending && bascule.variables?.id === scene.id}
                                onOuvrir={() => ouvrir(scene)}
                                onBasculer={(actif) =>
                                  bascule.mutate({ id: scene.id, valeur: { actif } })
                                }
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function LigneScene({
  scene,
  marquer,
  bascule,
  onOuvrir,
  onBasculer,
}: {
  scene: ScenarioRow
  marquer: boolean
  bascule: boolean
  onOuvrir: () => void
  onBasculer: (actif: boolean) => void
}) {
  const etat = etatScene(scene)
  const aVenir = scene.publie_le !== null && new Date(scene.publie_le) > new Date()
  const badge = marquer && etat !== 'provisoire'
  return (
    <div
      className={`${styles.ligne} ${styles.ligneScene} ligne-ouvrable ${scene.actif ? '' : styles.ligneInactive}`}
    >
      <div className={styles.ligneTexte}>
        <Ouvrir className={styles.ligneTitre} onClick={onOuvrir}>
          {scene.titre}
        </Ouvrir>
        <p className={styles.ligneDetail}>{scene.contenu.accroche}</p>
      </div>
      <div className={styles.badges}>
        {badge ? (
          <span className={`${styles.badge} ${CLASSES_ETAT[etat] ?? ''}`}>{t.etats[etat]}</span>
        ) : null}
        {aVenir && scene.publie_le ? (
          <span className={`${styles.badge} ${styles.etatHors}`}>
            {fr.ville.enLigneLe(formatDate.format(new Date(scene.publie_le)))}
          </span>
        ) : null}
      </div>
      <Interrupteur
        actif={scene.actif}
        libelle={t.basculer(scene.titre)}
        disabled={bascule}
        onChange={onBasculer}
      />
      <Chevron />
    </div>
  )
}
