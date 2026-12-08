import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useMemo, useState } from 'react'
import type { Personnage } from '@leq/domaine'

import { DialogueEdition } from '../../composants/DialogueEdition'
import { DicteeFormulaire } from '../../composants/dictee/DicteeFormulaire'
import { Incompris } from '../../composants/dictee/SaisieDictee'
import { BarreOutils, Echec, Squelette, Vide } from '../../composants/Etats'
import { useNotifier } from '../../composants/toastContext'
import { ApercuVille } from '../../composants/ville/ApercuVille'
import { fr } from '../../fr'
import { Buste } from '../../composants/ville/Buste'
import { commandePortrait, verifierTexte, type ErreurTexte } from '../../modele/ville'
import {
  chargerPersonnages,
  chargerVoix,
  clesVille,
  dicterPersonnage,
  modifierPersonnage,
} from '../../services/ville'
import { Champ } from '../banques/FormulaireDefi'
import { ChampTexte } from './ChampTexte'
import { EcouterVoix } from './EcouterVoix'
import { messageErreur } from './erreurs'
import styles from './Ville.module.css'

const t = fr.ville.personnages

const plier = (texte: string) => texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** A voice's name as it is written on the page: the provider's own word, capitalised. */
const nomVoix = (voix: string) => voix.charAt(0).toLocaleUpperCase('fr-FR') + voix.slice(1)

