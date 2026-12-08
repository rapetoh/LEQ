import { useId, useState } from 'react'
import { fr } from '../../fr'
import type { Erreurs } from '../../modele/defis'
import {
  bandeVierge,
  CHEMINS_MESURES_V1,
  cleCritereLibre,
  elementVierge,
  estCheminConnu,
  PREFIXE_PAR_TYPE,
  validerCritere,
  type CritereEditable,
  type SaisieCritere,
} from '../../modele/grille'
import { Champ, Nombre } from '../banques/FormulaireDefi'
import styles from '../banques/Banques.module.css'
import { libelleMesure } from './mesures'

/** The measures by their French name, so the one she looks for is where she expects it. */
const MESURES_PAR_NOM = [...CHEMINS_MESURES_V1].sort((a, b) =>
  libelleMesure(a).localeCompare(libelleMesure(b), 'fr'),
)

type Props = {
  initiale: SaisieCritere
  ordre: number
  /**
   * The keys of the other criteria of the version, when this one is new: its key is written
   * from its name and never shown. Null when an existing criterion is edited, which keeps its own.
   */
  clesPrises: readonly string[] | null
  enregistrement: boolean
  onEnregistrer: (valeur: CritereEditable) => void
  onAnnuler: () => void
  /** On a criterion that exists: removes it, after a confirmation the page asks. */
  onSupprimer?: () => void
}

