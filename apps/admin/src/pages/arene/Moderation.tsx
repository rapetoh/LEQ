import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CategorieModeration, StatutPrisePublique } from '@leq/domaine'
import { useEffect, useId, useState } from 'react'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { Echec, Filtres, Squelette, Vide } from '../../composants/Etats'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  chargerModeration,
  cleRequeteModeration,
  lirePriseARelire,
  modererPrise,
  urlAudioPrise,
  type PriseAModerer,
} from '../../services/arene'
import styles from '../banques/Banques.module.css'
import propres from './Moderation.module.css'

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

type Filtre = StatutPrisePublique | 'tous'
const FILTRES: readonly Filtre[] = ['signalee', 'publiee', 'retiree', 'tous']

/**
 * The moderation of chapter 11, as the cahier actually describes it: takes are live on send, the
 * screening holds the ones it flagged, and Rebecca withdraws what has no place here. Sexual
 * content, harassment of real people and what is illegal go; politics, religion and ethics stay.
 * She listens, reads the transcript and the reason the filter gave, then decides; the person is
 * told either way.
 */
export function Moderation() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const prises = useQuery({ queryKey: cleRequeteModeration, queryFn: chargerModeration })
  const [filtre, setFiltre] = useState<Filtre>('signalee')
  const [ouverte, setOuverte] = useState<string | null>(null)
  const [aRetirer, setARetirer] = useState<PriseAModerer | null>(null)

  const decision = useMutation({
    mutationFn: ({
      id,
      statut,
      motif,
    }: {
      id: string
      statut: 'publiee' | 'retiree'
      motif?: string
    }) => modererPrise(id, statut, motif),
    onSuccess: () => {
      notifier({ type: 'succes', message: fr.moderation.traite })
      void clientRequetes.invalidateQueries({ queryKey: ['tableau_de_bord'] })
      return clientRequetes.invalidateQueries({ queryKey: cleRequeteModeration })
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: fr.moderation.erreur, details: erreur.message }),
  })

  const toutes = prises.data ?? []
  const lignes = toutes.filter((p) => filtre === 'tous' || p.statut === filtre)
  const aRelire = toutes.filter((p) => p.statut === 'signalee').length

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{fr.moderation.titre}</h1>
          <p>{fr.moderation.intro}</p>
        </div>
      </header>

      <div className="barre-outils">
        <Filtres
          libelle={fr.moderation.filtres.libelle}
          valeur={filtre}
          onChange={(valeur) => {
            setFiltre(valeur)
            setOuverte(null)
          }}
          options={FILTRES.map((cle) => ({
            cle,
            libelle:
              cle === 'signalee'
                ? fr.etats.avecNombre(fr.moderation.filtres.signalee, aRelire)
                : fr.moderation.filtres[cle],
          }))}
        />
      </div>

      {prises.isPending ? (
        <Squelette lignes={3} />
      ) : prises.isError ? (
        <Echec titre={fr.moderation.erreurChargement} detail={prises.error.message} />
      ) : lignes.length === 0 ? (
        <Vide
          icone={filtre === 'signalee' ? 'coche' : 'moderation'}
          titre={fr.moderation.vides[filtre]}
        />
      ) : (
        <div className={`carte ${styles.liste}`}>
          {lignes.map((prise) => (
            <div key={prise.id} className={propres.bloc}>
              <div
                className={`${propres.ligne} ${prise.statut === 'retiree' ? styles.ligneInactive : ''}`}
              >
                <div className={propres.texte}>
                  <span className={styles.titre}>{prise.sujet ?? fr.moderation.sansSujet}</span>
                  <p className={styles.detail}>
                    {[
                      fr.moderation.contextes[prise.contexte],
                      formatDate.format(new Date(prise.cree_le)),
                      prise.motif_retrait ? fr.moderation.motifLigne(prise.motif_retrait) : null,
                      prise.audio_supprime_le ? fr.moderation.audioSupprime : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {/* The chip above already names the status when the list shows only one. */}
                {filtre === 'tous' ? (
                  <div className={styles.badges}>
                    <span
                      className={
                        prise.statut === 'publiee'
                          ? styles.badgeValide
                          : prise.statut === 'retiree'
                            ? styles.badgeInactif
                            : styles.badge
                      }
                    >
                      {fr.moderation.statuts[prise.statut]}
                    </span>
                  </div>
                ) : null}
                <div className={propres.actions}>
                  <button
                    type="button"
                    className="bouton bouton-secondaire"
                    aria-expanded={ouverte === prise.id}
                    onClick={() => setOuverte(ouverte === prise.id ? null : prise.id)}
                  >
                    {ouverte === prise.id ? fr.commun.fermer : fr.moderation.relire}
                  </button>
                  {prise.statut !== 'publiee' && !prise.audio_supprime_le ? (
                    <button
                      type="button"
                      className="bouton bouton-secondaire"
                      disabled={decision.isPending}
                      onClick={() => decision.mutate({ id: prise.id, statut: 'publiee' })}
                    >
                      {fr.moderation.publier}
                    </button>
                  ) : null}
                  {prise.statut !== 'retiree' ? (
                    <button
                      type="button"
                      className="bouton bouton-discret"
                      disabled={decision.isPending}
                      onClick={() => setARetirer(prise)}
                    >
                      {fr.moderation.retirer}
                    </button>
                  ) : null}
                </div>
              </div>
              {ouverte === prise.id ? <Relecture prise={prise} /> : null}
            </div>
          ))}
        </div>
      )}

      {/* A dialog rather than a form under the list: on a long list, « Retirer » on the first
          row opened a form out of sight, at the bottom of the page. */}
      <DialogueEdition
        ouvert={aRetirer !== null}
        titre={fr.moderation.retirerTitre}
        description={
          aRetirer?.audio_supprime_le
            ? fr.moderation.retirerAideSansAudio
            : fr.moderation.retirerAide
        }
        onFermer={() => setARetirer(null)}
      >
        {aRetirer ? (
          <Retrait
            enCours={decision.isPending}
            onRetirer={(motif) =>
              decision.mutate(
                { id: aRetirer.id, statut: 'retiree', motif },
                {
                  // Same as suspension: the reason must not survive a failed write and land on
                  // the next take, so the dialog closes only once the decision is saved.
                  onSuccess: () => {
                    setARetirer(null)
                    setOuverte(null)
                  },
                },
              )
            }
            onAnnuler={() => setARetirer(null)}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function Retrait({
  enCours,
  onRetirer,
  onAnnuler,
}: {
  enCours: boolean
  onRetirer: (motif: string) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [motif, setMotif] = useState('')
  return (
    <form
      className={styles.formulaire}
      style={{ padding: 0 }}
      onSubmit={(e) => {
        e.preventDefault()
        if (motif.trim() !== '') onRetirer(motif.trim())
      }}
    >
      <div>
        <label htmlFor={`${id}-motif`} className="etiquette">
          {fr.moderation.motif}
        </label>
        <input
          id={`${id}-motif`}
          className="champ"
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
        />
      </div>
      <div className={styles.piedFormulaire}>
        <div>
          <button
            type="submit"
            className="bouton bouton-principal"
            disabled={motif.trim() === '' || enCours}
          >
            {fr.moderation.retirer}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
            {fr.commun.annuler}
          </button>
        </div>
      </div>
    </form>
  )
}

/**
 * What Rebecca reviews: the audio of that take, the reason the filter gave, and the transcript.
 * Loaded only when she opens the row: a signed URL and a transcript are read for one take at a
 * time, never for the whole list.
 */
function Relecture({ prise }: { prise: PriseAModerer }) {
  const lecture = useQuery({
    queryKey: ['prise_a_relire', prise.id],
    queryFn: () => lirePriseARelire(prise.id),
  })
  const [url, setUrl] = useState<string | null>(null)
  const [erreurAudio, setErreurAudio] = useState<string | null>(null)

  useEffect(() => {
    let vivant = true
    if (!prise.chemin_audio || prise.audio_supprime_le) return
    urlAudioPrise(prise.chemin_audio)
      .then((u) => {
        if (vivant) setUrl(u)
      })
      .catch((erreur: Error) => {
        if (vivant) setErreurAudio(erreur.message)
      })
    return () => {
      vivant = false
    }
  }, [prise.chemin_audio, prise.audio_supprime_le])

  const verdict = lecture.data?.moderation ?? null
  return (
    <div className={propres.relecture}>
      <div className={propres.colonne}>
        {/* The row already says « audio supprimé »: nothing to listen to, no line to say so. */}
        {!prise.chemin_audio || prise.audio_supprime_le ? null : (
          <>
            <span className="etiquette">{fr.moderation.ecouter}</span>
            {url ? (
              <audio controls preload="metadata" src={url} className={propres.lecteur} />
            ) : erreurAudio ? (
              <p className={styles.detail}>{fr.moderation.audioErreur}</p>
            ) : (
              <p className={styles.detail}>{fr.commun.chargement}</p>
            )}
          </>
        )}

        <span className="etiquette">{fr.moderation.filtre}</span>
        {lecture.isPending ? (
          <p className={styles.detail}>{fr.commun.chargement}</p>
        ) : verdict === null ? (
          <p className={styles.detail}>{fr.moderation.nonFiltree}</p>
        ) : verdict.signalee ? (
          <ul className={propres.motifs}>
            {verdict.categories.map((categorie: CategorieModeration) => (
              <li key={categorie} className={styles.badge}>
                {fr.moderation.motifs[categorie]}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.detail}>{fr.moderation.filtreRas}</p>
        )}
      </div>

      <div className={propres.colonne}>
        <span className="etiquette">
          {lecture.data?.prenom
            ? fr.moderation.transcriptionDe(lecture.data.prenom)
            : fr.moderation.transcription}
        </span>
        {lecture.isPending ? (
          <p className={styles.detail}>{fr.commun.chargement}</p>
        ) : lecture.isError ? (
          <p className={styles.detail}>{fr.moderation.transcriptionErreur}</p>
        ) : lecture.data.texte && lecture.data.texte.trim() !== '' ? (
          <p className={propres.transcription}>{lecture.data.texte}</p>
        ) : (
          <p className={styles.detail}>{fr.moderation.transcriptionVide}</p>
        )}
      </div>
    </div>
  )
}
