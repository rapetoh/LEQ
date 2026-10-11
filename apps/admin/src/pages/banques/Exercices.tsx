import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { BarreOutils, Echec, Squelette, Vide } from '../../composants/Etats'
import { Interrupteur } from '../../composants/Interrupteur'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  cleLibre,
  saisieDepuisExercice,
  saisieExerciceVierge,
  validerExercice,
  type Erreurs,
  type ExerciceEditable,
  type SaisieExercice,
} from '../../modele/defis'
import {
  competencesConnues,
  filtrerGroupes,
  grouperParCompetence,
  sansExercice,
  type FiltreExercices,
  type GroupeCompetence,
} from '../../modele/exercices'
import {
  chargerDefis,
  chargerExercices,
  cleRequeteDefis,
  cleRequeteExercices,
  creerExercice,
  modifierExercice,
} from '../../services/defis'
import styles from './Banques.module.css'
import { ChoixCompetence } from './ChoixCompetence'
import { DicteeExercices } from './DicteeExercices'
import local from './Exercices.module.css'
import { Champ, Nombre } from './FormulaireDefi'

type Edition = { mode: 'nouveau'; competence: string } | { mode: 'modifier'; id: string } | null

/**
 * The exercises, filed under the compétence that ties them to the défis: what Rebecca reads is
 * what the app does, défi by défi, including where two failures lead to no exercise at all.
 */
