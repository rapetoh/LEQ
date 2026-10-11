import { useState } from 'react'
import { fr } from '../../fr'
import styles from './Banques.module.css'

const NOUVELLE = '\u0000nouvelle'

/**
 * The compétence of a défi or an exercise, picked from those the bank already uses. The app
 * matches the two on the exact word, so typing it each time is how a match silently broke; a new
 * one is still possible, and is written once.
 */
export function ChoixCompetence({
  id,
  valeur,
  connues,
  invalide,
  onChange,
}: {
  id: string
  valeur: string
  connues: readonly string[]
  invalide: boolean
  onChange: (valeur: string) => void
}) {
  const c = fr.banques.champs
  const [nouvelle, setNouvelle] = useState(valeur !== '' && !connues.includes(valeur))

  return (
    <div className={styles.pile}>
      <select
        id={id}
        className="champ"
        value={nouvelle ? NOUVELLE : valeur}
        aria-invalid={invalide && !nouvelle ? 'true' : undefined}
        onChange={(e) => {
          if (e.target.value === NOUVELLE) {
            setNouvelle(true)
            onChange('')
          } else {
            setNouvelle(false)
            onChange(e.target.value)
          }
        }}
      >
        <option value="" disabled>
          {c.choisirCompetence}
        </option>
        {connues.map((competence) => (
          <option key={competence} value={competence}>
            {competence}
          </option>
        ))}
        <option value={NOUVELLE}>{c.nouvelleCompetence}</option>
      </select>
      {nouvelle ? (
        <input
          className="champ"
          aria-label={c.nomCompetence}
          placeholder={c.nomCompetence}
          autoFocus
          value={valeur}
          aria-invalid={invalide ? 'true' : undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => {
            const propre = e.target.value.trim()
            const majuscule = propre.charAt(0).toLocaleUpperCase('fr-FR') + propre.slice(1)
            if (majuscule !== e.target.value) onChange(majuscule)
          }}
        />
      ) : null}
    </div>
  )
}
