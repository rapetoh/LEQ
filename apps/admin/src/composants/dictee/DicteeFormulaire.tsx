import { useState } from 'react'

import type { EntreeAssistant } from '../../services/assistant'
import styles from './DicteeFormulaire.module.css'
import { SaisieDictee, Transcription } from './SaisieDictee'

/**
 * Dictation at the top of a form that writes one thing (an announcement, a workshop, a reward):
 * she speaks, the form below fills with the draft, she corrects it and saves it as she would a
 * form typed by hand. Open on a blank form, where speaking is the quickest way in; folded on a
 * form already filled, where she dictates what changes and the rest is kept.
 */
export function DicteeFormulaire<R extends { texte: string }>({
  ouverte: ouverteAuDepart,
  libelleOuvrir,
  libelleFermer,
  intro,
  exemple,
  libelleProposer,
  erreur,
  envoyer,
  onResultat,
}: {
  ouverte: boolean
  libelleOuvrir: string
  libelleFermer: string
  intro: string
  exemple: string
  libelleProposer: string
  /** What a failure says: this page asks for one thing, not for proposals. */
  erreur: string
  envoyer: (entree: EntreeAssistant) => Promise<R>
  onResultat: (resultat: R) => void
}) {
  const [ouverte, setOuverte] = useState(ouverteAuDepart)
  const [dit, setDit] = useState<string | null>(null)

  if (!ouverte)
    return (
      <div className={styles.ferme}>
        <button type="button" className="bouton bouton-secondaire" onClick={() => setOuverte(true)}>
          <Micro />
          {libelleOuvrir}
        </button>
        {dit ? <Transcription texte={dit} /> : null}
      </div>
    )

  return (
    <div className={styles.ouvert}>
      <SaisieDictee
        intro={intro}
        exemple={exemple}
        libelleProposer={libelleProposer}
        erreur={erreur}
        envoyer={envoyer}
        onResultat={(resultat) => {
          onResultat(resultat)
          setDit(resultat.texte)
          setOuverte(false)
        }}
      />
      <button
        type="button"
        className={`bouton bouton-discret ${styles.fermer}`}
        onClick={() => setOuverte(false)}
      >
        {libelleFermer}
      </button>
    </div>
  )
}

function Micro() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
