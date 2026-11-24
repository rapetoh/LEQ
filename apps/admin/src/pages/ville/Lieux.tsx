import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { LIBELLES_CONTEXTE, type Carriere, type Lieu, type Ouverture } from '@leq/domaine'

import { DialogueEdition } from '../../composants/DialogueEdition'
import { DicteeFormulaire } from '../../composants/dictee/DicteeFormulaire'
import { Incompris } from '../../composants/dictee/SaisieDictee'
import { Echec, Squelette, Vide } from '../../composants/Etats'
import { Interrupteur } from '../../composants/Interrupteur'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import { saisieDepuisLieu, validerLieu, type ErreurLieu, type SaisieLieu } from '../../modele/ville'
import {
  chargerCarrieres,
  chargerLieux,
  clesVille,
  dicterLieu,
  modifierLieu,
} from '../../services/ville'
import { Champ, Nombre } from '../banques/FormulaireDefi'
import { ChampTexte } from './ChampTexte'
import { messageErreur } from './erreurs'
import styles from './Ville.module.css'

const t = fr.ville.lieux

/** How a place opens, in one line. */
function resumeOuverture(ouverture: Ouverture, carrieres: readonly Carriere[]): string {
  switch (ouverture.genre) {
    case 'toujours':
      return t.ouvertures.toujours
    case 'victoires':
      return t.ouvertures.victoires(ouverture.n)
    case 'rang':
      return t.ouvertures.rang(
        ouverture.rang,
        carrieres.find((c) => c.cle === ouverture.carriere)?.nom ?? ouverture.carriere,
      )
  }
}