/** One criterion: its texts, its maximum, and the elements (a measure, its bands, a weight). */
export function FormulaireCritere({
  initiale,
  ordre,
  clesPrises,
  enregistrement,
  onEnregistrer,
  onAnnuler,
  onSupprimer,
}: Props) {
  const id = useId()
  const [saisie, setSaisie] = useState<SaisieCritere>(initiale)
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const g = fr.grille.champs
  const erreur = (champ: string) => {
    const code = erreurs[champ]
    return code ? fr.banques.erreurs[code] : null
  }
  const changer = (modif: (s: SaisieCritere) => SaisieCritere) => {
    setSaisie(modif)
    setErreurs({})
  }
  const changerElement = (
    i: number,
    modif: (e: SaisieCritere['elements'][number]) => SaisieCritere['elements'][number],
  ) => changer((s) => ({ ...s, elements: s.elements.map((e, k) => (k === i ? modif(e) : e)) }))

  return (
    <form
      className={`carte ${styles.formulaire}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const resultat = validerCritere(
          clesPrises ? { ...saisie, cle: cleCritereLibre(saisie.nom, clesPrises) } : saisie,
          ordre,
        )
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          return
        }
        onEnregistrer(resultat.valeur)
      }}
    >
      <div className={styles.grilleChamps}>
        <Champ id={`${id}-nom`} libelle={g.nom} erreur={erreur('nom')}>
          <input
            id={`${id}-nom`}
            className="champ"
            value={saisie.nom}
            onChange={(e) => changer((s) => ({ ...s, nom: e.target.value }))}
            aria-invalid={erreurs.nom ? 'true' : undefined}
          />
        </Champ>
        <Champ id={`${id}-max`} libelle={g.scoreMax} erreur={erreur('score_max')}>
          <Nombre
            id={`${id}-max`}
            valeur={saisie.score_max}
            invalide={Boolean(erreurs.score_max)}
            onChange={(v) => changer((s) => ({ ...s, score_max: v }))}
          />
        </Champ>
      </div>
      {/* Four axes are computed from the audio, two are judged by the model against Rebecca's
          reference. A judged axis has no bands to set: what holds it in place from one take to
          the next is the pair of worked examples. */}
      <Champ id={`${id}-source`} libelle={g.source} erreur={erreur('source')}>
        <select
          id={`${id}-source`}
          className="champ"
          value={saisie.source}
          onChange={(e) =>
            changer((s) => ({
              ...s,
              source: e.target.value === 'jugement' ? 'jugement' : 'mesure',
            }))
          }
        >
          <option value="mesure">{g.sourceMesure}</option>
          <option value="jugement">{g.sourceJugement}</option>
        </select>
      </Champ>
      <Champ
        id={`${id}-definition`}
        libelle={g.definition}
        aide={g.definitionAide}
        erreur={erreur('definition')}
      >
        <textarea
          id={`${id}-definition`}
          className="champ"
          rows={2}
          value={saisie.definition}
          onChange={(e) => changer((s) => ({ ...s, definition: e.target.value }))}
          aria-invalid={erreurs.definition ? 'true' : undefined}
        />
      </Champ>

      {saisie.source === 'jugement' ? (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiquette">{g.exemples}</legend>
          <p className={styles.aide}>{g.exemplesAide}</p>
          <Champ id={`${id}-cinq`} libelle={g.exempleCinq} erreur={erreur('exemple_cinq')}>
            <textarea
              id={`${id}-cinq`}
              className="champ"
              rows={3}
              value={saisie.exemple_cinq}
              onChange={(e) => changer((s) => ({ ...s, exemple_cinq: e.target.value }))}
              aria-invalid={erreurs.exemple_cinq ? 'true' : undefined}
            />
          </Champ>
          <Champ id={`${id}-deux`} libelle={g.exempleDeux} erreur={erreur('exemple_deux')}>
            <textarea
              id={`${id}-deux`}
              className="champ"
              rows={3}
              value={saisie.exemple_deux}
              onChange={(e) => changer((s) => ({ ...s, exemple_deux: e.target.value }))}
              aria-invalid={erreurs.exemple_deux ? 'true' : undefined}
            />
          </Champ>
        </fieldset>
      ) : (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiquette">{g.elements}</legend>
          {erreur('elements') ? <p className="erreur-champ">{erreur('elements')}</p> : null}
          <div className={styles.appuis}>
            {saisie.elements.map((element, i) => (
              <div key={i} className="carte" style={{ padding: 14, display: 'grid', gap: 10 }}>
                <div className={styles.grilleChamps}>
                  <Champ
                    id={`${id}-mesure-${i}`}
                    libelle={g.mesure}
                    erreur={erreur(`elements.${i}.mesure`)}
                  >
                    <select
                      id={`${id}-mesure-${i}`}
                      className="champ"
                      value={
                        estCheminConnu(element.mesure) &&
                        !element.mesure.startsWith(PREFIXE_PAR_TYPE)
                          ? element.mesure
                          : PREFIXE_PAR_TYPE
                      }
                      onChange={(e) =>
                        changerElement(i, (el) => ({
                          ...el,
                          mesure:
                            e.target.value === PREFIXE_PAR_TYPE
                              ? `${PREFIXE_PAR_TYPE}euh`
                              : e.target.value,
                        }))
                      }
                    >
                      {MESURES_PAR_NOM.map((chemin) => (
                        <option key={chemin} value={chemin}>
                          {libelleMesure(chemin)}
                        </option>
                      ))}
                      <option value={PREFIXE_PAR_TYPE}>{g.parType}</option>
                    </select>
                  </Champ>
                  {element.mesure.startsWith(PREFIXE_PAR_TYPE) ? (
                    <Champ id={`${id}-mot-${i}`} libelle={g.mot}>
                      <input
                        id={`${id}-mot-${i}`}
                        className="champ"
                        value={element.mesure.slice(PREFIXE_PAR_TYPE.length)}
                        onChange={(e) =>
                          changerElement(i, (el) => ({
                            ...el,
                            mesure: `${PREFIXE_PAR_TYPE}${e.target.value}`,
                          }))
                        }
                      />
                    </Champ>
                  ) : null}
                  <Champ
                    id={`${id}-poids-${i}`}
                    libelle={g.poids}
                    erreur={erreur(`elements.${i}.poids`)}
                  >
                    <Nombre
                      id={`${id}-poids-${i}`}
                      valeur={element.poids}
                      invalide={Boolean(erreurs[`elements.${i}.poids`])}
                      onChange={(v) => changerElement(i, (el) => ({ ...el, poids: v }))}
                    />
                  </Champ>
                </div>
                <div>
                  <span className="etiquette">{g.bandes}</span>
                  <p className={styles.aide}>{g.bandesAide}</p>
                  {erreur(`elements.${i}.bandes`) ? (
                    <p className="erreur-champ">{erreur(`elements.${i}.bandes`)}</p>
                  ) : null}
                  <div className={styles.appuis}>
                    <div className={`${styles.palier} ${styles.palierTete}`} aria-hidden="true">
                      <span />
                      <span>{g.colonneDe}</span>
                      <span>{g.colonneA}</span>
                      <span>{g.colonneNote}</span>
                    </div>
                    {element.bandes.map((bande, j) => (
                      <div key={j} className={styles.palier}>
                        <span className={styles.appuiNumero}>{j + 1}</span>
                        <input
                          className="champ"
                          aria-label={g.minPalier(j + 1)}
                          placeholder={g.min}
                          value={bande.min}
                          aria-invalid={
                            erreurs[`elements.${i}.bandes.${j}.min`] ? 'true' : undefined
                          }
                          onChange={(e) =>
                            changerElement(i, (el) => ({
                              ...el,
                              bandes: el.bandes.map((b, k) =>
                                k === j ? { ...b, min: e.target.value } : b,
                              ),
                            }))
                          }
                        />
                        <input
                          className="champ"
                          aria-label={g.maxPalier(j + 1)}
                          placeholder={g.max}
                          value={bande.max}
                          aria-invalid={
                            erreurs[`elements.${i}.bandes.${j}.max`] ? 'true' : undefined
                          }
                          onChange={(e) =>
                            changerElement(i, (el) => ({
                              ...el,
                              bandes: el.bandes.map((b, k) =>
                                k === j ? { ...b, max: e.target.value } : b,
                              ),
                            }))
                          }
                        />
                        <input
                          className="champ"
                          aria-label={g.notePalier(j + 1)}
                          placeholder={g.score}
                          value={bande.score}
                          aria-invalid={
                            erreurs[`elements.${i}.bandes.${j}.score`] ? 'true' : undefined
                          }
                          onChange={(e) =>
                            changerElement(i, (el) => ({
                              ...el,
                              bandes: el.bandes.map((b, k) =>
                                k === j ? { ...b, score: e.target.value } : b,
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="bouton bouton-discret"
                          aria-label={g.retirerBande(j + 1)}
                          onClick={() =>
                            changerElement(i, (el) => ({
                              ...el,
                              bandes: el.bandes.filter((_b, k) => k !== j),
                            }))
                          }
                        >
                          ×
                        </button>
                        {['min', 'max', 'score'].map((champ) =>
                          erreur(`elements.${i}.bandes.${j}.${champ}`) ? (
                            <p
                              key={champ}
                              className="erreur-champ"
                              style={{ gridColumn: '1 / -1' }}
                            >
                              {erreur(`elements.${i}.bandes.${j}.${champ}`)}
                            </p>
                          ) : null,
                        )}
                      </div>
                    ))}
                  </div>
                  <div className={styles.formulaireInline} style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="bouton bouton-secondaire"
                      onClick={() =>
                        changerElement(i, (el) => ({
                          ...el,
                          bandes: [...el.bandes, bandeVierge()],
                        }))
                      }
                    >
                      {g.ajouterBande}
                    </button>
                    <button
                      type="button"
                      className="bouton bouton-discret"
                      onClick={() =>
                        changer((s) => ({ ...s, elements: s.elements.filter((_e, k) => k !== i) }))
                      }
                    >
                      {g.retirerElement}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="bouton bouton-secondaire"
            style={{ marginTop: 8 }}
            onClick={() => changer((s) => ({ ...s, elements: [...s.elements, elementVierge()] }))}
          >
            {g.ajouterElement}
          </button>
        </fieldset>
      )}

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
            {fr.grille.supprimer}
          </button>
        ) : null}
      </div>
    </form>
  )
}
