import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'

import { fr } from '../../fr'
import type { EntreeAssistant } from '../../services/assistant'
import styles from './Dictee.module.css'
import { horloge, useEnregistreur } from './useEnregistreur'

const t = fr.dictee

/**
 * The first half of every dictation: Rebecca speaks, or writes, or both, and asks for drafts.
 * The page then shows the drafts its own way, since a rule, an exercise and a défi are not
 * corrected the same way.
 */
export function SaisieDictee<R>({
  intro,
  exemple,
  libelleProposer,
  envoyer,
  onResultat,
  attente = t.attente,
  erreur = t.erreur,
  sansMots = false,
}: {
  intro: string
  exemple: string
  libelleProposer: string
  envoyer: (entree: EntreeAssistant) => Promise<R>
  onResultat: (resultat: R) => void
  /** How long the answer may take, when the page knows it takes longer than usual. */
  attente?: string
  /** What a failure says, when the page asks for one thing rather than for proposals. */
  erreur?: string
  /** True when the request stands without her words (a choice she made beside them). */
  sansMots?: boolean
}) {
  const id = useId()
  const micro = useEnregistreur()
  const [texte, setTexte] = useState('')
  const dictee = useMutation({
    mutationFn: () => envoyer({ audio: micro.audio, texte }),
    onSuccess: onResultat,
  })
  const pret = sansMots || micro.audio !== null || texte.trim() !== ''

  return (
    <div className={styles.saisie}>
      {intro === '' ? null : <p className={styles.intro}>{intro}</p>}

      <div className={styles.micro} data-etat={micro.etat}>
        <button
          type="button"
          className={styles.boutonMicro}
          aria-label={micro.etat === 'enCours' ? t.arreter : t.parler}
          aria-pressed={micro.etat === 'enCours'}
          disabled={dictee.isPending}
          onClick={() => (micro.etat === 'enCours' ? micro.arreter() : void micro.demarrer())}
        >
          {micro.etat === 'enCours' ? <CarreStop /> : <Micro />}
        </button>
        <div className={styles.microTextes}>
          {micro.etat === 'enCours' ? (
            <>
              <span className={styles.direct} role="status">
                {t.enCours(horloge(micro.duree))}
              </span>
              <span className={styles.microAide}>{t.arreterAide}</span>
            </>
          ) : micro.etat === 'pret' ? (
            <>
              <span className={styles.pret}>{t.pret(horloge(micro.duree))}</span>
              <button type="button" className={styles.lien} onClick={micro.effacer}>
                {t.effacer}
              </button>
            </>
          ) : (
            <>
              <span className={styles.microTitre}>{t.parler}</span>
              <span className={styles.microAide}>{t.parlerAide}</span>
            </>
          )}
        </div>
      </div>
      {micro.etat === 'refuse' ? <p className="erreur-champ">{t.micRefuse}</p> : null}

      <div className={styles.ecrit}>
        <label htmlFor={`${id}-texte`} className="etiquette">
          {t.ouEcrire}
        </label>
        <textarea
          id={`${id}-texte`}
          className="champ"
          rows={3}
          placeholder={exemple}
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
        />
      </div>

      {dictee.isError ? (
        <p className="erreur-champ" role="alert">
          {erreur}
        </p>
      ) : null}

      <div className={styles.pied}>
        <button
          type="button"
          className="bouton bouton-principal"
          disabled={!pret || micro.etat === 'enCours' || dictee.isPending}
          onClick={() => dictee.mutate()}
        >
          {dictee.isPending ? t.analyse : libelleProposer}
        </button>
        {dictee.isPending ? <span className={styles.attente}>{attente}</span> : null}
      </div>
    </div>
  )
}

/** What she said, as heard, folded: she opens it when a draft surprises her. */
export function Transcription({ texte }: { texte: string }) {
  if (texte.trim() === '') return null
  return (
    <details className={styles.transcription}>
      <summary>{t.ceQueTuAsDit}</summary>
      <p>{texte}</p>
    </details>
  )
}

/** Her sentences that gave nothing, quoted, so she sees what was left aside. */
export function Incompris({ titre, phrases }: { titre: string; phrases: readonly string[] }) {
  if (phrases.length === 0) return null
  return (
    <div className={styles.incompris}>
      <p className="etiquette">{titre}</p>
      {phrases.map((phrase) => (
        <p key={phrase} className={styles.citation}>
          {'« '}
          {phrase}
          {' »'}
        </p>
      ))}
    </div>
  )
}

/** Her words a draft came from. */
export function Citation({ texte }: { texte: string }) {
  if (texte.trim() === '') return null
  return (
    <span className={styles.citation}>
      {'« '}
      {texte}
      {' »'}
    </span>
  )
}

function Micro() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CarreStop() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
    </svg>
  )
}
