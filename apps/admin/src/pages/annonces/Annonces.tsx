import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import type { Annonce, NouvelleAnnonce } from '@leq/domaine'
import { ChampImage } from '../../composants/ChampImage'
import { DialogueConfirmation } from '../../composants/Dialogue'
import { DicteeFormulaire } from '../../composants/dictee/DicteeFormulaire'
import { Echec, Squelette, Vide } from '../../composants/Etats'
import { FeuilleDate } from '../../composants/Lignes'
import lignes from '../../composants/Lignes.module.css'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import { lireAnnonce } from '../../modele/annonces'
import {
  chargerAnnonces,
  chargerAnnoncesDuMois,
  cleRequeteAnnonces,
  cleRequeteAnnoncesDuMois,
  dicterAnnonce,
  ErreurAnnonce,
  publierAnnonce,
  retirerAnnonce,
} from '../../services/annonces'
import { chargerConfiguration, cleRequeteConfiguration } from '../../services/configuration'
import { Champ } from '../banques/FormulaireDefi'
import { ApercuNotification } from './ApercuNotification'
import local from './Annonces.module.css'
import styles from '../banques/Banques.module.css'

const a = fr.annonces
const MAX_TITRE = 80
const MAX_CORPS = 240

const formaterDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  )
const formaterHeure = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' }).format(new Date(iso))