export function Exercices() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const exercices = useQuery({ queryKey: cleRequeteExercices, queryFn: chargerExercices })
  const defis = useQuery({ queryKey: cleRequeteDefis, queryFn: chargerDefis })
  const [edition, setEdition] = useState<Edition>(null)
  const [dictee, setDictee] = useState(false)

  const listeExercices = exercices.data ?? []
  const listeDefis = defis.data ?? []
  const enEdition =
    edition?.mode === 'modifier' ? (listeExercices.find((e) => e.id === edition.id) ?? null) : null
  const connues = competencesConnues(listeDefis, listeExercices)
  const groupes = grouperParCompetence(listeDefis, listeExercices)
  const [filtre, setFiltre] = useState<FiltreExercices>('tout')
  const [recherche, setRecherche] = useState('')
  const visibles = filtrerGroupes(groupes, filtre, recherche)
  const manquent = groupes.filter(sansExercice).length
  const comptes: Record<FiltreExercices, number> = {
    tout: groupes.length,
    manque: manquent,
    couvert: groupes.length - manquent,
  }

  const invalider = () => void clientRequetes.invalidateQueries({ queryKey: cleRequeteExercices })
  const messageErreur = (erreur: Error) =>
    /duplicate|unique|23505/i.test(erreur.message)
      ? fr.exercices.erreurDoublon
      : fr.exercices.erreur

  const creation = useMutation({
    mutationFn: creerExercice,
    onSuccess: () => {
      invalider()
      notifier({ type: 'succes', message: fr.exercices.cree })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: messageErreur(erreur), details: erreur.message }),
  })
  const modification = useMutation({
    mutationFn: modifierExercice,
    onSuccess: () => {
      invalider()
      notifier({ type: 'succes', message: fr.exercices.enregistre })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: messageErreur(erreur), details: erreur.message }),
  })
  const enregistrement = creation.isPending || modification.isPending
  const chargement = exercices.isPending || defis.isPending
  const erreur = exercices.error ?? defis.error

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{fr.exercices.titre}</h1>
          <p>{fr.exercices.intro}</p>
          <p className={styles.aide}>{fr.exercices.introDeroule}</p>
        </div>
        <div className={local.boutons}>
          <button
            type="button"
            className="bouton bouton-secondaire"
            disabled={chargement || Boolean(erreur)}
            onClick={() => setDictee(true)}
          >
            {fr.exercices.dicter}
          </button>
          <button
            type="button"
            className="bouton bouton-principal"
            disabled={chargement || Boolean(erreur)}
            onClick={() => setEdition({ mode: 'nouveau', competence: '' })}
          >
            {fr.exercices.creer}
          </button>
        </div>
      </header>

      {chargement ? (
        <Squelette lignes={6} />
      ) : erreur ? (
        <Echec titre={fr.exercices.erreurChargement} detail={erreur.message} />
      ) : groupes.length === 0 ? (
        <Vide marque="✦" titre={fr.exercices.vide} />
      ) : (
        <>
          <BarreOutils
            recherche={recherche}
            onRecherche={setRecherche}
            placeholder={fr.etats.rechercher}
          >
            <div className={local.segments} role="group" aria-label={fr.exercices.filtrer}>
              {(['tout', 'manque', 'couvert'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={local.segment}
                  aria-pressed={filtre === f}
                  onClick={() => setFiltre(f)}
                >
                  {fr.exercices.filtres[f]}
                  <span className={local.segmentCompte}>{comptes[f]}</span>
                </button>
              ))}
            </div>
          </BarreOutils>
          {visibles.length === 0 ? (
            recherche.trim() === '' && filtre === 'manque' ? (
              <Vide marque="✓" titre={fr.exercices.aucunManque} />
            ) : (
              <Vide marque="⌕" titre={fr.etats.aucunResultat} texte={fr.etats.aucunResultatTexte} />
            )
          ) : null}
          <div className={local.competences}>
            {visibles.map((groupe) => (
              <Competence
                key={groupe.competence}
                groupe={groupe}
                onCreer={() => setEdition({ mode: 'nouveau', competence: groupe.competence })}
                onModifier={(id) => setEdition({ mode: 'modifier', id })}
              />
            ))}
          </div>
        </>
      )}

      <DialogueEdition
        ouvert={edition !== null}
        titre={edition?.mode === 'nouveau' ? fr.exercices.nouveau : fr.exercices.modifierTitre}
        onFermer={() => setEdition(null)}
      >
        {edition?.mode === 'nouveau' ? (
          <FormulaireExercice
            initiale={{ ...saisieExerciceVierge(), competence: edition.competence }}
            connues={connues}
            enregistrement={enregistrement}
            onEnregistrer={(valeur) =>
              creation.mutate({
                ...valeur,
                cle: cleLibre(
                  valeur.titre,
                  listeExercices.map((e) => e.cle),
                  'exercice',
                ),
              })
            }
            onAnnuler={() => setEdition(null)}
          />
        ) : enEdition ? (
          <FormulaireExercice
            initiale={saisieDepuisExercice(enEdition)}
            connues={connues}
            enregistrement={enregistrement}
            onEnregistrer={(valeur) => modification.mutate({ id: enEdition.id, valeur })}
            onAnnuler={() => setEdition(null)}
          />
        ) : null}
      </DialogueEdition>

      <DialogueEdition
        ouvert={dictee}
        titre={fr.exercices.dictee.titre}
        large
        onFermer={() => setDictee(false)}
      >
        {dictee ? (
          <DicteeExercices
            connues={connues}
            clesPrises={listeExercices.map((e) => e.cle)}
            onEnregistre={(n) => {
              invalider()
              notifier({ type: 'succes', message: fr.exercices.dictee.enregistre(n) })
              setDictee(false)
            }}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function Competence({
  groupe,
  onCreer,
  onModifier,
}: {
  groupe: GroupeCompetence
  onCreer: () => void
  onModifier: (id: string) => void
}) {
  const manque = sansExercice(groupe)
  const idTitre = useId()
  return (
    <section
      className={`${local.competence} ${manque ? local.competenceManque : ''}`}
      aria-labelledby={idTitre}
    >
      <header className={local.entete}>
        <div className={local.enteteTextes}>
          <h2 id={idTitre} className={local.nom}>
            {groupe.competence}
          </h2>
          {groupe.defis.length > 0 ? (
            <div className={local.defis}>
              <span className={local.defisLibelle}>
                {fr.exercices.defisConcernes(groupe.defis.length)}
              </span>
              {groupe.defis.map((defi) => (
                <Link key={defi.id} to={`/defis/${defi.id}`} className={local.defi}>
                  {defi.titre}
                </Link>
              ))}
            </div>
          ) : (
            <p className={local.orphelin}>{fr.exercices.aucunDefi(groupe.exercices.length)}</p>
          )}
        </div>
        {manque ? (
          <div className={local.enteteActions}>
            <span className={local.etatManque}>{fr.exercices.sansExercice}</span>
            <button type="button" className="bouton bouton-secondaire" onClick={onCreer}>
              {fr.exercices.creerIci}
            </button>
          </div>
        ) : (
          <span className={local.etat}>{fr.exercices.nombre(groupe.exercices.length)}</span>
        )}
      </header>

      {groupe.exercices.length > 0 ? (
        <ul className={local.exercices}>
          {groupe.exercices.map((exercice) => (
            <li
              key={exercice.id}
              className={`${local.exercice} ${exercice.actif ? '' : local.exerciceInactif}`}
            >
              <span className={local.duree}>
                <Horloge />
                {fr.exercices.duree(exercice.duree_s)}
              </span>
              <div className={local.corps}>
                <span className={local.titre}>{exercice.titre}</span>
                <p className={local.consigne}>{exercice.consigne}</p>
              </div>
              <div className={styles.badges}>
                {exercice.provisoire ? (
                  <span className={styles.badge}>{fr.banques.badges.provisoire}</span>
                ) : (
                  <span className={styles.badgeValide}>{fr.banques.badges.valide}</span>
                )}
                {exercice.actif ? null : (
                  <span className={styles.badgeInactif}>{fr.banques.badges.inactif}</span>
                )}
              </div>
              <button
                type="button"
                className="bouton bouton-secondaire"
                onClick={() => onModifier(exercice.id)}
              >
                {fr.exercices.modifier}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function FormulaireExercice({
  initiale,
  connues,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  initiale: SaisieExercice
  connues: readonly string[]
  enregistrement: boolean
  onEnregistrer: (valeur: ExerciceEditable) => void
  onAnnuler: () => void
}) {
  const id = useId()
  // The key is never asked for: it is taken from the title at creation, and kept after that.
  const [saisie, setSaisie] = useState<SaisieExercice>({
    ...initiale,
    cle: initiale.cle === '' ? 'exercice' : initiale.cle,
  })
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const c = fr.banques.champs

  function changer<K extends keyof SaisieExercice>(champ: K, valeur: SaisieExercice[K]) {
    setSaisie((courante) => ({ ...courante, [champ]: valeur }))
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
      className={styles.formulaire}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const resultat = validerExercice(saisie)
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <Champ id={`${id}-titre`} libelle={c.titre} erreur={erreur('titre')}>
        <input
          id={`${id}-titre`}
          className="champ"
          value={saisie.titre}
          onChange={(e) => changer('titre', e.target.value)}
          aria-invalid={erreurs.titre ? 'true' : undefined}
        />
      </Champ>
      <Champ id={`${id}-consigne`} libelle={c.consigne} erreur={erreur('consigne')}>
        <textarea
          id={`${id}-consigne`}
          className="champ"
          rows={3}
          value={saisie.consigne}
          onChange={(e) => changer('consigne', e.target.value)}
          aria-invalid={erreurs.consigne ? 'true' : undefined}
        />
      </Champ>
      <div className={styles.grilleChamps}>
        <Champ
          id={`${id}-competence`}
          libelle={c.competence}
          aide={c.competenceAideExercice}
          erreur={erreur('competence')}
        >
          <ChoixCompetence
            id={`${id}-competence`}
            valeur={saisie.competence}
            connues={connues}
            invalide={Boolean(erreurs.competence)}
            onChange={(v) => changer('competence', v)}
          />
        </Champ>
        <Champ id={`${id}-duree`} libelle={fr.exercices.dureeChamp} erreur={erreur('duree_s')}>
          <Nombre
            id={`${id}-duree`}
            valeur={saisie.duree_s}
            unite={fr.defis.edition.secondes}
            invalide={Boolean(erreurs.duree_s)}
            onChange={(v) => changer('duree_s', v)}
          />
        </Champ>
      </div>
      <div className={styles.interrupteurLigne}>
        <Interrupteur
          id={`${id}-provisoire`}
          actif={saisie.provisoire}
          libelle={c.provisoire}
          onChange={(v) => changer('provisoire', v)}
        />
        <div>
          <label htmlFor={`${id}-provisoire`} className="etiquette" style={{ marginBottom: 0 }}>
            {c.provisoire}
          </label>
          <p className={styles.aide}>{c.provisoireAide}</p>
        </div>
      </div>
      <div className={styles.interrupteurLigne}>
        <Interrupteur
          id={`${id}-actif`}
          actif={saisie.actif}
          libelle={c.actif}
          onChange={(v) => changer('actif', v)}
        />
        <div>
          <label htmlFor={`${id}-actif`} className="etiquette" style={{ marginBottom: 0 }}>
            {c.actif}
          </label>
          <p className={styles.aide}>{c.actifAideExercice}</p>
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

function Horloge() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v4l2.5 2" />
    </svg>
  )
}
