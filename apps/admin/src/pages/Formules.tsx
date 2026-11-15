import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { DialogueEdition } from '../composants/DialogueEdition'
import { Echec, Squelette, Vide } from '../composants/Etats'
import { Interrupteur } from '../composants/Interrupteur'
import { useNotifier } from '../composants/toastContext'
import { fr } from '../fr'
import type { Erreurs } from '../modele/defis'
import {
  cleDepuisNom,
  FORMULE_PAR_DEFAUT,
  prochainOrdreFormule,
  saisieDepuisFormule,
  saisieFormuleVierge,
  validerFormule,
  type FormuleDetail,
  type SaisieFormule,
} from '../modele/formules'
import {
  chargerFormules,
  cleRequeteFormules,
  creerFormule,
  modifierFormule,
} from '../services/formules'
import { useDrapeauxMenu } from '../services/drapeaux'
import { Champ, Nombre } from './banques/FormulaireDefi'
import styles from './banques/Banques.module.css'
import stylesFormules from './Formules.module.css'

/**
 * The tiers: what each one gives. A third one is a row here, never a release.
 *
 * With La Ville on, the défis are out of the app (Rebecca, 2026-10-24), so the number of défis a
 * day is neither shown nor asked; the column keeps its value for the day the switch goes off. The
 * spoken scenes a day take its place, and only exist with La Ville.
 */
