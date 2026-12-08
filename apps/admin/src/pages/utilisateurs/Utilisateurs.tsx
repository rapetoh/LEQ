import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { NOMS_REGION, type FormuleDetail, type Profil } from '@leq/domaine'
import { DialogueConfirmation } from '../../composants/Dialogue'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { BarreOutils, Echec, Filtres, Squelette, Vide } from '../../composants/Etats'
import { Icone } from '../../composants/Icone'
import { Chevron, Ouvrir } from '../../composants/LigneOuvrable'
import { Vignette } from '../../composants/Lignes'
import lignes from '../../composants/Lignes.module.css'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  dateLongue,
  DUREES_OFFRE,
  finOffre,
  formuleApresRetrait,
  formulesAOffrir,
  offreDe,
  type DureeOffre,
} from '../../modele/offres'
import { chargerFormules, cleRequeteFormules } from '../../services/formules'
import {
  chargerAbonnements,
  chargerComptes,
  type Compte,
  chargerProfils,
  chargerSuspensions,
  cleRequeteAbonnements,
  cleRequeteComptes,
  cleRequeteProfils,
  cleRequeteSuspensions,
  offrirFormule,
  reactiverCompte,
  retirerOffre,
  suspendreCompte,
} from '../../services/utilisateurs'
import styles from '../banques/Banques.module.css'
import { FormulaireSuspension } from './FormulaireSuspension'
import offreStyles from './Offre.module.css'
import fiche from './Fiche.module.css'

const u = fr.utilisateurs

function formaterDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso))
}

const SUPABASE = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')
const urlAvatar = (chemin: string | null) =>
  chemin ? `${SUPABASE}/storage/v1/object/public/avatars/${chemin}` : null

/**
 * Who opened the app without signing up has an account with no name and no address: nothing to
 * offer them or to tell them apart by. They have their own tab, out of the list of the people
 * Rebecca looks for.
 */
type Filtre = 'inscrits' | 'sans_inscription' | 'suspendus' | 'admins'

/**
 * The people with an account: a first name when they gave one, their address, their region, the
 * role and the state. Suspending is the one thing done here, and it says what it does when asked.
 */
