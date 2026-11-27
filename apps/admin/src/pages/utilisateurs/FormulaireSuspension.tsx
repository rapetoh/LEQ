import { useId, useState } from 'react'
import { fr } from '../../fr'
import styles from '../banques/Banques.module.css'

const u = fr.utilisateurs

/**
 * The reason, then the suspension. Shared by the people's page and the reports' page, so a
 * suspension reads and works the same from both. The dialog around it stays open until the write
 * lands: a failed suspension keeps the reason under the eyes of the person who typed it.
 */
export function FormulaireSuspension({
  prenom,
  motifInitial = '',
  enCours,
  onSuspendre,
  onAnnuler,
}: {
  prenom: string | null
  /** What the reason starts as: a report's own reason, for instance. */
  motifInitial?: string
  enCours: boolean
  onSuspendre: (motif: string) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [motif, setMotif] = useState(motifInitial)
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
      <p>{u.suspendreMessage(prenom ?? u.laPersonne)}</p>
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
