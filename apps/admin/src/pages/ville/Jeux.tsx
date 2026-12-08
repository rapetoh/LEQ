import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import {
  COMPETENCES_VILLE,
  estParlee,
  LONGUEURS_ACTIVITE,
  MECANIQUES,
  type Activite,
  type Lieu,
  type Mecanique,
} from '@leq/domaine'

import { DialogueEdition } from '../../composants/DialogueEdition'
import { Chevron, Ouvrir } from '../../composants/LigneOuvrable'
import { DicteeFormulaire } from '../../composants/dictee/DicteeFormulaire'
import { Incompris } from '../../composants/dictee/SaisieDictee'
import { BarreOutils, Echec, Squelette, Vide } from '../../composants/Etats'
import { VignetteLieu } from '../../composants/ville/VignetteLieu'
import { Icone } from '../../composants/Icone'
import { Interrupteur } from '../../composants/Interrupteur'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  avecFiche,
  avecLieu,
  basculerCompetence,
  ficheDepuisSaisie,
  ficheEnCours,
  grouperJeux,
  saisieDepuisActivite,
  saisieVierge,
  scenesDe,
  validerActivite,
  type ErreurActivite,
  type NombreScenes,
  type SaisieActivite,
  type ValeurActivite,
} from '../../modele/activites'
import {
  chargerActivites,
  chargerLieux,
  chargerNombresScenes,
  clesVille,
  creerActivite,
  dicterActivite,
  modifierActivite,
} from '../../services/ville'
import { Champ, Nombre } from '../banques/FormulaireDefi'
import { ChampTexte } from './ChampTexte'
import { messageErreur } from './erreurs'
import styles from './Ville.module.css'

const t = fr.ville.jeux

/** The dialog: a new game (in a place when it was opened from one), or one being changed. */
type Edition = { genre: 'nouveau'; lieu: string } | { genre: 'modifier'; id: string }

const PARLEES = MECANIQUES.filter(estParlee)
const SILENCIEUSES = MECANIQUES.filter((m) => !estParlee(m))

/**
 * The games of the city, by place: what each is, what it trains, how many scenes it has and
 * whether it is live. A new game is created here, by voice or by hand, before its first scene.
 */
