import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { urlMedia } from '@leq/domaine'
import { Interrupteur } from '../../composants/Interrupteur'
import { ChampImage } from '../../composants/ChampImage'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { DicteeFormulaire } from '../../composants/dictee/DicteeFormulaire'
import { BarreOutils, Echec, Squelette, Vide } from '../../composants/Etats'
import { Icone } from '../../composants/Icone'
import { Vignette } from '../../composants/Lignes'
import lignes from '../../composants/Lignes.module.css'
import { useRecherche } from '../../composants/useRecherche'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import { cleLibre, type Erreurs } from '../../modele/defis'
import {
  NOMS_TYPE_RECOMPENSE,
  prochainOrdreRecompense,
  saisieDepuisRecompense,
  saisieRecompenseVierge,
  TYPES_RECOMPENSE,
  validerRecompense,
  type Recompense,
  type RecompenseEditable,
  type SaisieRecompense,
  type TypeRecompense,
} from '../../modele/recompenses'
import { chargerConfiguration, cleRequeteConfiguration } from '../../services/configuration'
import { chargerDrapeaux, cleRequeteDrapeaux } from '../../services/drapeaux'
import {
  chargerRecompenses,
  cleRequeteRecompenses,
  creerRecompense,
  dicterRecompense,
  modifierRecompense,
} from '../../services/recompenses'
import { Champ, Nombre } from './FormulaireDefi'
import styles from './Banques.module.css'

const r = fr.recompenses

/**
 * With La Ville on, the points a won scene pays, so that a price reads against what people
 * earn. Null with La Ville off, or before both answers are in: the line is then not shown.
 */
function useGainVille(): number | null {
  const drapeaux = useQuery({ queryKey: cleRequeteDrapeaux, queryFn: chargerDrapeaux })
  const configuration = useQuery({
    queryKey: cleRequeteConfiguration,
    queryFn: chargerConfiguration,
  })
  const ville = drapeaux.data?.find((d) => d.cle === 'ville')?.actif === true
  const valeur = configuration.data?.find((c) => c.cle === 'points_par_partie_ville')?.valeur
  return ville && typeof valeur === 'number' ? valeur : null
}

