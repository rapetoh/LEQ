import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import type { SujetArene, SujetAreneEditable } from '@leq/domaine'
import { Avis } from '../../composants/Avis'
import { Interrupteur } from '../../composants/Interrupteur'
import { BarreOutils, Echec, Filtres, Squelette, Vide } from '../../composants/Etats'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { Chevron, Ouvrir } from '../../composants/LigneOuvrable'
import { useRecherche } from '../../composants/useRecherche'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import { cleLibre, type Erreurs } from '../../modele/defis'
import {
  etatSujet,
  prochainOrdreSujet,
  saisieDepuisSujet,
  saisieSujetVierge,
  validerSujet,
  type EtatSujet,
  type SaisieSujet,
} from '../../modele/sujets'
import {
  chargerEtatBanque,
  chargerGagnant,
  chargerSujets,
  cleRequeteBanqueArene,
  cleRequeteSujets,
  creerSujet,
  modifierSujet,
} from '../../services/arene'
import { chargerDrapeaux, cleRequeteDrapeaux } from '../../services/drapeaux'
import { Champ, Nombre } from '../banques/FormulaireDefi'
import lignes from '../../composants/Lignes.module.css'
import styles from '../banques/Banques.module.css'
import local from './Sujets.module.css'
import { ApercuPrix } from './ApercuPrix'
import { SemainesAPrix } from './SemainesAPrix'

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' })
const formatJour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })

function formaterDate(iso: string): string {
  return formatDate.format(new Date(iso))
}

/** A `YYYY-MM-DD` day, read as that day where Rebecca is. */
function formaterJourPrevu(jour: string): string {
  return formatDate.format(new Date(`${jour}T00:00:00`))
}

type Filtre = EtatSujet | 'tous'
// « En cours » is the card at the top of the page, not a filter: there is one at a time.
const FILTRES: readonly Filtre[] = ['tous', 'a_venir', 'passe', 'inactif']