export function Utilisateurs() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const profils = useQuery({ queryKey: cleRequeteProfils, queryFn: chargerProfils })
  const suspensions = useQuery({ queryKey: cleRequeteSuspensions, queryFn: chargerSuspensions })
  const ids = (profils.data ?? []).map((p) => p.id)
  const comptes = useQuery({
    queryKey: [...cleRequeteComptes, ...ids],
    queryFn: () => chargerComptes(ids),
    enabled: ids.length > 0,
  })
  const formules = useQuery({ queryKey: cleRequeteFormules, queryFn: chargerFormules })
  const abonnements = useQuery({ queryKey: cleRequeteAbonnements, queryFn: chargerAbonnements })
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState<Filtre>('inscrits')
  const [ouverte, setOuverte] = useState<string | null>(null)
  const [aSuspendre, setASuspendre] = useState<Profil | null>(null)
  const [aOffrir, setAOffrir] = useState<Profil | null>(null)
  const [aRetirer, setARetirer] = useState<Profil | null>(null)
  const maintenant = new Date()
  const offrables = formulesAOffrir(formules.data ?? [])
  const lignesAbonnements = abonnements.data ?? []
  const nomFormule = (cle: string) => formules.data?.find((f) => f.cle === cle)?.nom ?? cle

  const offre = useMutation({
    mutationFn: offrirFormule,
    onSuccess: (_rien, demande) => {
      const prenom = profils.data?.find((p) => p.id === demande.utilisateur)?.prenom ?? null
      notifier({ type: 'succes', message: u.offre.offert(nomFormule(demande.formule), prenom) })
      setAOffrir(null)
      return clientRequetes.invalidateQueries({ queryKey: cleRequeteAbonnements })
    },
    onError: (e: Error) =>
      notifier({ type: 'erreur', message: u.offre.erreur, details: e.message }),
  })
  const retrait = useMutation({
    mutationFn: retirerOffre,
    onSuccess: () => {
      notifier({ type: 'succes', message: u.offre.retire })
      setARetirer(null)
      return clientRequetes.invalidateQueries({ queryKey: cleRequeteAbonnements })
    },
    onError: (e: Error) =>
      notifier({ type: 'erreur', message: u.offre.erreurRetrait, details: e.message }),
  })
  const apresRetrait = aRetirer
    ? formuleApresRetrait(lignesAbonnements, aRetirer.id, formules.data ?? [], maintenant)
    : null
  const quiRetire = aRetirer?.prenom ?? u.laPersonne

  const invalider = () => {
    void clientRequetes.invalidateQueries({ queryKey: cleRequeteSuspensions })
    return clientRequetes.invalidateQueries({ queryKey: cleRequeteProfils })
  }
  const suspension = useMutation({
    mutationFn: ({ uid, motif }: { uid: string; motif: string }) => suspendreCompte(uid, motif),
    onSuccess: () => {
      notifier({ type: 'succes', message: u.suspenduFait })
      return invalider()
    },
    onError: (e: Error) => notifier({ type: 'erreur', message: u.erreur, details: e.message }),
  })
  const reactivation = useMutation({
    mutationFn: reactiverCompte,
    onSuccess: () => {
      notifier({ type: 'succes', message: u.reactive })
      return invalider()
    },
    onError: (e: Error) => notifier({ type: 'erreur', message: u.erreur, details: e.message }),
  })

  const motifsOuverts = new Map(
    (suspensions.data ?? [])
      .filter((s) => s.levee_le === null)
      .map((s) => [s.utilisateur_id, s.motif]),
  )
  const terme = recherche.trim().toLowerCase()
  const tous = profils.data ?? []
  const sansInscription = (p: Profil) => comptes.data?.get(p.id)?.anonyme === true
  const visibles = tous.filter((p) => {
    if (filtre === 'inscrits' && sansInscription(p)) return false
    if (filtre === 'sans_inscription' && !sansInscription(p)) return false
    if (filtre === 'suspendus' && p.suspendu_le === null) return false
    if (filtre === 'admins' && p.role !== 'admin') return false
    if (terme === '') return true
    const email = comptes.data?.get(p.id)?.email ?? ''
    return (p.prenom ?? '').toLowerCase().includes(terme) || email.toLowerCase().includes(terme)
  })
  const nombreSuspendus = tous.filter((p) => p.suspendu_le !== null).length
  const nombreSansInscription = tous.filter(sansInscription).length
  const enFiche = tous.find((p) => p.id === ouverte) ?? null
  /** The plan a person is on now, said as the row and the sheet say it. */
  const formuleDe = (p: Profil): { texte: string; payante: boolean } | null => {
    const offerte = offreDe(lignesAbonnements, p.id, maintenant)
    if (offerte) {
      return {
        texte: u.offre.enCours(
          nomFormule(offerte.formule),
          offerte.jusquA ? dateLongue(offerte.jusquA) : null,
        ),
        payante: true,
      }
    }
    const sinon = formuleApresRetrait(lignesAbonnements, p.id, formules.data ?? [], maintenant)
    if (!sinon) return null
    return sinon.parAbonnement
      ? { texte: u.fiche.parAbonnement(sinon.formule.nom), payante: true }
      : { texte: sinon.formule.nom, payante: false }
  }

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{u.titre}</h1>
        </div>
      </header>

      <BarreOutils recherche={recherche} onRecherche={setRecherche} placeholder={u.rechercher}>
        <Filtres
          valeur={filtre}
          libelle={u.filtrer}
          onChange={setFiltre}
          options={[
            { cle: 'inscrits', libelle: u.filtres.inscrits },
            {
              cle: 'sans_inscription',
              libelle: fr.etats.avecNombre(u.filtres.sans_inscription, nombreSansInscription),
            },
            {
              cle: 'suspendus',
              libelle: fr.etats.avecNombre(u.filtres.suspendus, nombreSuspendus),
            },
            { cle: 'admins', libelle: u.filtres.admins },
          ]}
        />
        {profils.isSuccess ? (
          <span className="compte pousse">{u.nombre(visibles.length)}</span>
        ) : null}
      </BarreOutils>

      {profils.isSuccess && (formules.error ?? abonnements.error) ? (
        <div className={offreStyles.alerte}>
          <Echec
            titre={u.offre.erreurChargement}
            detail={(formules.error ?? abonnements.error)?.message}
            action={
              <button
                type="button"
                className="bouton bouton-secondaire"
                onClick={() => {
                  void formules.refetch()
                  void abonnements.refetch()
                }}
              >
                {fr.commun.reessayer}
              </button>
            }
          />
        </div>
      ) : null}

      {/* Until the accounts are read, who signed up is not known and the list would reshuffle. */}
      {profils.isPending || (comptes.isPending && comptes.fetchStatus !== 'idle') ? (
        <Squelette lignes={6} />
      ) : profils.isError ? (
        <Echec
          titre={u.erreurChargement}
          detail={profils.error.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => void profils.refetch()}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : visibles.length === 0 ? (
        terme !== '' ? (
          <Vide
            icone="chercher"
            titre={fr.etats.aucunResultat}
            texte={fr.etats.aucunResultatTexte}
          />
        ) : (
          <Vide icone="utilisateurs" titre={u.vides[filtre]} />
        )
      ) : (
        <div className={`carte ${lignes.liste}`}>
          {visibles.map((p) => {
            const compte = comptes.data?.get(p.id)
            const meta = [u.depuis(formaterDate(p.cree_le))]
            if (p.region) meta.push(NOMS_REGION[p.region])
            const formule = formuleDe(p)
            return (
              <div
                key={p.id}
                className={`${lignes.ligne} ligne-ouvrable ${p.suspendu_le ? lignes.eteinte : ''}`}
              >
                <Portrait profil={p} />
                <div className={lignes.corps}>
                  <Ouvrir onClick={() => setOuverte(p.id)} className={lignes.titre}>
                    {p.prenom ?? u.sansPrenom}
                  </Ouvrir>
                  <TexteCompte compte={compte} />
                  <p className={lignes.meta}>{meta.join(' · ')}</p>
                </div>
                {p.role === 'admin' || p.suspendu_le || formule?.payante ? (
                  <div className={lignes.cote}>
                    <div className={lignes.pastilles}>
                      {p.role === 'admin' ? (
                        <span className={lignes.pastilleSucces}>{u.admin}</span>
                      ) : null}
                      {formule?.payante ? (
                        <span className={lignes.pastilleSucces}>{formule.texte}</span>
                      ) : null}
                      {p.suspendu_le ? (
                        <span className={lignes.pastilleCalme}>{u.suspendu}</span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                <Chevron />
              </div>
            )
          })}
        </div>
      )}

      <DialogueEdition
        ouvert={enFiche !== null}
        titre={enFiche?.prenom ?? u.sansPrenom}
        description={enFiche ? texteCompte(comptes.data?.get(enFiche.id)) : undefined}
        vignette={enFiche ? <Portrait profil={enFiche} /> : undefined}
        onFermer={() => setOuverte(null)}
      >
        {enFiche ? (
          <FichePersonne
            profil={enFiche}
            formule={formuleDe(enFiche)?.texte ?? null}
            motif={motifsOuverts.get(enFiche.id) ?? null}
            offrir={
              enFiche.role !== 'admin' &&
              !offreDe(lignesAbonnements, enFiche.id, maintenant) &&
              offrables.length > 0 &&
              abonnements.isSuccess &&
              comptes.data?.get(enFiche.id)?.anonyme === false
                ? u.offre.offrir(offrables.length === 1 ? offrables[0]!.nom : u.offre.uneFormule)
                : null
            }
            retirer={
              enFiche.role !== 'admin' &&
              offreDe(lignesAbonnements, enFiche.id, maintenant) !== null
            }
            reactivation={reactivation.isPending}
            onOffrir={() => {
              setOuverte(null)
              setAOffrir(enFiche)
            }}
            onRetirer={() => {
              setOuverte(null)
              setARetirer(enFiche)
            }}
            onSuspendre={() => {
              setOuverte(null)
              setASuspendre(enFiche)
            }}
            onReactiver={() => reactivation.mutate(enFiche.id)}
          />
        ) : null}
      </DialogueEdition>

      <DialogueEdition
        ouvert={aSuspendre !== null}
        titre={u.suspendreTitre(aSuspendre?.prenom ?? null)}
        onFermer={() => setASuspendre(null)}
      >
        {aSuspendre ? (
          <FormulaireSuspension
            // A fresh form per person: a reason typed for someone else never pre-fills it.
            key={aSuspendre.id}
            prenom={aSuspendre.prenom}
            enCours={suspension.isPending}
            onSuspendre={(motif) =>
              // The dialog stays open until the write lands, so a failed suspension keeps the
              // reason under the eyes of the person who typed it.
              suspension.mutate(
                { uid: aSuspendre.id, motif },
                { onSuccess: () => setASuspendre(null) },
              )
            }
            onAnnuler={() => setASuspendre(null)}
          />
        ) : null}
      </DialogueEdition>

      <DialogueEdition
        ouvert={aOffrir !== null}
        titre={u.offre.titre(
          offrables.length === 1 ? offrables[0]!.nom : u.offre.uneFormule,
          aOffrir?.prenom ?? null,
        )}
        description={aOffrir ? (comptes.data?.get(aOffrir.id)?.email ?? undefined) : undefined}
        onFermer={() => setAOffrir(null)}
      >
        {aOffrir ? (
          <FormulaireOffre
            key={aOffrir.id}
            profil={aOffrir}
            formules={offrables}
            enCours={offre.isPending}
            onOffrir={(formule, jusquA) =>
              offre.mutate({ utilisateur: aOffrir.id, formule, jusquA })
            }
            onAnnuler={() => setAOffrir(null)}
          />
        ) : null}
      </DialogueEdition>

      <DialogueConfirmation
        ouvert={aRetirer !== null && !retrait.isPending}
        titre={u.offre.retirerTitre}
        message={
          apresRetrait?.parAbonnement
            ? u.offre.retirerGarde(quiRetire, apresRetrait.formule.nom)
            : u.offre.retirerMessage(quiRetire, apresRetrait?.formule.nom ?? nomFormule('gratuit'))
        }
        libelleConfirmer={u.offre.retirer}
        libelleAnnuler={fr.commun.annuler}
        onConfirmer={() => {
          if (aRetirer) retrait.mutate(aRetirer.id)
        }}
        onAnnuler={() => setARetirer(null)}
      />
    </div>
  )
}

function Portrait({ profil }: { profil: Profil }) {
  return (
    <Vignette
      ronde
      calme={profil.prenom === null}
      url={urlAvatar(profil.avatar_chemin)}
      initiale={profil.prenom?.charAt(0).toLocaleUpperCase('fr-FR') ?? ''}
    >
      {profil.prenom === null && !profil.avatar_chemin ? (
        <Icone nom="utilisateurs" taille={18} />
      ) : undefined}
    </Vignette>
  )
}

/** How to reach the person, or that they never signed up. */
function texteCompte(compte: Compte | undefined): string | undefined {
  if (compte?.email) return compte.email
  return compte?.anonyme ? u.pasInscrit : undefined
}

function TexteCompte({ compte }: { compte: Compte | undefined }) {
  const texte = texteCompte(compte)
  return texte ? <p className={lignes.texte}>{texte}</p> : null
}

/**
 * One person: since when, where, their plan, and a suspension with its reason. What can be done
 * for them sits under it: give or take back a plan, suspend or reactivate. An admin has nothing to
 * act on.
 */
function FichePersonne({
  profil,
  formule,
  motif,
  offrir,
  retirer,
  reactivation,
  onOffrir,
  onRetirer,
  onSuspendre,
  onReactiver,
}: {
  profil: Profil
  formule: string | null
  motif: string | null
  /** The label of the offer button, or null when there is nothing to offer. */
  offrir: string | null
  retirer: boolean
  reactivation: boolean
  onOffrir: () => void
  onRetirer: () => void
  onSuspendre: () => void
  onReactiver: () => void
}) {
  const f = u.fiche
  const faits: Array<[string, string]> = [[f.depuis, formaterDate(profil.cree_le)]]
  if (profil.region) faits.push([f.region, NOMS_REGION[profil.region]])
  if (formule) faits.push([f.formule, formule])
  if (profil.role === 'admin') faits.push([f.role, u.admin])
  if (profil.suspendu_le) faits.push([f.suspenduLe, formaterDate(profil.suspendu_le)])
  if (profil.suspendu_le && motif) faits.push([f.motif, motif])

  return (
    <div className={fiche.fiche}>
      <dl className={fiche.faits}>
        {faits.map(([libelle, valeur]) => (
          <div key={libelle} className={fiche.fait}>
            <dt>{libelle}</dt>
            <dd>{valeur}</dd>
          </div>
        ))}
      </dl>
      {profil.role === 'admin' ? null : (
        <div className={fiche.actions}>
          {offrir ? (
            <button type="button" className="bouton bouton-principal" onClick={onOffrir}>
              {offrir}
            </button>
          ) : null}
          {retirer ? (
            <button type="button" className="bouton bouton-secondaire" onClick={onRetirer}>
              {u.offre.retirer}
            </button>
          ) : null}
          {profil.suspendu_le ? (
            <button
              type="button"
              className="bouton bouton-secondaire pousse"
              disabled={reactivation}
              onClick={onReactiver}
            >
              {u.reactiver}
            </button>
          ) : (
            <button
              type="button"
              className="bouton bouton-discret-danger pousse"
              onClick={onSuspendre}
            >
              {f.suspendre}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** The plan to give, for how long, and what the person will have. */
function FormulaireOffre({
  profil,
  formules,
  enCours,
  onOffrir,
  onAnnuler,
}: {
  profil: Profil
  formules: readonly FormuleDetail[]
  enCours: boolean
  onOffrir: (formule: string, jusquA: Date | null) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [formule, setFormule] = useState(formules[0]?.cle ?? '')
  const [duree, setDuree] = useState<DureeOffre | null>(null)
  const nom = formules.find((f) => f.cle === formule)?.nom ?? formule
  const fin = duree ? finOffre(duree, new Date()) : null
  return (
    <form
      className={offreStyles.formulaire}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        // Computed again on sending: the dialog may have stayed open past midnight.
        if (duree && formule) onOffrir(formule, finOffre(duree, new Date()))
      }}
    >
      {formules.length > 1 ? (
        <div>
          <label htmlFor={`${id}-formule`} className="etiquette">
            {u.offre.formule}
          </label>
          <select
            id={`${id}-formule`}
            className="champ"
            value={formule}
            onChange={(e) => setFormule(e.target.value)}
          >
            {formules.map((f) => (
              <option key={f.cle} value={f.cle}>
                {f.nom}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <fieldset className={offreStyles.choix}>
        <legend className="etiquette">{u.offre.duree}</legend>
        <div className={offreStyles.durees}>
          {DUREES_OFFRE.map((d) => (
            <label key={d} className={offreStyles.duree}>
              <input
                type="radio"
                name={`${id}-duree`}
                value={d}
                checked={duree === d}
                onChange={() => setDuree(d)}
              />
              {u.offre.durees[d]}
            </label>
          ))}
        </div>
      </fieldset>
      {duree ? (
        <p className={offreStyles.resume} role="status">
          {u.offre.resume(profil.prenom ?? u.laPersonne, nom, fin ? dateLongue(fin) : null)}
        </p>
      ) : null}
      <div className={offreStyles.pied}>
        <button
          type="submit"
          className="bouton bouton-principal"
          disabled={duree === null || formule === '' || enCours}
        >
          {u.offre.offrir(nom)}
        </button>
        <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
          {fr.commun.annuler}
        </button>
      </div>
    </form>
  )
}
