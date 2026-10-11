import { useId } from 'react'

import { Interrupteur } from '../../composants/Interrupteur'
import { fr } from '../../fr'
import type { EntreeConfiguration } from '../../modele/configuration'
import { ApercuReglement } from './ApercuReglement'
import { AFFICHAGE } from './sections'
import { estModifie, texteDeValeur, validerSaisie, type Saisie } from './validation'
import styles from './Configuration.module.css'

type Props = {
  ligne: EntreeConfiguration
  /** The value being edited, or undefined when the row is untouched. */
  saisie: Saisie | undefined
  desactive: boolean
  /** A unit that depends on another setting (« sur 30 »), in place of the fixed one. */
  unite?: string
  onSaisie: (cle: string, saisie: Saisie | undefined) => void
}

/**
 * One setting: its name in Rebecca's words, a help line when one is needed, then the field in
 * the unit people use. The technical key is not shown: it was internal vocabulary on her page.
 *
 * The row holds no save button. Editing many settings and pressing save twenty-four times was
 * the shape of the old page; the bar at the bottom of the page saves them together.
 */
export function LigneConfiguration({
  ligne,
  saisie,
  desactive,
  unite: uniteImposee,
  onSaisie,
}: Props) {
  const idChamp = useId()
  const courante = saisie ?? texteDeValeur(ligne.cle, ligne.type, ligne.valeur)
  const modifie = saisie !== undefined && estModifie(ligne.cle, ligne.type, ligne.valeur, courante)
  const validation = validerSaisie(ligne.cle, ligne.type, courante)
  const erreur = modifie && !validation.ok ? validation.erreur : null
  const texte = fr.configuration.reglages[ligne.cle]
  const libelle = texte?.libelle ?? ligne.description
  const unite = uniteImposee ?? texte?.unite ?? null
  const liste = AFFICHAGE[ligne.cle]?.liste === true
  const long = AFFICHAGE[ligne.cle]?.long === true

  const changer = (valeur: Saisie) => {
    onSaisie(
      ligne.cle,
      estModifie(ligne.cle, ligne.type, ligne.valeur, valeur) ? valeur : undefined,
    )
  }

  return (
    <div
      className={styles.ligne}
      data-modifie={modifie ? 'true' : undefined}
      data-long={long ? 'true' : undefined}
    >
      <div className={styles.libelle}>
        <label htmlFor={idChamp} className={styles.description}>
          {libelle}
        </label>
        {texte?.aide ? <p className={styles.aide}>{texte.aide}</p> : null}
      </div>

      <div className={styles.champ}>
        {ligne.type === 'booleen' ? (
          <Interrupteur
            id={idChamp}
            actif={courante === true}
            libelle={libelle}
            disabled={desactive}
            onChange={changer}
          />
        ) : long ? (
          <>
            <textarea
              id={idChamp}
              className="champ"
              rows={14}
              value={String(courante)}
              aria-invalid={erreur !== null}
              disabled={desactive}
              onChange={(e) => changer(e.target.value)}
            />
            <p className={styles.compteur}>
              {fr.configuration.caracteres(String(courante).length, 8000)}
            </p>
            {ligne.cle === 'reglement_concours' ? (
              <ApercuReglement texte={String(courante)} />
            ) : null}
          </>
        ) : liste ? (
          <textarea
            id={idChamp}
            className="champ"
            rows={4}
            value={String(courante)}
            aria-invalid={erreur !== null}
            disabled={desactive}
            onChange={(e) => changer(e.target.value)}
          />
        ) : ligne.type === 'json' ? (
          <textarea
            id={idChamp}
            className="champ champ-mono"
            rows={4}
            value={String(courante)}
            aria-invalid={erreur !== null}
            disabled={desactive}
            onChange={(e) => changer(e.target.value)}
          />
        ) : (
          <div className={styles.champAvecUnite}>
            <input
              id={idChamp}
              className={ligne.type === 'nombre' ? 'champ champ-mono' : 'champ'}
              type="text"
              inputMode={ligne.type === 'nombre' ? 'decimal' : 'url'}
              value={String(courante)}
              aria-invalid={erreur !== null}
              disabled={desactive}
              onChange={(e) => changer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') onSaisie(ligne.cle, undefined)
              }}
            />
            {unite ? <span className={styles.unite}>{unite}</span> : null}
          </div>
        )}
        {erreur ? <p className="erreur-champ">{erreur}</p> : null}
      </div>

      <div className={styles.actions}>
        {modifie ? (
          <button
            type="button"
            className="bouton bouton-icone"
            title={fr.configuration.champ.annulerPour(libelle)}
            aria-label={fr.configuration.champ.annulerPour(libelle)}
            disabled={desactive}
            onClick={() => onSaisie(ligne.cle, undefined)}
          >
            ↺
          </button>
        ) : null}
      </div>
    </div>
  )
}
