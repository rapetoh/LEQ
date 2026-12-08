import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import {
  QUESTIONS_REGLE,
  type Defi,
  type LigneApercuParcours,
  type RegleParcoursEditable,
} from '@leq/domaine'

import { DialogueConfirmation } from '../../composants/Dialogue'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { Echec, Squelette, Vide } from '../../composants/Etats'
import { Interrupteur } from '../../composants/Interrupteur'
import { useNotifier } from '../../composants/toastContext'
import { Chevron, Ouvrir } from '../../composants/LigneOuvrable'
import { fr } from '../../fr'
import { numeroActe } from '../../modele/defis'
import type { Erreurs } from '../../modele/defis'
import {
  actesSansDefiCommun,
  defisJamaisAjoutes,
  MESURES_REGLE,
  mesuresEnJson,
  mesuresUtilisees,
  reglesParDefi,
  saisieDepuisRegle,
  saisieRegleVierge,
  validerRegle,
  VALEURS_PAR_QUESTION,
  type MesureRegle,
  type QuestionRegle,
  type RegleParcours,
  type SaisieRegle,
} from '../../modele/parcours'
import {
  chargerDefis,
  chargerModelesActes,
  cleRequeteActes,
  cleRequeteDefis,
} from '../../services/defis'
import {
  apercuParcours,
  chargerRegles,
  cleRequeteRegles,
  creerRegle,
  modifierRegle,
  supprimerRegle,
} from '../../services/parcours'
import { Champ, Nombre } from '../banques/FormulaireDefi'
import { Dictee } from './Dictee'
import { condition, libelleReponse } from './phrases'
import styles from '../banques/Banques.module.css'
import local from './Parcours.module.css'

const t = fr.parcours

/**
 * Rebecca's path rules: which défis a person gets beyond the ones for everyone, from what they
 * answered at onboarding and what their diagnostic measured. The preview reads the rules through
 * the same database function that builds a real path.
 */
