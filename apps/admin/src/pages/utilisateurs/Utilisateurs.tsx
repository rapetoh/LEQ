import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { NOMS_REGION, type FormuleDetail, type Profil } from '@leq/domaine'
import { DialogueConfirmation } from '../../composants/Dialogue'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { BarreOutils, Echec, Filtres, Squelette, Vide } from '../../composants/Etats'
import { Icone } from '../../composants/Icone'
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
import offreStyles from './Offre.module.css'

const u = fr.utilisateurs

function formaterDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso))
}

const SUPABASE = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')
const urlAvatar = (chemin: string | null) =>
  chemin ? `${SUPABASE}/storage/v1/object/public/avatars/${chemin}` : null

type Filtre = 'tous' | 'suspendus' | 'admins'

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
  const [filtre, setFiltre] = useState<Filtre>('tous')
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
  const visibles = tous.filter((p) => {
    if (filtre === 'suspendus' && p.suspendu_le === null) return false
    if (filtre === 'admins' && p.role !== 'admin') return false
    if (terme === '') return true
    const email = comptes.data?.get(p.id)?.email ?? ''
    return (p.prenom ?? '').toLowerCase().includes(terme) || email.toLowerCase().includes(terme)
  })
  const nombreSuspendus = tous.filter((p) => p.suspendu_le !== null).length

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
            { cle: 'tous', libelle: u.filtres.tous },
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

      {profils.isPending ? (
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
          <Vide marque="⌕" titre={fr.etats.aucunResultat} texte={fr.etats.aucunResultatTexte} />
        ) : (
          <Vide marque="·" titre={u.vides[filtre]} />
        )
      ) : (
        <div className={`carte ${lignes.liste}`}>
          {visibles.map((p) => {
            const compte = comptes.data?.get(p.id)
            const meta = [u.depuis(formaterDate(p.cree_le))]
            if (p.region) meta.push(NOMS_REGION[p.region])
            if (p.suspendu_le) meta.push(u.suspenduLe(formaterDate(p.suspendu_le)))
            const motif = motifsOuverts.get(p.id)
            if (motif) meta.push(motif)
            const offerte = offreDe(lignesAbonnements, p.id, maintenant)
            return (
              <div key={p.id} className={`${lignes.ligne} ${p.suspendu_le ? lignes.eteinte : ''}`}>
                <Vignette
                  ronde
                  calme={p.prenom === null}
                  url={urlAvatar(p.avatar_chemin)}
                  initiale={p.prenom?.charAt(0).toLocaleUpperCase('fr-FR') ?? ''}
                >
                  {p.prenom === null && !p.avatar_chemin ? (
                    <Icone nom="utilisateurs" taille={18} />
                  ) : undefined}
                </Vignette>
                <div className={lignes.corps}>
                  <span className={lignes.titre}>{p.prenom ?? u.sansPrenom}</span>
                  {compte?.email ? (
                    <p className={lignes.texte}>{compte.email}</p>
                  ) : compte?.anonyme ? (
                    <p className={lignes.texte}>{u.pasInscrit}</p>
                  ) : null}
                  <p className={lignes.meta}>{meta.join(' · ')}</p>
                </div>
                <div className={lignes.cote}>
                  {p.role === 'admin' || p.suspendu_le || offerte ? (
                    <div className={lignes.pastilles}>
                      {p.role === 'admin' ? (
                        <span className={lignes.pastilleSucces}>{u.admin}</span>
                      ) : null}
                      {offerte ? (
                        <span className={lignes.pastilleSucces}>
                          {u.offre.enCours(
                            nomFormule(offerte.formule),
                            offerte.jusquA ? dateLongue(offerte.jusquA) : null,
                          )}
                        </span>
                      ) : null}
                      {p.suspendu_le ? (
                        <span className={lignes.pastilleCalme}>{u.suspendu}</span>
                      ) : null}
                    </div>
                  ) : null}
                  {p.role === 'admin' ? null : (
                    <div className={lignes.actions}>
                      {offerte ? (
                        <button
                          type="button"
                          className="bouton bouton-discret"
                          onClick={() => setARetirer(p)}
                        >
                          {u.offre.retirer}
                        </button>
                      ) : offrables.length > 0 &&
                        abonnements.isSuccess &&
                        compte &&
                        !compte.anonyme ? (
                        <button
                          type="button"
                          className="bouton bouton-discret"
                          onClick={() => setAOffrir(p)}
                        >
                          {u.offre.offrir(
                            offrables.length === 1 ? offrables[0]!.nom : u.offre.uneFormule,
                          )}
                        </button>
                      ) : null}
                      {p.suspendu_le ? (
                        <button
                          type="button"
                          className="bouton bouton-secondaire"
                          disabled={reactivation.isPending}
                          onClick={() => reactivation.mutate(p.id)}
                        >
                          {u.reactiver}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="bouton bouton-discret"
                          onClick={() => setASuspendre(p)}
                        >
                          {u.suspendre}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <DialogueEdition
        ouvert={aSuspendre !== null}
        titre={u.suspendreTitre(aSuspendre?.prenom ?? null)}
        onFermer={() => setASuspendre(null)}
      >
        {aSuspendre ? (
          <FormulaireSuspension
            // A fresh form per person: a reason typed for someone else never pre-fills it.
            key={aSuspendre.id}
            profil={aSuspendre}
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

function FormulaireSuspension({
  profil,
  enCours,
  onSuspendre,
  onAnnuler,
}: {
  profil: Profil
  enCours: boolean
  onSuspendre: (motif: string) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [motif, setMotif] = useState('')
  return (
    <form
      className={styles.formulaire}
      style={{ padding: 0 }}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (motif.trim() !== '') onSuspendre(motif.trim())
      }}
    >
      <p>{u.suspendreMessage(profil.prenom ?? u.laPersonne)}</p>
      <div>
        <label htmlFor={`${id}-motif`} className="etiquette">
          {u.motif}
        </label>
        <textarea
          id={`${id}-motif`}
          className="champ"
          rows={3}
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
        />
      </div>
      <div className={styles.piedFormulaire}>
        <div>
          <button
            type="submit"
            className="bouton bouton-danger"
            disabled={motif.trim() === '' || enCours}
          >
            {u.suspendre}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
            {fr.commun.annuler}
          </button>
        </div>
      </div>
    </form>
  )
}