/** The bank of Arena subjects, in the order they will run. One a week, by the rotation job. */
export function Sujets() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const sujets = useQuery({ queryKey: cleRequeteSujets, queryFn: chargerSujets })
  const banque = useQuery({ queryKey: cleRequeteBanqueArene, queryFn: chargerEtatBanque })
  const drapeaux = useQuery({ queryKey: cleRequeteDrapeaux, queryFn: chargerDrapeaux })
  const areneHorsLigne = drapeaux.data?.find((d) => d.cle === 'arene')?.actif === false
  const [edition, setEdition] = useState<string | null>(null)
  const enEdition = (sujets.data ?? []).find((sujet) => sujet.id === edition) ?? null
  const filtre = useRecherche(sujets.data, (s) => [s.texte, s.consigne])
  const toutesProvisoires =
    (sujets.data?.length ?? 0) > 1 && (sujets.data ?? []).every((s) => s.provisoire)
  const [etatFiltre, setEtatFiltre] = useState<Filtre>('tous')
  // A closed week sinks: Rebecca opens this page to see what is running and what comes next, not
  // to scroll past everything that is over.
  const rangDe = (sujet: SujetArene): number => {
    const etat = etatSujet(sujet)
    return etat === 'en_cours' ? 0 : etat === 'a_venir' ? 1 : etat === 'inactif' ? 2 : 3
  }
  const liste = [...filtre.resultats]
    .filter((sujet) => etatFiltre === 'tous' || etatSujet(sujet) === etatFiltre)
    .sort((a, b) => {
      const rang = rangDe(a) - rangDe(b)
      if (rang !== 0) return rang
      if (a.prevu_le && b.prevu_le && a.prevu_le !== b.prevu_le) {
        return a.prevu_le < b.prevu_le ? -1 : 1
      }
      return a.ordre - b.ordre
    })
  const filtreActif = filtre.actif || etatFiltre !== 'tous'
  // The week running opens the page on its own card, and leaves the list below it.
  const enCours = filtre.actif
    ? null
    : ((sujets.data ?? []).find((sujet) => etatSujet(sujet) === 'en_cours') ?? null)
  const listeSansEnCours = enCours ? liste.filter((sujet) => sujet.id !== enCours.id) : liste

  const invalider = () => {
    void clientRequetes.invalidateQueries({ queryKey: cleRequeteSujets })
    void clientRequetes.invalidateQueries({ queryKey: cleRequeteBanqueArene })
  }
  const messageErreur = (erreur: Error) =>
    /duplicate|unique|23505/i.test(erreur.message) ? fr.sujets.erreurDoublon : fr.sujets.erreur

  const creation = useMutation({
    mutationFn: creerSujet,
    onSuccess: () => {
      invalider()
      notifier({ type: 'succes', message: fr.sujets.cree })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: messageErreur(erreur), details: erreur.message }),
  })
  const modification = useMutation({
    mutationFn: modifierSujet,
    onSuccess: () => {
      invalider()
      notifier({ type: 'succes', message: fr.sujets.enregistre })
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
          <h1>{fr.sujets.titre}</h1>
          <p>
            {banque.data
              ? banque.data.a_venir === 0 || !banque.data.premiere_reprise_le
                ? fr.sujets.banqueVide
                : fr.sujets.banqueEnAttente(
                    banque.data.a_venir,
                    formatJour.format(new Date(banque.data.premiere_reprise_le)),
                  )
              : null}
          </p>
        </div>
        <button
          type="button"
          className="bouton bouton-principal"
          disabled={edition === 'nouveau'}
          onClick={() => setEdition('nouveau')}
        >
          {fr.sujets.creer}
        </button>
      </header>

      {areneHorsLigne ? (
        <Avis
          texte={fr.sujets.horsLigne}
          lien={{ vers: '/drapeaux', libelle: fr.sujets.voirFonctions }}
        />
      ) : null}

      {enCours ? <CetteSemaine sujet={enCours} onModifier={() => setEdition(enCours.id)} /> : null}

      <SemainesAPrix sujets={sujets.data ?? []} />

      <BarreOutils
        recherche={filtre.recherche}
        onRecherche={filtre.setRecherche}
        placeholder={fr.etats.rechercher}
        compte={
          filtreActif && listeSansEnCours.length > 0
            ? fr.etats.resultats(listeSansEnCours.length)
            : undefined
        }
      >
        <Filtres
          libelle={fr.sujets.filtres.libelle}
          valeur={etatFiltre}
          onChange={setEtatFiltre}
          options={FILTRES.map((cle) => ({ cle, libelle: fr.sujets.filtres[cle] }))}
        />
      </BarreOutils>

      {sujets.isPending ? (
        <Squelette lignes={4} />
      ) : sujets.isError ? (
        <Echec titre={fr.sujets.erreurChargement} detail={sujets.error.message} />
      ) : sujets.data.length === 0 ? (
        <Vide icone="sujets" titre={fr.sujets.vide} />
      ) : listeSansEnCours.length === 0 && filtre.actif ? (
        <Vide icone="chercher" titre={fr.etats.aucunResultat} texte={fr.sujets.aucunResultat} />
      ) : listeSansEnCours.length === 0 && etatFiltre !== 'tous' ? (
        <Vide
          icone="sujets"
          titre={fr.sujets.videFiltre[etatFiltre]}
          action={
            etatFiltre === 'a_venir' ? (
              <button
                type="button"
                className="bouton bouton-principal"
                onClick={() => setEdition('nouveau')}
              >
                {fr.sujets.creer}
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Said once above the list when it is true of every row, never once per row. */}
          {toutesProvisoires ? <p className={lignes.note}>{fr.sujets.toutesProvisoires}</p> : null}
          <div className={`carte ${styles.liste}`}>
            {listeSansEnCours.map((sujet) => (
              <Ligne
                key={sujet.id}
                sujet={sujet}
                marquerProvisoire={!toutesProvisoires}
                onModifier={() => setEdition(sujet.id)}
              />
            ))}
          </div>
        </>
      )}

      <DialogueEdition
        ouvert={edition !== null}
        titre={edition === 'nouveau' ? fr.sujets.creer : fr.sujets.modifierTitre}
        onFermer={() => setEdition(null)}
        large
      >
        {edition === 'nouveau' ? (
          <FormulaireSujet
            initiale={saisieSujetVierge(prochainOrdreSujet(sujets.data ?? []))}
            clesPrises={(sujets.data ?? []).map((s) => s.cle)}
            creation
            enregistrement={enregistrement}
            onEnregistrer={(valeur) => creation.mutate(valeur)}
            onAnnuler={() => setEdition(null)}
          />
        ) : enEdition ? (
          <FormulaireSujet
            initiale={saisieDepuisSujet(enEdition)}
            clesPrises={[]}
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

/** The subject people are answering this week, on the night of the Arène in the app. */
function CetteSemaine({ sujet, onModifier }: { sujet: SujetArene; onModifier: () => void }) {
  // Read once when the card mounts: the day does not need to tick while the page is open.
  const [maintenant] = useState(() => Date.now())
  const jour = sujet.actif_le
    ? Math.min(
        7,
        Math.max(1, Math.floor((maintenant - Date.parse(sujet.actif_le)) / 86_400_000) + 1),
      )
    : 1
  return (
    <section className={`${local.semaine} ligne-ouvrable`} aria-labelledby="sujet-semaine">
      <div className={local.semaineTexte}>
        <span className={local.semaineSurtitre}>{fr.sujets.semaine.titre}</span>
        <h2 id="sujet-semaine" className={local.semaineSujet}>
          <Ouvrir onClick={onModifier}>{sujet.texte}</Ouvrir>
        </h2>
        {sujet.consigne ? <p className={local.semaineConsigne}>{sujet.consigne}</p> : null}
        <div className={local.semaineMeta}>
          <span>{fr.sujets.semaine.jour(jour)}</span>
          <span>{fr.sujets.duree(sujet.duree_max_s)}</span>
          {sujet.reprise_de ? <span>{fr.sujets.reprise}</span> : null}
          {sujet.prix ? <span>{fr.sujets.prixLigne(sujet.prix)}</span> : null}
        </div>
      </div>
      <Chevron />
    </section>
  )
}

function Ligne({
  sujet,
  marquerProvisoire,
  onModifier,
}: {
  sujet: SujetArene
  marquerProvisoire: boolean
  onModifier: () => void
}) {
  const etat = etatSujet(sujet)
  const badge =
    etat === 'en_cours'
      ? styles.badgeValide
      : etat === 'passe' || etat === 'inactif'
        ? styles.badgeInactif
        : styles.badge
  const quand =
    sujet.actif_le && etat === 'passe'
      ? fr.sujets.semaineDu(formaterDate(sujet.actif_le))
      : sujet.actif_le
        ? fr.sujets.actifDepuis(formaterDate(sujet.actif_le))
        : sujet.prevu_le
          ? fr.sujets.prevuLe(formaterJourPrevu(sujet.prevu_le))
          : null
  const detail = [
    sujet.reprise_de ? fr.sujets.reprise : null,
    fr.sujets.duree(sujet.duree_max_s),
    quand,
    sujet.consigne,
  ].filter((morceau): morceau is string => Boolean(morceau))
  return (
    <div className={`${styles.ligne} ligne-ouvrable ${sujet.actif ? '' : styles.ligneInactive}`}>
      <span className={styles.ordre}>{sujet.ordre}</span>
      <div>
        <Ouvrir onClick={onModifier} className={styles.titre}>
          {sujet.texte}
        </Ouvrir>
        <p className={styles.detail}>{detail.join(' · ')}</p>
        {sujet.prix ? <p className={styles.detail}>{fr.sujets.prixLigne(sujet.prix)}</p> : null}
        {sujet.prix && etat === 'passe' ? <Gagnant sujetId={sujet.id} /> : null}
      </div>
      <div className={styles.badges}>
        <span className={badge}>{fr.sujets.etats[etat]}</span>
        {sujet.provisoire && marquerProvisoire ? (
          <span className={styles.badge}>{fr.banques.badges.provisoire}</span>
        ) : null}
      </div>
      <Chevron />
    </div>
  )
}

/** Who won a closed week that had a prize, and how to reach them to hand it over. */
function Gagnant({ sujetId }: { sujetId: string }) {
  const gagnant = useQuery({
    queryKey: ['gagnant_semaine', sujetId],
    queryFn: () => chargerGagnant(sujetId),
  })
  if (gagnant.isPending || gagnant.isError) return null
  const g = gagnant.data
  return (
    <p className={styles.detail}>
      <strong>
        {!g
          ? fr.sujets.sansGagnant
          : g.prenom
            ? fr.sujets.gagnant(g.prenom, g.email ?? '')
            : fr.sujets.gagnantSansPrenom(g.email ?? '')}
      </strong>
    </p>
  )
}

/**
 * A subject, in the order Rebecca writes one: the question, what she expects, then when it runs.
 * Its key is written from the question on creation and never shown, as for the défis: it names
 * the row for ever and nobody writing a subject needs to know it exists.
 */
function FormulaireSujet({
  initiale,
  clesPrises,
  creation,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  initiale: SaisieSujet
  clesPrises: readonly string[]
  creation: boolean
  enregistrement: boolean
  onEnregistrer: (valeur: SujetAreneEditable) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [saisie, setSaisie] = useState<SaisieSujet>(initiale)
  // A subject written by Rebecca is hers from the start; the switch is only there to clear the
  // mark on a text someone else wrote in her place.
  const [provisoireAuDepart] = useState(initiale.provisoire)
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const c = fr.banques.champs
  const s = fr.sujets.champs
  const changer = <K extends keyof SaisieSujet>(champ: K, valeur: SaisieSujet[K]) => {
    setSaisie((courante) => ({ ...courante, [champ]: valeur }))
    setErreurs((courantes) => {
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
        const resultat = validerSujet(
          creation ? { ...saisie, cle: cleLibre(saisie.texte, clesPrises, 'sujet') } : saisie,
        )
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <Champ id={`${id}-texte`} libelle={s.texte} aide={s.texteAide} erreur={erreur('texte')}>
        <textarea
          id={`${id}-texte`}
          className="champ"
          rows={2}
          value={saisie.texte}
          onChange={(e) => changer('texte', e.target.value)}
          aria-invalid={erreurs.texte ? 'true' : undefined}
        />
      </Champ>
      <Champ id={`${id}-consigne`} libelle={s.consigne} aide={s.consigneAide}>
        <input
          id={`${id}-consigne`}
          className="champ"
          value={saisie.consigne}
          onChange={(e) => changer('consigne', e.target.value)}
        />
      </Champ>
      <div className={styles.grilleChamps}>
        <Champ id={`${id}-ordre`} libelle={s.ordre} erreur={erreur('ordre')}>
          <Nombre
            id={`${id}-ordre`}
            valeur={saisie.ordre}
            invalide={Boolean(erreurs.ordre)}
            onChange={(v) => changer('ordre', v)}
          />
        </Champ>
        <Champ id={`${id}-duree`} libelle={s.duree} erreur={erreur('duree_max_s')}>
          <Nombre
            id={`${id}-duree`}
            valeur={saisie.duree_max_s}
            unite="s"
            invalide={Boolean(erreurs.duree_max_s)}
            onChange={(v) => changer('duree_max_s', v)}
          />
        </Champ>
        {/* A dated subject goes first the day it comes. The rest keep following the order, so
            nothing has to be dated for the Arena to run. */}
        <Champ id={`${id}-prevu`} libelle={s.prevu} aide={s.prevuAide} erreur={erreur('prevu_le')}>
          <input
            id={`${id}-prevu`}
            type="date"
            className="champ"
            value={saisie.prevu_le}
            onChange={(e) => changer('prevu_le', e.target.value)}
            aria-invalid={erreurs.prevu_le ? 'true' : undefined}
          />
        </Champ>
      </div>
      <Champ id={`${id}-prix`} libelle={s.prix} aide={s.prixAide} erreur={erreur('prix')}>
        <input
          id={`${id}-prix`}
          className="champ"
          maxLength={80}
          value={saisie.prix}
          onChange={(e) => changer('prix', e.target.value)}
          aria-invalid={erreurs.prix ? 'true' : undefined}
        />
      </Champ>
      {saisie.prix.trim() !== '' ? (
        <ApercuPrix
          texte={saisie.texte}
          consigne={saisie.consigne}
          prix={saisie.prix.trim()}
          dureeS={Number(saisie.duree_max_s) || 90}
        />
      ) : null}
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
            <p className={styles.aide}>{s.provisoireAide}</p>
          </div>
        </div>
      ) : null}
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