/** The city's places: their name and line on the map, when each opens, and whether it is live. */
export function Lieux() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const lieux = useQuery({ queryKey: clesVille.lieux, queryFn: chargerLieux })
  const carrieres = useQuery({ queryKey: clesVille.carrieres, queryFn: chargerCarrieres })
  const [edition, setEdition] = useState<string | null>(null)

  const liste = lieux.data ?? []
  const listeCarrieres = carrieres.data ?? []
  const enEdition = liste.find((l) => l.cle === edition) ?? null

  const modification = useMutation({
    mutationFn: modifierLieu,
    onSuccess: () => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.lieux })
      notifier({ type: 'succes', message: t.enregistre })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message }),
  })

  const chargement = lieux.isPending || carrieres.isPending
  const erreur = lieux.error ?? carrieres.error

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
        </div>
      </header>

      {chargement ? (
        <Squelette lignes={6} />
      ) : erreur ? (
        <Echec titre={t.erreurChargement} detail={erreur.message} />
      ) : liste.length === 0 ? (
        <Vide marque="⌂" titre={t.vide} />
      ) : (
        <div className={`carte ${styles.listeCarte}`}>
          {liste.map((lieu) => (
            <div
              key={lieu.cle}
              className={`${styles.ligne} ${styles.ligneLieu} ${lieu.actif ? '' : styles.ligneInactive}`}
            >
              <span className={styles.ordre}>{lieu.ordre}</span>
              <div>
                <button
                  type="button"
                  className={styles.ligneTitre}
                  onClick={() => setEdition(lieu.cle)}
                >
                  {lieu.nom}
                </button>
                <p className={styles.ligneDetail}>{lieu.description}</p>
                <p className={styles.meta}>
                  {[
                    resumeOuverture(lieu.ouverture, listeCarrieres),
                    lieu.porte ? t.ouvertures.porte(LIBELLES_CONTEXTE[lieu.contexte]) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className={styles.badges}>
                {lieu.actif ? null : (
                  <span className={`${styles.badge} ${styles.etatHors}`}>{fr.ville.horsLigne}</span>
                )}
              </div>
              <button
                type="button"
                className="bouton bouton-secondaire"
                onClick={() => setEdition(lieu.cle)}
              >
                {t.modifier}
              </button>
            </div>
          ))}
        </div>
      )}

      <DialogueEdition
        ouvert={enEdition !== null}
        titre={t.modifierTitre}
        description={enEdition?.nom}
        onFermer={() => setEdition(null)}
      >
        {enEdition ? (
          <FormulaireLieu
            key={enEdition.cle}
            lieu={enEdition}
            carrieres={listeCarrieres}
            enregistrement={modification.isPending}
            onEnregistrer={(valeur) =>
              modification.mutate({ cle: enEdition.cle, valeur: { ...valeur, provisoire: false } })
            }
            onAnnuler={() => setEdition(null)}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function FormulaireLieu({
  lieu,
  carrieres,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  lieu: Lieu
  carrieres: readonly Carriere[]
  enregistrement: boolean
  onEnregistrer: (valeur: {
    nom: string
    description: string
    ouverture: Ouverture
    porte: boolean
    ordre: number
    actif: boolean
  }) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const c = t.champs
  const [saisie, setSaisie] = useState<SaisieLieu>(() => saisieDepuisLieu(lieu))
  const [erreurs, setErreurs] = useState<Partial<Record<keyof SaisieLieu, ErreurLieu>>>({})
  const [incompris, setIncompris] = useState<readonly string[]>([])
  const carriere = carrieres.find((x) => x.cle === saisie.carriere) ?? null

  /** The place as the form holds it now, what her words change. */
  function fiche() {
    const lu = validerLieu(saisie)
    if (lu.ok) {
      const { nom, description, ouverture } = lu.valeur
      return { nom, description, ouverture }
    }
    return {
      nom: saisie.nom.trim() || lieu.nom,
      description: saisie.description.trim() || lieu.description,
      ouverture: lieu.ouverture,
    }
  }

  function changer<K extends keyof SaisieLieu>(champ: K, valeur: SaisieLieu[K]) {
    setSaisie((s) => ({ ...s, [champ]: valeur }))
    setErreurs((courantes) => {
      if (!(champ in courantes)) return courantes
      const reste = { ...courantes }
      delete reste[champ]
      return reste
    })
  }
  const erreur = (champ: keyof SaisieLieu) => {
    const code = erreurs[champ]
    return code ? messageErreur({ code, max: null }) : null
  }

  return (
    <form
      className={styles.formulaire}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const resultat = validerLieu(saisie)
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <div className={styles.dicteeFiche}>
        <DicteeFormulaire
          ouverte={false}
          libelleOuvrir={fr.ville.fiche.ouvrir}
          libelleFermer={fr.ville.fiche.fermer}
          intro={fr.ville.fiche.intro}
          exemple={t.dictee.exemple}
          libelleProposer={t.dictee.proposer}
          erreur={t.dictee.erreur}
          envoyer={(entree) => dicterLieu(entree, fiche())}
          onResultat={(r) => {
            setSaisie((s) => ({
              ...saisieDepuisLieu({ ...r.lieu, ordre: 0, actif: s.actif }),
              porte: s.porte,
              ordre: s.ordre,
            }))
            setErreurs({})
            setIncompris(r.incompris)
          }}
        />
        <Incompris titre={t.dictee.incompris} phrases={incompris} />
      </div>

      <ChampTexte
        id={`${id}-nom`}
        libelle={c.nom}
        valeur={saisie.nom}
        erreur={erreur('nom')}
        onChange={(v) => changer('nom', v)}
      />
      <ChampTexte
        id={`${id}-description`}
        libelle={c.description}
        valeur={saisie.description}
        lignes={2}
        erreur={erreur('description')}
        onChange={(v) => changer('description', v)}
      />

      <div className={styles.groupe}>
        <Champ id={`${id}-ouverture`} libelle={c.ouverture}>
          <select
            id={`${id}-ouverture`}
            className="champ"
            value={saisie.genre}
            onChange={(e) => changer('genre', e.target.value as SaisieLieu['genre'])}
          >
            {(['toujours', 'victoires', 'rang'] as const).map((genre) => (
              <option key={genre} value={genre}>
                {c.genres[genre]}
              </option>
            ))}
          </select>
        </Champ>
        {saisie.genre === 'victoires' ? (
          <Champ
            id={`${id}-victoires`}
            libelle={c.victoires}
            aide={c.victoiresAide}
            erreur={erreur('victoires')}
          >
            <Nombre
              id={`${id}-victoires`}
              valeur={saisie.victoires}
              invalide={Boolean(erreurs.victoires)}
              onChange={(v) => changer('victoires', v)}
            />
          </Champ>
        ) : null}
        {saisie.genre === 'rang' ? (
          <>
            <Champ id={`${id}-carriere`} libelle={c.carriere} erreur={erreur('carriere')}>
              <select
                id={`${id}-carriere`}
                className="champ"
                value={saisie.carriere}
                aria-invalid={erreurs.carriere ? 'true' : undefined}
                onChange={(e) => changer('carriere', e.target.value)}
              >
                <option value="" disabled>
                  {c.choisirCarriere}
                </option>
                {carrieres.map((x) => (
                  <option key={x.cle} value={x.cle}>
                    {x.nom}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ id={`${id}-rang`} libelle={c.rang}>
              <select
                id={`${id}-rang`}
                className="champ"
                value={saisie.rang}
                onChange={(e) => changer('rang', e.target.value)}
              >
                {carriere
                  ? carriere.rangs.map((r) => (
                      <option key={r.rang} value={String(r.rang)}>
                        {c.rangValeur(r.rang, fr.ville.liste([...new Set([r.titre_f, r.titre_m])]))}
                      </option>
                    ))
                  : [1, 2, 3, 4, 5].map((rang) => (
                      <option key={rang} value={String(rang)}>
                        {rang}
                      </option>
                    ))}
              </select>
            </Champ>
          </>
        ) : null}
      </div>

      <div className={styles.interrupteur}>
        <Interrupteur
          id={`${id}-porte`}
          actif={saisie.porte}
          libelle={c.porte}
          onChange={(v) => changer('porte', v)}
        />
        <div>
          <label htmlFor={`${id}-porte`} className="etiquette">
            {c.porte}
          </label>
          <p className={styles.compteur}>{c.ouvertureAccueil(LIBELLES_CONTEXTE[lieu.contexte])}</p>
        </div>
      </div>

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