/** Compose and send an announcement; the cap and the filter are the database's. */
export function Annonces() {
  const id = useId()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const annonces = useQuery({ queryKey: cleRequeteAnnonces, queryFn: chargerAnnonces })
  const duMois = useQuery({ queryKey: cleRequeteAnnoncesDuMois, queryFn: chargerAnnoncesDuMois })
  const configuration = useQuery({
    queryKey: cleRequeteConfiguration,
    queryFn: chargerConfiguration,
  })
  const plafond = Number(
    configuration.data?.find((c) => c.cle === 'plafond_annonces_par_mois')?.valeur ?? 2,
  )

  const [titre, setTitre] = useState('')
  const [corps, setCorps] = useState('')
  const [image, setImage] = useState<string | null>(null)
  // A sent announcement starts a new form: the dictation opens again on it.
  const [envoyees, setEnvoyees] = useState(0)
  const [erreurs, setErreurs] = useState<Record<string, string>>({})
  const [aConfirmer, setAConfirmer] = useState<NouvelleAnnonce | null>(null)
  const [aRetirer, setARetirer] = useState<Annonce | null>(null)

  const retrait = useMutation({
    mutationFn: retirerAnnonce,
    onSuccess: () => {
      notifier({ type: 'succes', message: a.annonceRetiree })
      void clientRequetes.invalidateQueries({ queryKey: cleRequeteAnnonces })
    },
    onError: () => notifier({ type: 'erreur', message: a.erreurRetrait }),
  })

  const envoi = useMutation({
    mutationFn: publierAnnonce,
    onSuccess: () => {
      notifier({ type: 'succes', message: a.envoyee })
      setTitre('')
      setCorps('')
      setImage(null)
      setEnvoyees((n) => n + 1)
      void clientRequetes.invalidateQueries({ queryKey: cleRequeteAnnonces })
      return clientRequetes.invalidateQueries({ queryKey: cleRequeteAnnoncesDuMois })
    },
    onError: (erreur: Error) => {
      const refus = erreur instanceof ErreurAnnonce ? erreur.refus : null
      notifier({
        type: 'erreur',
        message: refus ? a.plafondAtteint : a.erreur,
        details: erreur.message,
      })
      void clientRequetes.invalidateQueries({ queryKey: cleRequeteAnnoncesDuMois })
    },
  })

  const restantes = duMois.data === undefined ? null : Math.max(plafond - duMois.data, 0)

  function soumettre(e: React.FormEvent) {
    e.preventDefault()
    const lu = lireAnnonce({ titre, corps, image })
    if (!lu.success) {
      const prochaines: Record<string, string> = {}
      for (const probleme of lu.error.issues) prochaines[String(probleme.path[0])] = a.erreurChamp
      setErreurs(prochaines)
      // A refusal on something that is not a field on screen is said, never swallowed.
      if (Object.keys(prochaines).some((champ) => champ !== 'titre' && champ !== 'corps'))
        notifier({ type: 'erreur', message: a.erreur, details: lu.error.message })
      return
    }
    setErreurs({})
    // It cannot be taken back once it has left: asked once, with what it does.
    setAConfirmer(lu.data)
  }

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{a.titre}</h1>
          {restantes !== null ? <p>{a.restantes(restantes)}</p> : null}
        </div>
      </header>

      <div className="deux-colonnes">
        <form
          className={`carte ${styles.formulaire} ${local.formulaire}`}
          noValidate
          onSubmit={soumettre}
        >
          <DicteeFormulaire
            key={envoyees}
            ouverte={titre === '' && corps === ''}
            libelleOuvrir={titre === '' && corps === '' ? a.dictee.ouvrir : a.dictee.modifier}
            libelleFermer={a.dictee.fermer}
            intro={titre === '' && corps === '' ? a.dictee.intro : a.dictee.introModifier}
            exemple={a.dictee.exemple}
            libelleProposer={a.dictee.proposer}
            erreur={a.dictee.erreur}
            envoyer={(entree) =>
              dicterAnnonce(
                titre === '' && corps === ''
                  ? entree
                  : { ...entree, parametres: { brouillon: { titre, corps } } },
              )
            }
            onResultat={({ brouillon }) => {
              setTitre(brouillon.titre)
              setCorps(brouillon.corps)
              setErreurs({})
            }}
          />
          <Champ id={`${id}-titre`} libelle={a.champs.titre} erreur={erreurs.titre ?? null}>
            <input
              id={`${id}-titre`}
              className="champ"
              value={titre}
              maxLength={MAX_TITRE}
              onChange={(e) => setTitre(e.target.value)}
              aria-invalid={erreurs.titre ? 'true' : undefined}
              aria-describedby={`${id}-titre-aide`}
            />
            <p id={`${id}-titre-aide`} className={local.aideLigne}>
              <span>{a.champs.titreAide}</span>
              <Compteur n={titre.length} max={MAX_TITRE} />
            </p>
          </Champ>
          <Champ id={`${id}-corps`} libelle={a.champs.corps} erreur={erreurs.corps ?? null}>
            <textarea
              id={`${id}-corps`}
              className="champ"
              rows={3}
              value={corps}
              maxLength={MAX_CORPS}
              onChange={(e) => setCorps(e.target.value)}
              aria-invalid={erreurs.corps ? 'true' : undefined}
              aria-describedby={`${id}-corps-aide`}
            />
            <p id={`${id}-corps-aide`} className={local.aideLigne}>
              <span>{a.champs.corpsAide}</span>
              <Compteur n={corps.length} max={MAX_CORPS} />
            </p>
          </Champ>
          <ChampImage
            usage="annonces"
            valeur={image}
            onChange={setImage}
            libelle={a.champs.image}
            aide={a.champs.imageAide}
          />
          <div className={styles.piedFormulaire}>
            <div>
              <button
                type="submit"
                className="bouton bouton-principal"
                disabled={envoi.isPending || restantes === 0}
              >
                {a.envoyer}
              </button>
            </div>
          </div>
        </form>
        <ApercuNotification titre={titre} corps={corps} />
      </div>

      <section aria-labelledby={`${id}-historique`} className={local.section}>
        <h2 id={`${id}-historique`}>{a.historique}</h2>
        {annonces.isPending ? (
          <Squelette lignes={2} />
        ) : annonces.isError ? (
          <Echec
            titre={a.erreurChargement}
            detail={annonces.error.message}
            action={
              <button
                type="button"
                className="bouton bouton-secondaire"
                onClick={() => void annonces.refetch()}
              >
                {fr.commun.reessayer}
              </button>
            }
          />
        ) : annonces.data.length === 0 ? (
          <Vide icone="annonces" titre={a.vide} />
        ) : (
          <div className={`carte ${lignes.liste}`}>
            {annonces.data.map((annonce) => (
              <div key={annonce.id} className={lignes.ligne}>
                <FeuilleDate iso={annonce.envoyee_le} libelle={formaterDate(annonce.envoyee_le)} />
                <div className={lignes.corps}>
                  <span className={lignes.titre}>{annonce.titre}</span>
                  <p className={lignes.texte}>{annonce.corps}</p>
                  <p className={lignes.meta}>
                    {annonce.destinataires === null
                      ? formaterHeure(annonce.envoyee_le)
                      : `${formaterHeure(annonce.envoyee_le)} · ${a.bilan(annonce.envoyes, annonce.destinataires, annonce.echecs)}`}
                  </p>
                </div>
                <div className={lignes.cote}>
                  {annonce.retiree_le ? (
                    <div className={lignes.pastilles}>
                      <span className={lignes.pastille}>{a.retiree}</span>
                    </div>
                  ) : (
                    <>
                      {annonce.destinataires === null ? (
                        <div className={lignes.pastilles}>
                          <span className={lignes.pastille}>{a.enCours}</span>
                        </div>
                      ) : null}
                      <button
                        type="button"
                        className="bouton bouton-secondaire"
                        disabled={retrait.isPending}
                        onClick={() => setARetirer(annonce)}
                      >
                        {a.retirer}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <DialogueConfirmation
        ouvert={aConfirmer !== null}
        titre={a.confirmerTitre}
        message={a.confirmerMessage}
        libelleConfirmer={a.confirmer}
        libelleAnnuler={a.revenir}
        onConfirmer={() => {
          if (aConfirmer) envoi.mutate(aConfirmer)
          setAConfirmer(null)
        }}
        onAnnuler={() => setAConfirmer(null)}
      />
      <DialogueConfirmation
        ouvert={aRetirer !== null}
        titre={aRetirer ? a.retirerTitre(aRetirer.titre) : ''}
        message={a.retirerMessage}
        libelleConfirmer={a.retirer}
        libelleAnnuler={a.revenir}
        onConfirmer={() => {
          if (aRetirer) retrait.mutate(aRetirer.id)
          setARetirer(null)
        }}
        onAnnuler={() => setARetirer(null)}
      />
    </div>
  )
}

/** How much room is left, shown once the field is nearly full. */
function Compteur({ n, max }: { n: number; max: number }) {
  if (n < max * 0.6) return null
  return (
    <span className={`${local.compteur} ${n >= max * 0.9 ? local.compteurProche : ''}`}>
      {fr.annonces.compteur(n, max)}
    </span>
  )
}