/** The people of the city: how they are named, who they are, how they speak, and their voice. */
export function Personnages() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const personnages = useQuery({ queryKey: clesVille.personnages, queryFn: chargerPersonnages })
  const voix = useQuery({ queryKey: clesVille.voix, queryFn: chargerVoix })
  const [recherche, setRecherche] = useState('')
  const [edition, setEdition] = useState<string | null>(null)

  const liste = personnages.data ?? []
  const mots = plier(recherche).split(/\s+/).filter(Boolean)
  const visibles = liste.filter((p) => {
    const texte = plier(`${p.nom} ${p.role}`)
    return mots.every((m) => texte.includes(m))
  })
  const enEdition = liste.find((p) => p.cle === edition) ?? null

  const modification = useMutation({
    mutationFn: modifierPersonnage,
    onSuccess: () => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.personnages })
      void clientRequetes.invalidateQueries({ queryKey: clesVille.voix })
      notifier({ type: 'succes', message: t.enregistre })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message }),
  })

  const chargement = personnages.isPending || voix.isPending
  const erreur = personnages.error ?? voix.error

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
        <Vide icone="villePersonnages" titre={t.vide} />
      ) : (
        <>
          <BarreOutils
            recherche={recherche}
            onRecherche={setRecherche}
            placeholder={t.rechercher}
            compte={t.nombre(visibles.length)}
          />
          {visibles.length === 0 ? (
            <Vide
              icone="chercher"
              titre={fr.etats.aucunResultat}
              texte={fr.etats.aucunResultatTexte}
            />
          ) : (
            <div className={styles.personnages}>
              {visibles.map((p) => (
                <button
                  key={p.cle}
                  type="button"
                  className={`${styles.personnage} ${p.actif ? '' : styles.ligneInactive}`}
                  onClick={() => setEdition(p.cle)}
                >
                  <Buste apparence={p.apparence} />
                  <span className={styles.personnageNom}>{p.nom}</span>
                  <span className={styles.personnageRole}>{p.role}</span>
                  <span className={`${styles.badges} ${styles.personnageBadges}`}>
                    <span className={`${styles.badge} ${styles.personnageVoix}`}>
                      {nomVoix(p.voix)}
                    </span>
                    {p.actif ? null : (
                      <span className={`${styles.badge} ${styles.etatHors}`}>
                        {fr.ville.horsLigne}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <DialogueEdition
        ouvert={enEdition !== null}
        titre={t.modifierTitre}
        description={enEdition?.nom}
        large
        onFermer={() => setEdition(null)}
      >
        {enEdition ? (
          <FormulairePersonnage
            key={enEdition.cle}
            personnage={enEdition}
            voix={voix.data ?? []}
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

type Saisie = { nom: string; role: string; caractere: string; voix: string }

function FormulairePersonnage({
  personnage,
  voix,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  personnage: Personnage
  voix: readonly string[]
  enregistrement: boolean
  onEnregistrer: (valeur: Saisie) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const c = t.champs
  const [saisie, setSaisie] = useState<Saisie>({
    nom: personnage.nom,
    role: personnage.role,
    caractere: personnage.caractere,
    voix: personnage.voix,
  })
  const [erreurs, setErreurs] = useState<Partial<Record<keyof Saisie, ErreurTexte>>>({})
  const [incompris, setIncompris] = useState<readonly string[]>([])
  const commande = useMemo(
    () => commandePortrait(personnage.cle, personnage.apparence),
    [personnage.cle, personnage.apparence],
  )
  // The character's own voice is always offered, even if no one else speaks with it yet.
  const voixProposees = [...new Set([...voix, personnage.voix])]

  function changer(champ: keyof Saisie, valeur: string) {
    setSaisie((s) => ({ ...s, [champ]: valeur }))
    setErreurs((courantes) => {
      if (!(champ in courantes)) return courantes
      const reste = { ...courantes }
      delete reste[champ]
      return reste
    })
  }
  const erreur = (champ: keyof Saisie) => {
    const code = erreurs[champ]
    return code ? messageErreur({ code, max: null }) : null
  }

  return (
    <div className={styles.fiche}>
      <ApercuVille commande={commande} titre={fr.ville.apercu.portrait(personnage.nom)} portrait />
      <form
        className={styles.formulaire}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const lus = {
            nom: verifierTexte(saisie.nom, null),
            role: verifierTexte(saisie.role, null),
            caractere: verifierTexte(saisie.caractere, null),
          }
          const trouvees: Partial<Record<keyof Saisie, ErreurTexte>> = {}
          for (const [champ, lu] of Object.entries(lus) as Array<
            [keyof typeof lus, (typeof lus)[keyof typeof lus]]
          >)
            if (lu.erreur) trouvees[champ] = lu.erreur
          if (Object.keys(trouvees).length > 0) {
            setErreurs(trouvees)
            return
          }
          onEnregistrer({
            nom: lus.nom.valeur,
            role: lus.role.valeur,
            caractere: lus.caractere.valeur,
            voix: saisie.voix,
          })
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
            envoyer={(entree) =>
              dicterPersonnage(entree, {
                nom: saisie.nom.trim() || personnage.nom,
                role: saisie.role.trim() || personnage.role,
                caractere: saisie.caractere.trim() || personnage.caractere,
              })
            }
            onResultat={(r) => {
              setSaisie((s) => ({ ...s, ...r.personnage }))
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
          id={`${id}-role`}
          libelle={c.role}
          aide={c.roleAide}
          valeur={saisie.role}
          erreur={erreur('role')}
          onChange={(v) => changer('role', v)}
        />
        <ChampTexte
          id={`${id}-caractere`}
          libelle={c.caractere}
          valeur={saisie.caractere}
          lignes={4}
          erreur={erreur('caractere')}
          onChange={(v) => changer('caractere', v)}
        />
        <Champ id={`${id}-voix`} libelle={c.voix}>
          <div className={styles.voix}>
            <select
              id={`${id}-voix`}
              className="champ"
              value={saisie.voix}
              onChange={(e) => changer('voix', e.target.value)}
            >
              {voixProposees.map((v) => (
                <option key={v} value={v}>
                  {nomVoix(v)}
                </option>
              ))}
            </select>
            <EcouterVoix
              voix={saisie.voix}
              texte={t.ecoute.echantillon(
                saisie.nom.trim() || personnage.nom,
                saisie.role.trim() || personnage.role,
              )}
            />
          </div>
        </Champ>
        <div className={styles.pied}>
          <button type="submit" className="bouton bouton-principal" disabled={enregistrement}>
            {fr.commun.enregistrer}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
            {fr.commun.annuler}
          </button>
        </div>
      </form>
    </div>
  )
}