export function Formules() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const formules = useQuery({ queryKey: cleRequeteFormules, queryFn: chargerFormules })
  const avecDefis = useDrapeauxMenu()['ville'] !== true
  const [edition, setEdition] = useState<string | null>(null)
  const enEdition = (formules.data ?? []).find((f) => f.cle === edition) ?? null

  const invalider = () => clientRequetes.invalidateQueries({ queryKey: cleRequeteFormules })
  const messageErreur = (erreur: Error) =>
    /duplicate|unique|23505/i.test(erreur.message) ? fr.formules.erreurDoublon : fr.formules.erreur

  const creation = useMutation({
    mutationFn: creerFormule,
    onSuccess: () => {
      void invalider()
      notifier({ type: 'succes', message: fr.formules.creee })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: messageErreur(erreur), details: erreur.message }),
  })
  const modification = useMutation({
    mutationFn: modifierFormule,
    onSuccess: () => {
      void invalider()
      notifier({ type: 'succes', message: fr.formules.enregistree })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: messageErreur(erreur), details: erreur.message }),
  })
  const enregistrement = creation.isPending || modification.isPending

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{fr.formules.titre}</h1>
          <p className={stylesFormules.intro}>{fr.formules.intro}</p>
        </div>
        <button
          type="button"
          className="bouton bouton-principal"
          disabled={edition === 'nouvelle'}
          onClick={() => setEdition('nouvelle')}
        >
          {fr.formules.creer}
        </button>
      </header>

      {formules.isPending ? (
        <Squelette lignes={2} />
      ) : formules.isError ? (
        <Echec
          titre={fr.formules.erreurChargement}
          detail={formules.error.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => void formules.refetch()}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : formules.data.length === 0 ? (
        <Vide marque="◆" titre={fr.formules.vide} />
      ) : (
        <div className={stylesFormules.grille}>
          {formules.data.map((formule) => (
            <Carte
              key={formule.cle}
              formule={formule}
              avecDefis={avecDefis}
              onModifier={() => setEdition(formule.cle)}
            />
          ))}
        </div>
      )}

      <DialogueEdition
        ouvert={edition !== null}
        titre={
          edition === 'nouvelle'
            ? fr.formules.nouvelle
            : fr.formules.modifierTitre(enEdition?.nom ?? '')
        }
        onFermer={() => setEdition(null)}
      >
        {edition === 'nouvelle' ? (
          <FormulaireFormule
            initiale={saisieFormuleVierge(prochainOrdreFormule(formules.data ?? []))}
            creation
            avecDefis={avecDefis}
            enregistrement={enregistrement}
            onEnregistrer={(valeur) => creation.mutate(valeur)}
            onAnnuler={() => setEdition(null)}
          />
        ) : enEdition ? (
          <FormulaireFormule
            initiale={saisieDepuisFormule(enEdition)}
            creation={false}
            avecDefis={avecDefis}
            enregistrement={enregistrement}
            onEnregistrer={({ cle, ...valeur }) => modification.mutate({ cle, valeur })}
            onAnnuler={() => setEdition(null)}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function Carte({
  formule,
  avecDefis,
  onModifier,
}: {
  formule: FormuleDetail
  avecDefis: boolean
  onModifier: () => void
}) {
  const f = fr.formules
  // A speaking time means nothing on a tier that gives no face-à-face.
  const droits: Array<[string, string]> = [
    ...(avecDefis
      ? [[f.droits.etapes, f.parJour(formule.etapes_par_jour)] as [string, string]]
      : [[f.droits.scenes, f.parJour(formule.scenes_parlees_par_jour)] as [string, string]]),
    [f.droits.debats, f.debats(formule.debats_par_mois)],
    ...(formule.debats_par_mois > 0
      ? [
          [f.droits.duree, f.duree(formule.duree_debat_s, formule.debats_par_mois)] as [
            string,
            string,
          ],
        ]
      : []),
  ]
  return (
    <article
      className={`carte ${stylesFormules.formule} ${formule.actif ? '' : stylesFormules.formuleInactive}`}
    >
      <div className={stylesFormules.tete}>
        <div className={stylesFormules.nomLigne}>
          <h2 className={stylesFormules.nom}>{formule.nom}</h2>
          {formule.actif ? null : (
            <span className={stylesFormules.badgeInactive}>{f.inactive}</span>
          )}
        </div>
        <button
          type="button"
          className="bouton bouton-secondaire"
          aria-label={f.modifierTitre(formule.nom)}
          onClick={onModifier}
        >
          {f.modifier}
        </button>
      </div>
      <dl className={stylesFormules.droits}>
        {droits.map(([libelle, valeur]) => (
          <div key={libelle} className={stylesFormules.droit}>
            <dt>{libelle}</dt>
            <dd>{valeur}</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}

function FormulaireFormule({
  initiale,
  creation,
  avecDefis,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  initiale: SaisieFormule
  creation: boolean
  avecDefis: boolean
  enregistrement: boolean
  onEnregistrer: (valeur: FormuleDetail) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [saisie, setSaisie] = useState<SaisieFormule>(initiale)
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const f = fr.formules.champs
  const parDefaut = !creation && initiale.cle === FORMULE_PAR_DEFAUT

  function changer<K extends keyof SaisieFormule>(champ: K, valeur: SaisieFormule[K]) {
    setSaisie((courante) => {
      const suivante = { ...courante, [champ]: valeur }
      // The key is written from the name when the tier is created, and never shown.
      if (champ === 'nom' && creation) suivante.cle = cleDepuisNom(String(valeur))
      return suivante
    })
    setErreurs((courantes) => {
      if (!(champ in courantes)) return courantes
      const reste = { ...courantes }
      delete reste[champ]
      return reste
    })
  }
  const erreur = (champ: string) => {
    const code = erreurs[champ]
    return code ? fr.banques.erreurs[code] : null
  }

  return (
    <form
      className={`carte ${styles.formulaire}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        // With no face-à-face the speaking time is not shown, so it cannot block the save.
        const sansDebat =
          saisie.debats_par_mois.trim() === '0' &&
          !(Number(saisie.duree_debat_min.trim().replace(',', '.')) > 0)
        const resultat = validerFormule(
          sansDebat ? { ...saisie, duree_debat_min: initiale.duree_debat_min } : saisie,
        )
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <div className={styles.grilleChamps}>
        <Champ id={`${id}-nom`} libelle={f.nom} erreur={erreur('nom')}>
          <input
            id={`${id}-nom`}
            className="champ"
            value={saisie.nom}
            onChange={(e) => changer('nom', e.target.value)}
            aria-invalid={erreurs.nom ? 'true' : undefined}
          />
        </Champ>
        <Champ id={`${id}-ordre`} libelle={f.ordre} aide={f.ordreAide} erreur={erreur('ordre')}>
          <Nombre
            id={`${id}-ordre`}
            valeur={saisie.ordre}
            invalide={Boolean(erreurs.ordre)}
            onChange={(v) => changer('ordre', v)}
          />
        </Champ>
      </div>
      <div className={styles.grilleChamps}>
        {avecDefis ? (
          <Champ
            id={`${id}-etapes`}
            libelle={f.etapes}
            aide={f.etapesAide}
            erreur={erreur('etapes_par_jour')}
          >
            <Nombre
              id={`${id}-etapes`}
              valeur={saisie.etapes_par_jour}
              invalide={Boolean(erreurs.etapes_par_jour)}
              onChange={(v) => changer('etapes_par_jour', v)}
            />
          </Champ>
        ) : (
          <Champ
            id={`${id}-scenes`}
            libelle={f.scenes}
            aide={f.scenesAide}
            erreur={erreur('scenes_parlees_par_jour')}
          >
            <Nombre
              id={`${id}-scenes`}
              valeur={saisie.scenes_parlees_par_jour}
              invalide={Boolean(erreurs.scenes_parlees_par_jour)}
              onChange={(v) => changer('scenes_parlees_par_jour', v)}
            />
          </Champ>
        )}
        <Champ
          id={`${id}-debats`}
          libelle={f.debats}
          aide={f.debatsAide}
          erreur={erreur('debats_par_mois')}
        >
          <Nombre
            id={`${id}-debats`}
            valeur={saisie.debats_par_mois}
            invalide={Boolean(erreurs.debats_par_mois)}
            onChange={(v) => changer('debats_par_mois', v)}
          />
        </Champ>
        {/* A speaking time means nothing on a tier that gives no face-à-face. */}
        {saisie.debats_par_mois.trim() === '0' ? null : (
          <Champ
            id={`${id}-duree`}
            libelle={f.duree}
            aide={f.dureeAide}
            erreur={erreur('duree_debat_min')}
          >
            <Nombre
              id={`${id}-duree`}
              valeur={saisie.duree_debat_min}
              unite={f.minutes}
              invalide={Boolean(erreurs.duree_debat_min)}
              onChange={(v) => changer('duree_debat_min', v)}
            />
          </Champ>
        )}
      </div>
      <div className={styles.interrupteurLigne}>
        <Interrupteur
          id={`${id}-actif`}
          actif={saisie.actif}
          libelle={f.actif}
          disabled={parDefaut}
          onChange={(v) => changer('actif', v)}
        />
        <div>
          <label htmlFor={`${id}-actif`} className="etiquette" style={{ marginBottom: 0 }}>
            {f.actif}
          </label>
          <p className={styles.aide}>{parDefaut ? f.actifParDefaut : f.actifAide}</p>
        </div>
      </div>
      <div className={styles.piedFormulaire}>
        <div>
          <button type="submit" className="bouton bouton-principal" disabled={enregistrement}>
            {fr.commun.enregistrer}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
            {fr.commun.annuler}
          </button>
        </div>
      </div>
    </form>
  )
}
