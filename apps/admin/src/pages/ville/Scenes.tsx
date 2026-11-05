import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { LONGUEURS_SCENARIO, type Activite, type ScenarioRow } from '@leq/domaine'

import { DialogueEdition } from '../../composants/DialogueEdition'
import { BarreOutils, Echec, Squelette, Vide } from '../../composants/Etats'
import { Interrupteur } from '../../composants/Interrupteur'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  etatScene,
  filtrerScenes,
  saisieDepuisScene,
  trierScenes,
  validerSaisieScene,
  type ErreursScene,
  type EtatScene,
  type FiltreScenes,
  type SaisieScene,
  type TexteEtape,
} from '../../modele/ville'
import {
  chargerActivites,
  chargerLieux,
  chargerScenes,
  clesVille,
  modifierScene,
  type ModificationScene,
} from '../../services/ville'
import { ChampTexte } from './ChampTexte'
import { messageErreur } from './erreurs'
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
 * Every scene people can play, by place and activity: where it comes from, whether it is live,
 * and its texts to correct. Saving checks the scene against the contract before writing it.
 */
export function Scenes() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const scenes = useQuery({ queryKey: clesVille.scenes, queryFn: chargerScenes })
  const activites = useQuery({ queryKey: clesVille.activites, queryFn: chargerActivites })
  const lieux = useQuery({ queryKey: clesVille.lieux, queryFn: chargerLieux })
  const [filtre, setFiltre] = useState<FiltreScenes>({ lieu: '', activite: '', recherche: '' })
  const [edition, setEdition] = useState<string | null>(null)
  const id = useId()

  const listeActivites = activites.data ?? []
  const listeLieux = lieux.data ?? []
  const parId = new Map(listeActivites.map((a) => [a.id, a]))
  const nomsLieux = new Map(listeLieux.map((l) => [l.cle, l.nom]))
  const ordreLieux = new Map(listeLieux.map((l) => [l.cle, l.ordre]))
  const toutes = trierScenes(scenes.data ?? [], listeActivites, ordreLieux)
  const visibles = filtrerScenes(toutes, listeActivites, filtre)
  const enEdition = toutes.find((s) => s.id === edition) ?? null
  const activitesDuLieu = listeActivites.filter((a) => filtre.lieu === '' || a.lieu === filtre.lieu)

  const libelleDe = (activite: Activite | undefined) =>
    activite
      ? fr.ville.lieuActivite(nomsLieux.get(activite.lieu) ?? activite.lieu, activite.titre)
      : ''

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

  const modification = useMutation({
    mutationFn: modifierScene,
    onSuccess: () => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.scenes })
      notifier({ type: 'succes', message: t.enregistre })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message }),
  })

  const chargement = scenes.isPending || activites.isPending || lieux.isPending
  const erreur = scenes.error ?? activites.error ?? lieux.error

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
          <p>{t.intro}</p>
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
          marque="✦"
          titre={t.vide}
          texte={t.videTexte}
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
            compte={t.nombre(visibles.length)}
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
            </div>
          </BarreOutils>

          {visibles.length === 0 ? (
            <Vide marque="⌕" titre={fr.etats.aucunResultat} texte={fr.etats.aucunResultatTexte} />
          ) : (
            <div className={`carte ${styles.listeCarte}`}>
              {visibles.map((scene) => {
                const etat = etatScene(scene)
                const aVenir = scene.publie_le !== null && new Date(scene.publie_le) > new Date()
                return (
                  <div
                    key={scene.id}
                    className={`${styles.ligne} ${scene.actif ? '' : styles.ligneInactive}`}
                  >
                    <div>
                      <button
                        type="button"
                        className={styles.ligneTitre}
                        onClick={() => setEdition(scene.id)}
                      >
                        {scene.titre}
                      </button>
                      <p className={styles.ligneDetail}>{scene.contenu.accroche}</p>
                      <p className={styles.meta}>{libelleDe(parId.get(scene.activite_id))}</p>
                    </div>
                    <div className={styles.badges}>
                      <span className={`${styles.badge} ${CLASSES_ETAT[etat] ?? ''}`}>
                        {fr.ville.origines[etat]}
                      </span>
                      {aVenir && scene.publie_le ? (
                        <span className={`${styles.badge} ${styles.etatHors}`}>
                          {fr.ville.enLigneLe(formatDate.format(new Date(scene.publie_le)))}
                        </span>
                      ) : null}
                    </div>
                    <Interrupteur
                      actif={scene.actif}
                      libelle={t.basculer(scene.titre)}
                      disabled={bascule.isPending && bascule.variables?.id === scene.id}
                      onChange={(actif) => bascule.mutate({ id: scene.id, valeur: { actif } })}
                    />
                    <button
                      type="button"
                      className="bouton bouton-secondaire"
                      onClick={() => setEdition(scene.id)}
                    >
                      {t.modifier}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      <DialogueEdition
        ouvert={enEdition !== null}
        titre={t.modifierTitre}
        description={libelleDe(enEdition ? parId.get(enEdition.activite_id) : undefined)}
        large
        onFermer={() => setEdition(null)}
      >
        {enEdition ? (
          <FormulaireScene
            key={enEdition.id}
            scene={enEdition}
            enregistrement={modification.isPending}
            onEnregistrer={(valeur) =>
              modification.mutate({ id: enEdition.id, valeur: { ...valeur, provisoire: false } })
            }
            onAnnuler={() => setEdition(null)}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function FormulaireScene({
  scene,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  scene: ScenarioRow
  enregistrement: boolean
  onEnregistrer: (valeur: { titre: string; contenu: ScenarioRow['contenu'] }) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [saisie, setSaisie] = useState<SaisieScene>(() => saisieDepuisScene(scene))
  const [erreurs, setErreurs] = useState<ErreursScene>({})
  const [invalide, setInvalide] = useState(false)
  const etapes = scene.contenu.etapes

  function changer(cle: string, modifier: (s: SaisieScene) => SaisieScene) {
    setSaisie(modifier)
    setInvalide(false)
    setErreurs((courantes) => {
      if (!(cle in courantes)) return courantes
      const reste = { ...courantes }
      delete reste[cle]
      return reste
    })
  }
  const changerEtape = (
    i: number,
    cle: string,
    modifier: (e: SaisieScene['etapes'][number]) => SaisieScene['etapes'][number],
  ) => changer(cle, (s) => ({ ...s, etapes: s.etapes.map((e, j) => (j === i ? modifier(e) : e)) }))

  return (
    <form
      className={styles.formulaire}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const resultat = validerSaisieScene(scene.contenu, saisie)
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          setInvalide(resultat.invalide)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <ChampTexte
        id={`${id}-titre`}
        libelle={fr.ville.champs.titre}
        valeur={saisie.titre}
        max={LONGUEURS_SCENARIO.titre}
        erreur={messageErreur(erreurs.titre)}
        onChange={(v) => changer('titre', (s) => ({ ...s, titre: v }))}
      />
      <ChampTexte
        id={`${id}-accroche`}
        libelle={fr.ville.champs.accroche}
        valeur={saisie.accroche}
        max={LONGUEURS_SCENARIO.accroche}
        lignes={2}
        erreur={messageErreur(erreurs.accroche)}
        onChange={(v) => changer('accroche', (s) => ({ ...s, accroche: v }))}
      />
      <ChampTexte
        id={`${id}-situation`}
        libelle={fr.ville.champs.situation}
        valeur={saisie.situation}
        max={LONGUEURS_SCENARIO.situation}
        lignes={4}
        erreur={messageErreur(erreurs.situation)}
        onChange={(v) => changer('situation', (s) => ({ ...s, situation: v }))}
      />

      {etapes.map((etape, i) => {
        const s = saisie.etapes[i]
        if (!s) return null
        const nom = fr.ville.mecaniques[etape.mecanique]
        return (
          <div key={i} className={styles.groupe} role="group" aria-labelledby={`${id}-${i}-etape`}>
            <h3 id={`${id}-${i}-etape`} className={styles.sousTitre}>
              {etapes.length > 1 ? fr.ville.etape(i + 1, nom) : nom}
            </h3>
            <ChampTexte
              id={`${id}-${i}-consigne`}
              libelle={fr.ville.champs.consigne}
              valeur={s.consigne}
              max={LONGUEURS_SCENARIO.consigne}
              lignes={2}
              erreur={messageErreur(erreurs[`etapes.${i}.consigne`])}
              onChange={(v) =>
                changerEtape(i, `etapes.${i}.consigne`, (e) => ({ ...e, consigne: v }))
              }
            />
            {s.conseil !== null ? (
              <ChampTexte
                id={`${id}-${i}-conseil`}
                libelle={fr.ville.champs.conseil}
                valeur={s.conseil}
                max={LONGUEURS_SCENARIO.conseil}
                lignes={2}
                erreur={messageErreur(erreurs[`etapes.${i}.conseil`])}
                onChange={(v) =>
                  changerEtape(i, `etapes.${i}.conseil`, (e) => ({ ...e, conseil: v }))
                }
              />
            ) : null}
            {s.textes.map((texte, j) => {
              const cle = `etapes.${i}.${texte.chemin}`
              return (
                <ChampTexte
                  key={texte.chemin}
                  id={`${id}-${i}-t${j}`}
                  libelle={libelleTexte(texte)}
                  valeur={texte.valeur}
                  max={texte.max}
                  lignes={2}
                  erreur={messageErreur(erreurs[cle])}
                  onChange={(v) =>
                    changerEtape(i, cle, (e) => ({
                      ...e,
                      textes: e.textes.map((x, k) => (k === j ? { ...x, valeur: v } : x)),
                    }))
                  }
                />
              )
            })}
          </div>
        )
      })}

      {invalide ? (
        <p className="erreur-champ" role="alert">
          {t.invalide}
        </p>
      ) : null}

      <div className={styles.pied}>
        <button type="submit" className="bouton bouton-principal" disabled={enregistrement}>
          {fr.commun.enregistrer}
        </button>
        <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
          {fr.commun.annuler}
        </button>
      </div>
    </form>
  )
}

/** The label of a text inside a step, with the item it belongs to. */
function libelleTexte(texte: TexteEtape): string {
  const [n = 1, k = 1] = texte.numeros
  switch (texte.genre) {
    case 'conseilQuestion':
      return t.conseilQuestion(n)
    case 'explicationPassage':
      return t.explicationPassage(n)
    case 'situationCarte':
      return t.situationCarte(n)
    case 'pourquoiCarte':
      return t.pourquoiCarte(n)
    case 'questionManche':
      return t.questionManche(n)
    case 'explicationVersion':
      return t.explicationVersion(n, k)
    case 'explicationManche':
      return t.explicationManche(n)
    case 'explicationElement':
      return t.explicationElement(n)
  }
}