export function Jeux() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const activites = useQuery({ queryKey: clesVille.activites, queryFn: chargerActivites })
  const lieux = useQuery({ queryKey: clesVille.lieux, queryFn: chargerLieux })
  const nombres = useQuery({ queryKey: clesVille.nombresScenes, queryFn: chargerNombresScenes })
  const [recherche, setRecherche] = useState('')
  // Each place folds to one line, as on the scenes; a search opens every place it keeps.
  const [ouverts, setOuverts] = useState<ReadonlySet<string>>(() => new Set())
  const [edition, setEdition] = useState<Edition | null>(null)
  const [cree, setCree] = useState<Activite | null>(null)

  const liste = activites.data ?? []
  const listeLieux = lieux.data ?? []
  const filtreActif = recherche.trim() !== ''
  const groupes = grouperJeux(liste, listeLieux, recherche)
  const visibles = groupes.reduce((n, g) => n + g.jeux.length, 0)
  const enEdition =
    edition?.genre === 'modifier' ? (liste.find((a) => a.id === edition.id) ?? null) : null

  const basculerLieu = (cle: string) =>
    setOuverts((avant) => {
      const apres = new Set(avant)
      if (apres.has(cle)) apres.delete(cle)
      else apres.add(cle)
      return apres
    })
  const fermer = () => {
    setEdition(null)
    setCree(null)
  }

  const creation = useMutation({
    mutationFn: creerActivite,
    onSuccess: (activite) => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.activites })
      setOuverts((avant) => new Set([...avant, activite.lieu]))
      setCree(activite)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreurCreation, details: erreur.message }),
  })

  const modification = useMutation({
    mutationFn: modifierActivite,
    onSuccess: () => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.activites })
      notifier({ type: 'succes', message: t.enregistre })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message }),
  })

  const chargement = activites.isPending || lieux.isPending || nombres.isPending
  const erreur = activites.error ?? lieux.error ?? nombres.error
  const nouveau = (lieu = '') => setEdition({ genre: 'nouveau', lieu })

  const titreDialogue = edition?.genre === 'modifier' ? t.modifierTitre : t.nouveau
  const lieuDe = (cle: string) => listeLieux.find((l) => l.cle === cle) ?? null

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
        </div>
        <button type="button" className="bouton bouton-principal" onClick={() => nouveau()}>
          {t.nouveau}
        </button>
      </header>

      {chargement ? (
        <Squelette lignes={8} />
      ) : erreur ? (
        <Echec
          titre={t.erreurChargement}
          detail={erreur.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => {
                void activites.refetch()
                void lieux.refetch()
                void nombres.refetch()
              }}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : liste.length === 0 ? (
        <Vide
          icone="villeJeux"
          titre={t.vide}
          action={
            <button type="button" className="bouton bouton-principal" onClick={() => nouveau()}>
              {t.nouveau}
            </button>
          }
        />
      ) : (
        <>
          <BarreOutils
            recherche={recherche}
            onRecherche={setRecherche}
            placeholder={t.rechercher}
            compte={t.nombre(visibles)}
          />
          {groupes.length === 0 ? (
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
                        <span className={styles.groupeCompte}>
                          {t.nombreLieu(groupe.jeux.length)}
                        </span>
                        <span className={styles.chevron} data-ouvert={ouvert} aria-hidden="true" />
                      </button>
                    </h2>
                    {ouvert ? (
                      <div className={`carte ${styles.listeCarte}`}>
                        {groupe.jeux.length === 0 ? (
                          <div className={styles.lieuVide}>
                            <p>{t.videLieu}</p>
                            <button
                              type="button"
                              className="bouton bouton-secondaire"
                              onClick={() => nouveau(groupe.cle)}
                            >
                              {t.nouveauIci}
                            </button>
                          </div>
                        ) : (
                          groupe.jeux.map((activite) => (
                            <LigneJeu
                              key={activite.id}
                              activite={activite}
                              scenes={scenesDe(nombres.data ?? new Map(), activite.id)}
                              onModifier={() => setEdition({ genre: 'modifier', id: activite.id })}
                            />
                          ))
                        )}
                      </div>
                    ) : null}
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}

      <DialogueEdition
        ouvert={edition !== null && (edition.genre === 'nouveau' || enEdition !== null)}
        titre={titreDialogue}
        description={enEdition?.titre}
        onFermer={fermer}
      >
        {cree ? (
          <JeuCree activite={cree} lieu={lieuDe(cree.lieu)} onFermer={fermer} />
        ) : edition?.genre === 'nouveau' ? (
          <FormulaireJeu
            key={`nouveau-${edition.lieu}`}
            activite={null}
            lieuDepart={edition.lieu}
            scenes={{ publiques: 0, total: 0 }}
            lieux={listeLieux}
            activites={liste}
            enregistrement={creation.isPending}
            onEnregistrer={(valeur) => creation.mutate(valeur)}
            onAnnuler={fermer}
          />
        ) : enEdition ? (
          <FormulaireJeu
            key={enEdition.id}
            activite={enEdition}
            lieuDepart={enEdition.lieu}
            scenes={scenesDe(nombres.data ?? new Map(), enEdition.id)}
            lieux={listeLieux}
            activites={liste}
            enregistrement={modification.isPending}
            onEnregistrer={(valeur) => {
              // A game with scenes keeps its type: every scene is written for it.
              const { mecanique, ...reste } = valeur
              const fixe = scenesDe(nombres.data ?? new Map(), enEdition.id).total > 0
              modification.mutate({
                id: enEdition.id,
                valeur: fixe ? reste : { ...reste, mecanique },
              })
            }}
            onAnnuler={fermer}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function LigneJeu({
  activite,
  scenes,
  onModifier,
}: {
  activite: Activite
  scenes: NombreScenes
  onModifier: () => void
}) {
  const nom = fr.ville.mecaniques[activite.mecanique]
  return (
    <div
      className={`${styles.ligne} ${styles.ligneJeu} ligne-ouvrable ${activite.actif ? '' : styles.ligneInactive}`}
    >
      <span className={styles.ordre}>{activite.ordre}</span>
      <div className={styles.ligneTexte}>
        <Ouvrir className={styles.ligneTitre} onClick={onModifier}>
          {activite.titre}
        </Ouvrir>
        <p className={styles.ligneDetail}>{activite.description}</p>
        {activite.competences.length > 0 ? (
          <p className={styles.meta}>{fr.ville.liste(activite.competences)}</p>
        ) : null}
      </div>
      <div className={styles.badges}>
        {/* « Le ton juste » of type « Le ton juste » says its type once, in its title. */}
        {nom === activite.titre ? null : <span className={styles.pastille}>{nom}</span>}
        {scenes.publiques === 0 ? (
          <span className={`${styles.badge} ${styles.etatProvisoire}`}>{t.scenes(0)}</span>
        ) : (
          <span className={styles.compteScenes}>{t.scenes(scenes.publiques)}</span>
        )}
        {activite.actif ? null : (
          <span className={`${styles.badge} ${styles.etatHors}`}>{fr.ville.horsLigne}</span>
        )}
      </div>
      <div className={styles.actionsLigne}>
        {scenes.publiques === 0 ? (
          <Link
            to={`/ville/creer?activite=${encodeURIComponent(activite.cle)}`}
            className="bouton bouton-secondaire"
          >
            {t.creerScene}
          </Link>
        ) : null}
        <Chevron />
      </div>
    </div>
  )
}

/** The game just created, and the way to its first scene. */
function JeuCree({
  activite,
  lieu,
  onFermer,
}: {
  activite: Activite
  lieu: Lieu | null
  onFermer: () => void
}) {
  return (
    <div className={styles.jeuCree} role="status">
      <span className="vide-marque" aria-hidden="true">
        <Icone nom="coche" taille={20} />
      </span>
      <h3>{t.cree(activite.titre)}</h3>
      <p>
        {fr.ville.lieuActivite(lieu?.nom ?? activite.lieu, fr.ville.mecaniques[activite.mecanique])}
      </p>
      <div className={styles.succesActions}>
        <Link
          to={`/ville/creer?activite=${encodeURIComponent(activite.cle)}`}
          className="bouton bouton-principal"
        >
          {t.premiereScene}
        </Link>
        <button type="button" className="bouton bouton-discret" onClick={onFermer}>
          {fr.commun.fermer}
        </button>
      </div>
    </div>
  )
}

function FormulaireJeu({
  activite,
  lieuDepart,
  scenes,
  lieux,
  activites,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  /** Null for a new game. */
  activite: Activite | null
  lieuDepart: string
  scenes: NombreScenes
  lieux: readonly Lieu[]
  activites: readonly Activite[]
  enregistrement: boolean
  onEnregistrer: (valeur: ValeurActivite) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const c = t.champs
  const creation = activite === null
  const fixe = scenes.total > 0
  const [saisie, setSaisie] = useState<SaisieActivite>(() =>
    activite ? saisieDepuisActivite(activite) : saisieVierge(activites, lieuDepart),
  )
  const [erreurs, setErreurs] = useState<Partial<Record<keyof SaisieActivite, ErreurActivite>>>({})
  const [incompris, setIncompris] = useState<readonly string[]>([])
  // The game as the form holds it, what her next words change; none yet on a blank form.
  const actuelle = activite ? ficheDepuisSaisie(saisie, activite) : ficheEnCours(saisie)

  function oublierErreur(champ: keyof SaisieActivite) {
    setErreurs((courantes) => {
      if (!(champ in courantes)) return courantes
      const reste = { ...courantes }
      delete reste[champ]
      return reste
    })
  }
  function changer<K extends keyof SaisieActivite>(champ: K, valeur: SaisieActivite[K]) {
    setSaisie((s) => ({ ...s, [champ]: valeur }))
    oublierErreur(champ)
  }
  const erreur = (champ: keyof SaisieActivite): string | null => {
    const code = erreurs[champ]
    if (!code) return null
    switch (code) {
      case 'lieu':
        return t.erreurs.lieu
      case 'mecanique':
        return t.erreurs.mecanique
      case 'competences':
        return t.erreurs.competences
      case 'long':
        return messageErreur({
          code,
          max: champ === 'titre' ? LONGUEURS_ACTIVITE.titre : LONGUEURS_ACTIVITE.description,
        })
      default:
        return messageErreur({ code, max: null })
    }
  }

  return (
    <form
      className={styles.formulaire}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const resultat = validerActivite(
          saisie,
          lieux.map((l) => l.cle),
        )
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <div className={styles.dicteeFiche}>
        <DicteeFormulaire
          ouverte={creation}
          libelleOuvrir={actuelle ? fr.ville.fiche.ouvrir : t.dictee.ouvrir}
          libelleFermer={creation ? t.dictee.fermer : fr.ville.fiche.fermer}
          intro={actuelle ? fr.ville.fiche.intro : t.dictee.intro}
          exemple={actuelle ? t.dictee.exempleModifier : t.dictee.exemple}
          libelleProposer={actuelle ? t.dictee.mettreAJour : t.dictee.proposer}
          erreur={t.dictee.erreur}
          envoyer={(entree) =>
            dicterActivite(entree, { activite: actuelle, mecaniqueFixe: fixe && !creation })
          }
          onResultat={(r) => {
            setSaisie((s) => {
              const apres = avecFiche(s, r.activite, activites, creation)
              // A game with scenes keeps its place and its type: every scene is written for both.
              return fixe ? { ...apres, lieu: s.lieu, mecanique: s.mecanique } : apres
            })
            setErreurs({})
            setIncompris(r.incompris)
          }}
        />
        <Incompris titre={t.dictee.incompris} phrases={incompris} />
      </div>

      <div className={styles.deuxChamps}>
        <Champ id={`${id}-lieu`} libelle={c.lieu} erreur={erreur('lieu')}>
          <select
            id={`${id}-lieu`}
            className="champ"
            value={saisie.lieu}
            disabled={fixe && !creation}
            aria-invalid={erreurs.lieu ? 'true' : undefined}
            onChange={(e) => {
              const lieu = e.target.value
              setSaisie((s) => avecLieu(s, lieu, activites, creation))
              oublierErreur('lieu')
            }}
          >
            <option value="" disabled>
              {c.choisirLieu}
            </option>
            {lieux.map((l) => (
              <option key={l.cle} value={l.cle}>
                {l.actif ? l.nom : c.lieuHorsLigne(l.nom)}
              </option>
            ))}
          </select>
        </Champ>
        <Champ
          id={`${id}-mecanique`}
          libelle={c.mecanique}
          erreur={erreur('mecanique')}
          {...(fixe && !creation ? { aide: c.mecaniqueFixe(scenes.total) } : {})}
        >
          <select
            id={`${id}-mecanique`}
            className="champ"
            value={saisie.mecanique}
            disabled={fixe && !creation}
            aria-invalid={erreurs.mecanique ? 'true' : undefined}
            onChange={(e) => changer('mecanique', e.target.value as Mecanique)}
          >
            <option value="" disabled>
              {c.choisirMecanique}
            </option>
            <optgroup label={c.aVoixHaute}>
              {PARLEES.map((m) => (
                <option key={m} value={m}>
                  {fr.ville.mecaniques[m]}
                </option>
              ))}
            </optgroup>
            <optgroup label={fr.ville.sansParler}>
              {SILENCIEUSES.map((m) => (
                <option key={m} value={m}>
                  {fr.ville.mecaniques[m]}
                </option>
              ))}
            </optgroup>
          </select>
        </Champ>
      </div>

      <ChampTexte
        id={`${id}-titre`}
        libelle={c.titre}
        valeur={saisie.titre}
        max={LONGUEURS_ACTIVITE.titre}
        erreur={erreur('titre')}
        onChange={(v) => changer('titre', v)}
      />
      <ChampTexte
        id={`${id}-description`}
        libelle={c.description}
        valeur={saisie.description}
        max={LONGUEURS_ACTIVITE.description}
        lignes={2}
        erreur={erreur('description')}
        onChange={(v) => changer('description', v)}
      />

      <fieldset
        className={styles.competences}
        aria-describedby={erreurs.competences ? `${id}-competences-erreur` : undefined}
      >
        <legend className="etiquette">{c.competences}</legend>
        <div className={styles.competencesGrille}>
          {COMPETENCES_VILLE.map((competence) => (
            <label key={competence} className={styles.competence}>
              <input
                type="checkbox"
                checked={saisie.competences.includes(competence)}
                onChange={() =>
                  changer('competences', basculerCompetence(saisie.competences, competence))
                }
              />
              {competence}
            </label>
          ))}
        </div>
        {erreurs.competences ? (
          <p id={`${id}-competences-erreur`} className="erreur-champ">
            {erreur('competences')}
          </p>
        ) : null}
      </fieldset>

      <div className={styles.deuxChamps}>
        <Champ id={`${id}-ordre`} libelle={c.ordre} erreur={erreur('ordre')}>
          <Nombre
            id={`${id}-ordre`}
            valeur={saisie.ordre}
            invalide={Boolean(erreurs.ordre)}
            onChange={(v) => changer('ordre', v)}
          />
        </Champ>
        <div className={styles.interrupteur}>
          <Interrupteur
            id={`${id}-actif`}
            actif={saisie.actif}
            libelle={c.actif}
            onChange={(v) => changer('actif', v)}
          />
          <div>
            <label htmlFor={`${id}-actif`} className="etiquette">
              {c.actif}
            </label>
            <p className={styles.compteur}>{c.actifAide}</p>
          </div>
        </div>
      </div>

      <div className={styles.pied}>
        <button type="submit" className="bouton bouton-principal" disabled={enregistrement}>
          {creation ? t.creer : fr.commun.enregistrer}
        </button>
        <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
          {fr.commun.annuler}
        </button>
      </div>
    </form>
  )
}