export function Parcours() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const actes = useQuery({ queryKey: cleRequeteActes, queryFn: chargerModelesActes })
  const defis = useQuery({ queryKey: cleRequeteDefis, queryFn: chargerDefis })
  const regles = useQuery({ queryKey: cleRequeteRegles, queryFn: chargerRegles })
  const [dictee, setDictee] = useState(false)
  const [edition, setEdition] = useState<{ id: string | null; defiId?: string } | null>(null)
  const [aSupprimer, setASupprimer] = useState<RegleParcours | null>(null)

  const invalider = () => clientRequetes.invalidateQueries({ queryKey: cleRequeteRegles })
  const enregistrement = useMutation({
    mutationFn: async ({ id, valeur }: { id: string | null; valeur: RegleParcoursEditable }) => {
      if (id === null) await creerRegle(valeur)
      else await modifierRegle({ id, valeur })
    },
    onSuccess: (_resultat, { id }) => {
      void invalider()
      notifier({ type: 'succes', message: id === null ? t.cree : t.enregistre })
      setEdition(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message }),
  })
  const suppression = useMutation({
    mutationFn: supprimerRegle,
    onSuccess: () => {
      void invalider()
      notifier({ type: 'succes', message: t.supprime })
      setASupprimer(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreurSuppression, details: erreur.message }),
  })

  const chargement = actes.isPending || defis.isPending || regles.isPending
  const erreur = actes.error ?? defis.error ?? regles.error
  const listeDefis = defis.data ?? []
  const listeRegles = regles.data ?? []
  const enEdition =
    edition?.id != null ? (listeRegles.find((r) => r.id === edition.id) ?? null) : null
  const titreActe = (ordre: number) =>
    t.acte(
      numeroActe(actes.data ?? [], ordre),
      actes.data?.find((a) => a.ordre === ordre)?.titre ?? '',
    )

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
          <p>
            {t.reserver} <Link to="/defis">{t.versDefis}</Link>
          </p>
        </div>
        <div className={local.boutonsEntete}>
          <button
            type="button"
            className="bouton bouton-secondaire"
            disabled={chargement || Boolean(erreur)}
            onClick={() => setDictee(true)}
          >
            {t.dictee.ouvrir}
          </button>
          <button
            type="button"
            className="bouton bouton-principal"
            disabled={chargement || Boolean(erreur)}
            onClick={() => setEdition({ id: null })}
          >
            {t.creer}
          </button>
        </div>
      </header>

      {chargement ? (
        <Squelette lignes={4} />
      ) : erreur ? (
        <Echec titre={t.erreurChargement} detail={erreur.message} />
      ) : (
        <>
          <Alertes
            actes={actesSansDefiCommun(actes.data ?? [], listeDefis).map((a) =>
              t.acteSansCommun(titreActe(a.ordre)),
            )}
            defis={defisJamaisAjoutes(listeDefis, listeRegles)}
            onAjouter={(defi) => setEdition({ id: null, defiId: defi.id })}
          />

          {listeRegles.length === 0 ? (
            <Vide icone="parcours" titre={t.vide} />
          ) : (
            <section className={local.section}>
              {reglesParDefi(listeDefis, listeRegles).map(({ defi, regles: duDefi }) => (
                <div key={defi.id} className={styles.acte}>
                  <div className={styles.acteEntete}>
                    <div className={styles.acteTitres}>
                      <span className={styles.acteNumero}>{titreActe(defi.ordre_acte)}</span>
                      <h2 className={local.titreDefi}>{defi.titre}</h2>
                      {defi.obligatoire ? null : (
                        <span className={styles.badgeInactif}>{fr.banques.badges.reserve}</span>
                      )}
                    </div>
                  </div>
                  <div className={`carte ${styles.liste}`}>
                    {duDefi.map((regle) => (
                      <div
                        key={regle.id}
                        className={`${local.ligne} ligne-ouvrable ${regle.actif ? '' : styles.ligneInactive}`}
                      >
                        <Ouvrir
                          onClick={() => setEdition({ id: regle.id })}
                          className={local.condition}
                        >
                          {condition(regle)}
                        </Ouvrir>
                        <div className={styles.badges}>
                          <span className={styles.badgeValide}>{t.effets[regle.effet]}</span>
                          {regle.actif ? null : (
                            <span className={styles.badgeInactif}>{fr.banques.badges.inactif}</span>
                          )}
                        </div>
                        <Chevron />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          <Apercu regles={listeRegles} titreActe={titreActe} />
        </>
      )}

      <DialogueEdition
        ouvert={edition !== null}
        titre={edition?.id == null ? t.creerTitre : t.modifierTitre}
        onFermer={() => setEdition(null)}
      >
        {edition !== null && (edition.id === null || enEdition) ? (
          <FormulaireRegle
            key={edition.id ?? `nouvelle-${edition.defiId ?? ''}`}
            initiale={
              enEdition ? saisieDepuisRegle(enEdition) : saisieRegleVierge(edition.defiId ?? '')
            }
            defis={listeDefis.filter((d) => d.actif || d.id === enEdition?.defi_id)}
            titreActe={titreActe}
            enregistrement={enregistrement.isPending}
            onEnregistrer={(valeur) => enregistrement.mutate({ id: edition.id, valeur })}
            onAnnuler={() => setEdition(null)}
            {...(enEdition
              ? {
                  onSupprimer: () => {
                    setEdition(null)
                    setASupprimer(enEdition)
                  },
                }
              : {})}
          />
        ) : null}
      </DialogueEdition>

      <DialogueEdition
        ouvert={dictee}
        titre={t.dictee.titre}
        large
        onFermer={() => setDictee(false)}
      >
        {dictee ? (
          <Dictee
            defis={listeDefis}
            regles={listeRegles}
            onEnregistre={(n) => {
              void invalider()
              void clientRequetes.invalidateQueries({ queryKey: cleRequeteDefis })
              notifier({ type: 'succes', message: t.dictee.enregistre(n) })
              setDictee(false)
            }}
          />
        ) : null}
      </DialogueEdition>

      <DialogueConfirmation
        ouvert={aSupprimer !== null}
        titre={t.supprimerTitre}
        libelleConfirmer={t.supprimer}
        libelleAnnuler={fr.commun.annuler}
        onConfirmer={() => aSupprimer && suppression.mutate(aSupprimer.id)}
        onAnnuler={() => setASupprimer(null)}
      />
    </div>
  )
}

function Alertes({
  actes,
  defis,
  onAjouter,
}: {
  actes: string[]
  defis: Defi[]
  onAjouter: (defi: Defi) => void
}) {
  if (actes.length === 0 && defis.length === 0) return null
  return (
    <div className={local.alertes} role="note">
      {actes.map((texte) => (
        <p key={texte}>{texte}</p>
      ))}
      {defis.map((defi) => (
        <div key={defi.id} className={local.alerte}>
          <p>{t.jamaisAjoute(defi.titre)}</p>
          <button
            type="button"
            className="bouton bouton-secondaire"
            onClick={() => onAjouter(defi)}
          >
            {t.creer}
          </button>
        </div>
      ))}
    </div>
  )
}

function FormulaireRegle({
  initiale,
  defis,
  titreActe,
  enregistrement,
  onEnregistrer,
  onAnnuler,
  onSupprimer,
}: {
  initiale: SaisieRegle
  defis: Defi[]
  titreActe: (ordre: number) => string
  enregistrement: boolean
  onEnregistrer: (valeur: RegleParcoursEditable) => void
  onAnnuler: () => void
  /** Only for a rule that exists: deleting is done from its own window, not from the list. */
  onSupprimer?: () => void
}) {
  const id = useId()
  const [saisie, setSaisie] = useState<SaisieRegle>(initiale)
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const c = t.champs
  const changer = (modification: Partial<SaisieRegle>) => {
    setSaisie((courante) => ({ ...courante, ...modification }))
    setErreurs({})
  }
  const erreur = (champ: string) => {
    const code = erreurs[champ]
    return code ? fr.banques.erreurs[code] : null
  }
  const defiChoisi = defis.find((d) => d.id === saisie.defi_id)
  const mesure = t.mesures[saisie.mesure]

  return (
    <form
      className={`carte ${styles.formulaire}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const resultat = validerRegle(saisie)
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <Champ
        id={`${id}-defi`}
        libelle={c.defi}
        erreur={erreur('defi_id')}
        {...(defiChoisi?.obligatoire && saisie.effet === 'inclure' ? { aide: c.dejaCommun } : {})}
      >
        <select
          id={`${id}-defi`}
          className="champ"
          value={saisie.defi_id}
          onChange={(e) => changer({ defi_id: e.target.value })}
          aria-invalid={erreurs.defi_id ? 'true' : undefined}
        >
          <option value="" disabled>
            {c.choisirDefi}
          </option>
          {defis.map((defi) => (
            <option key={defi.id} value={defi.id}>
              {titreActe(defi.ordre_acte)} · {defi.titre}
            </option>
          ))}
        </select>
      </Champ>

      <Champ id={`${id}-source`} libelle={c.source}>
        <select
          id={`${id}-source`}
          className="champ"
          value={saisie.source}
          onChange={(e) => changer({ source: e.target.value === 'mesure' ? 'mesure' : 'reponse' })}
        >
          <option value="reponse">{c.sourceReponse}</option>
          <option value="mesure">{c.sourceMesure}</option>
        </select>
      </Champ>

      {saisie.source === 'reponse' ? (
        <div className={styles.grilleChamps}>
          <Champ id={`${id}-question`} libelle={c.question}>
            <select
              id={`${id}-question`}
              className="champ"
              value={saisie.question}
              onChange={(e) => {
                const question = e.target.value as QuestionRegle
                changer({ question, valeur: VALEURS_PAR_QUESTION[question][0] ?? '' })
              }}
            >
              {QUESTIONS_REGLE.map((question) => (
                <option key={question} value={question}>
                  {t.questions[question]}
                </option>
              ))}
            </select>
          </Champ>
          <Champ id={`${id}-reponse`} libelle={c.reponse} erreur={erreur('valeur')}>
            <select
              id={`${id}-reponse`}
              className="champ"
              value={saisie.valeur}
              onChange={(e) => changer({ valeur: e.target.value })}
            >
              {VALEURS_PAR_QUESTION[saisie.question].map((valeur) => (
                <option key={valeur} value={valeur}>
                  {libelleReponse(saisie.question, valeur)}
                </option>
              ))}
            </select>
          </Champ>
        </div>
      ) : (
        <div className={styles.grilleChamps}>
          <Champ id={`${id}-mesure`} libelle={c.mesure}>
            <select
              id={`${id}-mesure`}
              className="champ"
              value={saisie.mesure}
              onChange={(e) => changer({ mesure: e.target.value as MesureRegle })}
            >
              {MESURES_REGLE.map((m) => (
                <option key={m} value={m}>
                  {t.mesures[m].nom}
                </option>
              ))}
            </select>
          </Champ>
          <Champ id={`${id}-comparaison`} libelle={c.comparaison}>
            <select
              id={`${id}-comparaison`}
              className="champ"
              value={saisie.comparaison}
              onChange={(e) =>
                changer({
                  comparaison: e.target.value === 'en_dessous' ? 'en_dessous' : 'au_dessus',
                })
              }
            >
              <option value="au_dessus">{t.comparaisons.au_dessus}</option>
              <option value="en_dessous">{t.comparaisons.en_dessous}</option>
            </select>
          </Champ>
          <Champ
            id={`${id}-seuil`}
            libelle={c.seuil}
            erreur={erreur('seuil')}
            {...('aide' in mesure ? { aide: mesure.aide } : {})}
          >
            <Nombre
              id={`${id}-seuil`}
              valeur={saisie.seuil}
              {...(mesure.unite ? { unite: mesure.unite } : {})}
              invalide={Boolean(erreurs.seuil)}
              onChange={(v) => changer({ seuil: v })}
            />
          </Champ>
        </div>
      )}

      <Champ id={`${id}-effet`} libelle={c.effet}>
        <select
          id={`${id}-effet`}
          className="champ"
          value={saisie.effet}
          onChange={(e) => changer({ effet: e.target.value === 'avancer' ? 'avancer' : 'inclure' })}
        >
          <option value="inclure">{c.effetInclure}</option>
          <option value="avancer">{c.effetAvancer}</option>
        </select>
      </Champ>

      <div className={styles.interrupteurLigne}>
        <Interrupteur
          id={`${id}-actif`}
          actif={saisie.actif}
          libelle={c.actif}
          onChange={(v) => changer({ actif: v })}
        />
        <div>
          <label htmlFor={`${id}-actif`} className="etiquette" style={{ marginBottom: 0 }}>
            {c.actif}
          </label>
          <p className={styles.aide}>{c.actifAide}</p>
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
        {onSupprimer ? (
          <button type="button" className="bouton bouton-discret-danger" onClick={onSupprimer}>
            {t.supprimer}
          </button>
        ) : null}
      </div>
    </form>
  )
}

function Apercu({
  regles,
  titreActe,
}: {
  regles: readonly RegleParcours[]
  titreActe: (ordre: number) => string
}) {
  const id = useId()
  const a = t.apercu
  const [contexte, setContexte] = useState<string>(VALEURS_PAR_QUESTION.contexte[0]!)
  const [blocage, setBlocage] = useState<string>(VALEURS_PAR_QUESTION.blocage[0]!)
  const [objectif, setObjectif] = useState<string>(VALEURS_PAR_QUESTION.objectif[0]!)
  const [valeurs, setValeurs] = useState<Partial<Record<MesureRegle, string>>>({})
  const lues = mesuresUtilisees(regles)
  const mesures = mesuresEnJson(Object.fromEntries(lues.map((m) => [m, valeurs[m] ?? ''])))
  const demande = { contexte, blocage, objectif, mesures }
  const apercu = useQuery({
    // The rules are part of the key: a rule saved above recomputes the preview below.
    queryKey: ['apercu_parcours', demande, regles],
    queryFn: () => apercuParcours(demande),
  })
  const reponses: [QuestionRegle, string, (v: string) => void][] = [
    ['contexte', contexte, setContexte],
    ['blocage', blocage, setBlocage],
    ['objectif', objectif, setObjectif],
  ]

  return (
    <section className={`carte ${local.apercu}`} aria-labelledby={`${id}-titre`}>
      <div>
        <h2 id={`${id}-titre`}>{a.titre}</h2>
        <p className={styles.aide}>{a.intro}</p>
      </div>
      <div className={local.reponses}>
        {reponses.map(([question, valeur, changer]) => (
          <Champ key={question} id={`${id}-${question}`} libelle={t.questions[question]}>
            <select
              id={`${id}-${question}`}
              className="champ"
              value={valeur}
              onChange={(e) => changer(e.target.value)}
            >
              {VALEURS_PAR_QUESTION[question].map((v) => (
                <option key={v} value={v}>
                  {libelleReponse(question, v)}
                </option>
              ))}
            </select>
          </Champ>
        ))}
      </div>
      {lues.length > 0 ? (
        <fieldset className={local.diagnostic}>
          <legend className="etiquette">{a.diagnostic}</legend>
          <p className={styles.aide}>{a.diagnosticAide}</p>
          <div className={styles.grilleChamps}>
            {lues.map((m) => (
              <Champ key={m} id={`${id}-${m}`} libelle={t.mesures[m].nom}>
                <Nombre
                  id={`${id}-${m}`}
                  valeur={valeurs[m] ?? ''}
                  {...(t.mesures[m].unite ? { unite: t.mesures[m].unite } : {})}
                  invalide={false}
                  onChange={(v) => setValeurs((courantes) => ({ ...courantes, [m]: v }))}
                />
              </Champ>
            ))}
          </div>
        </fieldset>
      ) : null}

      {apercu.isPending ? (
        <Squelette lignes={3} />
      ) : apercu.isError ? (
        <Echec titre={a.erreur} detail={apercu.error.message} />
      ) : apercu.data.length === 0 ? (
        <p className={styles.vide}>{a.vide}</p>
      ) : (
        <ResultatApercu lignes={apercu.data} regles={regles} titreActe={titreActe} />
      )}
    </section>
  )
}

function ResultatApercu({
  lignes,
  regles,
  titreActe,
}: {
  lignes: LigneApercuParcours[]
  regles: readonly RegleParcours[]
  titreActe: (ordre: number) => string
}) {
  const a = t.apercu
  const avancees = new Set(regles.filter((r) => r.effet === 'avancer').map((r) => r.id))
  const marque = (ligne: LigneApercuParcours) =>
    ligne.regles.some((r) => avancees.has(r)) ? a.avance : ligne.obligatoire ? null : a.ajoute
  const actes = [...new Set(lignes.map((l) => l.ordre_acte))]
  // The steps are numbered across the whole path, as the person walks it.
  const rang = new Map(lignes.map((l, i) => [l.defi_id, i + 1]))
  return (
    <div className={local.resultat}>
      <p className={`${styles.compte} ${local.resultatCompte}`}>{a.nombreDefis(lignes.length)}</p>
      {actes.map((ordre) => {
        const duActe = lignes.filter((l) => l.ordre_acte === ordre)
        return (
          <div key={ordre} className={local.acte}>
            <p className={styles.acteNumero}>{titreActe(ordre)}</p>
            <ol className={local.etapes}>
              {duActe.map((ligne) => (
                <li key={ligne.defi_id}>
                  <span className={local.rang}>{rang.get(ligne.defi_id)}</span>
                  <span className={local.etapeTitre}>{ligne.titre}</span>
                  {marque(ligne) ? (
                    <span className={styles.badgeValide}>{marque(ligne)}</span>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        )
      })}
    </div>
  )
}