/** The shop: rewards with their cost and monthly cap. One form at a time. */
export function Recompenses() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const recompenses = useQuery({ queryKey: cleRequeteRecompenses, queryFn: chargerRecompenses })
  const gainVille = useGainVille()
  const [edition, setEdition] = useState<string | null>(null)
  const filtre = useRecherche(recompenses.data, (x) => [x.titre, x.sous_titre, x.description])
  const enEdition = (recompenses.data ?? []).find((x) => x.id === edition) ?? null

  const invalider = () => clientRequetes.invalidateQueries({ queryKey: cleRequeteRecompenses })
  const messageErreur = (erreur: Error) =>
    /duplicate|unique|23505/i.test(erreur.message) ? r.erreurDoublon : r.erreur

  const creation = useMutation({
    mutationFn: creerRecompense,
    onSuccess: () => {
      void invalider()
      notifier({ type: 'succes', message: r.cree })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: messageErreur(erreur), details: erreur.message }),
  })
  const modification = useMutation({
    mutationFn: modifierRecompense,
    onSuccess: () => {
      void invalider()
      notifier({ type: 'succes', message: r.enregistre })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: messageErreur(erreur), details: erreur.message }),
  })
  const enregistrement = creation.isPending || modification.isPending
  const toutesProvisoires =
    (recompenses.data?.length ?? 0) > 1 && (recompenses.data ?? []).every((x) => x.provisoire)

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{r.titre}</h1>
          <p>{gainVille === null ? r.intro : `${r.gainVille(gainVille)} ${r.intro}`}</p>
        </div>
        <button
          type="button"
          className="bouton bouton-principal"
          disabled={edition === 'nouveau'}
          onClick={() => setEdition('nouveau')}
        >
          {r.creer}
        </button>
      </header>

      {(recompenses.data?.length ?? 0) > 5 ? (
        <BarreOutils
          recherche={filtre.recherche}
          onRecherche={filtre.setRecherche}
          placeholder={fr.etats.rechercher}
          compte={filtre.actif ? fr.etats.resultats(filtre.resultats.length) : undefined}
        />
      ) : null}

      {recompenses.isPending ? (
        <Squelette lignes={4} />
      ) : recompenses.isError ? (
        <Echec
          titre={r.erreurChargement}
          detail={recompenses.error.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => void recompenses.refetch()}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : recompenses.data.length === 0 ? (
        <Vide marque="◆" titre={r.vide} />
      ) : filtre.resultats.length === 0 ? (
        <Vide marque="⌕" titre={fr.etats.aucunResultat} texte={fr.etats.aucunResultatTexte} />
      ) : (
        <>
          {/* Said once above the list when it is true of every row, never once per row. */}
          {toutesProvisoires ? <p className={lignes.note}>{r.toutesProvisoires}</p> : null}
          <div className={`carte ${lignes.liste}`}>
            {filtre.resultats.map((recompense) => (
              <Ligne
                key={recompense.id}
                recompense={recompense}
                marquerProvisoire={!toutesProvisoires}
                onModifier={() => setEdition(recompense.id)}
              />
            ))}
          </div>
        </>
      )}

      <DialogueEdition
        ouvert={edition !== null}
        titre={edition === 'nouveau' ? r.nouvelle : r.modifierTitre}
        onFermer={() => setEdition(null)}
      >
        {edition === 'nouveau' ? (
          <FormulaireRecompense
            initiale={saisieRecompenseVierge(prochainOrdreRecompense(recompenses.data ?? []))}
            clesPrises={(recompenses.data ?? []).map((x) => x.cle)}
            gainVille={gainVille}
            creation
            enregistrement={enregistrement}
            onEnregistrer={(valeur) => creation.mutate(valeur)}
            onAnnuler={() => setEdition(null)}
          />
        ) : enEdition ? (
          <FormulaireRecompense
            initiale={saisieDepuisRecompense(enEdition)}
            clesPrises={[]}
            gainVille={gainVille}
            creation={false}
            enregistrement={enregistrement}
            onEnregistrer={(valeur) => modification.mutate({ id: enEdition.id, valeur })}
            onAnnuler={() => setEdition(null)}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function Ligne({
  recompense,
  marquerProvisoire,
  onModifier,
}: {
  recompense: Recompense
  marquerProvisoire: boolean
  onModifier: () => void
}) {
  const distinction = recompense.type === 'distinction'
  const details = [NOMS_TYPE_RECOMPENSE[recompense.type]]
  if (!distinction) {
    if (recompense.cout_points !== null) details.push(r.cout(recompense.cout_points))
    details.push(
      recompense.plafond_par_mois === null ? r.sansPlafond : r.plafond(recompense.plafond_par_mois),
    )
  }
  const image = urlMedia(import.meta.env.VITE_SUPABASE_URL ?? '', recompense.image_chemin)
  const pastilles = [
    recompense.provisoire && marquerProvisoire ? (
      <span key="provisoire" className={lignes.pastille}>
        {fr.banques.badges.provisoire}
      </span>
    ) : null,
    recompense.actif ? null : (
      <span key="retiree" className={lignes.pastilleCalme}>
        {r.horsBoutique}
      </span>
    ),
  ].filter(Boolean)

  return (
    <div className={`${lignes.ligne} ${recompense.actif ? '' : lignes.eteinte}`}>
      <Vignette url={image}>
        <Icone nom={recompense.type === 'atelier' ? 'ateliers' : 'recompenses'} taille={20} />
      </Vignette>
      <div className={lignes.corps}>
        <span className={lignes.titre}>{recompense.titre}</span>
        {recompense.sous_titre ? <p className={lignes.texte}>{recompense.sous_titre}</p> : null}
        <p className={lignes.meta}>{details.join(' · ')}</p>
      </div>
      <div className={lignes.cote}>
        {pastilles.length > 0 ? <div className={lignes.pastilles}>{pastilles}</div> : null}
        <div className={lignes.actions}>
          <button type="button" className="bouton bouton-secondaire" onClick={onModifier}>
            {r.modifier}
          </button>
        </div>
      </div>
    </div>
  )
}

function FormulaireRecompense({
  initiale,
  clesPrises,
  gainVille,
  creation,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  initiale: SaisieRecompense
  /** The keys already taken, so a new reward's key, written from its title, is free. */
  clesPrises: readonly string[]
  gainVille: number | null
  creation: boolean
  enregistrement: boolean
  onEnregistrer: (valeur: RecompenseEditable) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [saisie, setSaisie] = useState<SaisieRecompense>(initiale)
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const c = r.champs
  const distinction = saisie.type === 'distinction'
  // A reward written by Rebecca is hers from the start; the switch is only there to clear the
  // mark on a text someone else wrote in her place.
  const [provisoireAuDepart] = useState(initiale.provisoire)

  function changer<K extends keyof SaisieRecompense>(champ: K, valeur: SaisieRecompense[K]) {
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
      className={`carte ${styles.formulaire}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        // The key names the row for ever and nobody reading the admin needs to know it exists:
        // written from the title on creation, never shown.
        const aValider = creation
          ? { ...saisie, cle: cleLibre(saisie.titre, clesPrises, 'recompense') }
          : saisie
        const resultat = validerRecompense(aValider)
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <DicteeFormulaire
        ouverte={creation}
        libelleOuvrir={saisie.titre === '' ? r.dictee.ouvrir : r.dictee.modifier}
        libelleFermer={r.dictee.fermer}
        intro={saisie.titre === '' ? r.dictee.intro : r.dictee.introModifier}
        exemple={r.dictee.exemple}
        libelleProposer={r.dictee.proposer}
        erreur={r.dictee.erreur}
        envoyer={(entree) =>
          dicterRecompense(
            saisie.titre === ''
              ? entree
              : {
                  ...entree,
                  parametres: {
                    brouillon: {
                      titre: saisie.titre,
                      type: saisie.type,
                      sous_titre: saisie.sous_titre,
                      description: saisie.description,
                      cout_points: saisie.cout_points,
                      plafond_par_mois: saisie.plafond_par_mois,
                    },
                  },
                },
          )
        }
        onResultat={({ brouillon }) => {
          setSaisie((courante) => ({
            ...courante,
            titre: brouillon.titre,
            type: brouillon.type,
            sous_titre: brouillon.sous_titre,
            description: brouillon.description,
            cout_points: brouillon.cout_points === null ? '' : String(brouillon.cout_points),
            plafond_par_mois:
              brouillon.plafond_par_mois === null ? '' : String(brouillon.plafond_par_mois),
          }))
          setErreurs({})
        }}
      />
      <Champ id={`${id}-titre`} libelle={fr.banques.champs.titre} erreur={erreur('titre')}>
        <input
          id={`${id}-titre`}
          className="champ"
          value={saisie.titre}
          onChange={(e) => changer('titre', e.target.value)}
          aria-invalid={erreurs.titre ? 'true' : undefined}
        />
      </Champ>
      <div className={styles.grilleChamps}>
        <Champ id={`${id}-type`} libelle={c.type}>
          <select
            id={`${id}-type`}
            className="champ"
            value={saisie.type}
            onChange={(e) => changer('type', e.target.value as TypeRecompense)}
          >
            {TYPES_RECOMPENSE.map((type) => (
              <option key={type} value={type}>
                {NOMS_TYPE_RECOMPENSE[type]}
              </option>
            ))}
          </select>
        </Champ>
        <Champ id={`${id}-ordre`} libelle={c.ordre} erreur={erreur('ordre')}>
          <Nombre
            id={`${id}-ordre`}
            valeur={saisie.ordre}
            invalide={Boolean(erreurs.ordre)}
            onChange={(v) => changer('ordre', v)}
          />
        </Champ>
      </div>
      {distinction ? (
        <p className={styles.aide}>{c.distinctionAide}</p>
      ) : (
        <div className={styles.grilleChamps}>
          <Champ
            id={`${id}-cout`}
            libelle={c.cout}
            {...(gainVille === null ? {} : { aide: r.gainVille(gainVille) })}
            erreur={erreur('cout_points')}
          >
            <Nombre
              id={`${id}-cout`}
              valeur={saisie.cout_points}
              unite="pts"
              invalide={Boolean(erreurs.cout_points)}
              onChange={(v) => changer('cout_points', v)}
            />
          </Champ>
          <Champ
            id={`${id}-plafond`}
            libelle={c.plafond}
            aide={c.plafondAide}
            erreur={erreur('plafond_par_mois')}
          >
            <Nombre
              id={`${id}-plafond`}
              valeur={saisie.plafond_par_mois}
              invalide={Boolean(erreurs.plafond_par_mois)}
              onChange={(v) => changer('plafond_par_mois', v)}
            />
          </Champ>
        </div>
      )}
      <Champ id={`${id}-sous-titre`} libelle={c.sousTitre}>
        <input
          id={`${id}-sous-titre`}
          className="champ"
          value={saisie.sous_titre}
          onChange={(e) => changer('sous_titre', e.target.value)}
        />
      </Champ>
      <Champ id={`${id}-description`} libelle={c.description}>
        <textarea
          id={`${id}-description`}
          className="champ"
          rows={2}
          value={saisie.description}
          onChange={(e) => changer('description', e.target.value)}
        />
      </Champ>
      <ChampImage
        usage="recompenses"
        valeur={saisie.image_chemin}
        onChange={(chemin) => changer('image_chemin', chemin)}
        libelle={c.image}
        aide={c.imageAide}
      />
      <div className={styles.interrupteurLigne}>
        <Interrupteur
          id={`${id}-actif`}
          actif={saisie.actif}
          libelle={c.actif}
          onChange={(v) => changer('actif', v)}
        />
        <label htmlFor={`${id}-actif`} className="etiquette" style={{ marginBottom: 0 }}>
          {c.actif}
        </label>
      </div>
      {provisoireAuDepart ? (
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
      ) : null}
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
