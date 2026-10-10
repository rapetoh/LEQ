import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'
import type { Defi, PropositionRegle, ReponseDictee } from '@leq/domaine'

import { fr } from '../../fr'
import { regleExisteDeja, type RegleParcours } from '../../modele/parcours'
import { modifierDefi } from '../../services/defis'
import { creerRegle, dicterRegles } from '../../services/parcours'
import styles from '../banques/Banques.module.css'
import local from './Parcours.module.css'
import { condition } from './phrases'
import { horloge, useEnregistreur } from './useEnregistreur'

const t = fr.parcours.dictee

/**
 * Rebecca says what she knows; the server suggests rules; she keeps the ones she agrees with.
 * Nothing is written before she presses save, and each suggestion is saved the way a rule built
 * by hand is.
 */
export function Dictee({
  defis,
  regles,
  onEnregistre,
}: {
  defis: readonly Defi[]
  regles: readonly RegleParcours[]
  onEnregistre: (n: number) => void
}) {
  const [resultat, setResultat] = useState<ReponseDictee | null>(null)
  return resultat === null ? (
    <Saisie onResultat={setResultat} />
  ) : (
    <Propositions
      resultat={resultat}
      defis={defis}
      regles={regles}
      onRecommencer={() => setResultat(null)}
      onEnregistre={onEnregistre}
    />
  )
}

function Saisie({ onResultat }: { onResultat: (r: ReponseDictee) => void }) {
  const id = useId()
  const micro = useEnregistreur()
  const [texte, setTexte] = useState('')
  const dictee = useMutation({
    mutationFn: () => dicterRegles({ audio: micro.audio, texte }),
    onSuccess: onResultat,
  })
  const pret = micro.audio !== null || texte.trim() !== ''

  return (
    <div className={`carte ${styles.formulaire}`}>
      <p>{t.intro}</p>

      <div className={local.micro}>
        {micro.etat === 'enCours' ? (
          <>
            <button type="button" className="bouton bouton-principal" onClick={micro.arreter}>
              {t.arreter}
            </button>
            <span className={local.direct} role="status">
              {t.enCours(horloge(micro.duree))}
            </span>
          </>
        ) : micro.etat === 'pret' ? (
          <>
            <span className={local.pret}>{t.pret(horloge(micro.duree))}</span>
            <button type="button" className="bouton bouton-discret" onClick={micro.effacer}>
              {t.effacer}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="bouton bouton-secondaire"
            onClick={() => void micro.demarrer()}
          >
            {t.parler}
          </button>
        )}
      </div>
      {micro.etat === 'refuse' ? <p className="erreur-champ">{t.micRefuse}</p> : null}

      <div className={styles.champ}>
        <label htmlFor={`${id}-texte`} className="etiquette">
          {t.ouEcrire}
        </label>
        <textarea
          id={`${id}-texte`}
          className="champ"
          rows={4}
          placeholder={t.exemple}
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
        />
      </div>

      {dictee.isError ? (
        <p className="erreur-champ" role="alert">
          {t.erreur}
        </p>
      ) : null}

      <div className={styles.piedFormulaire}>
        <div>
          <button
            type="button"
            className="bouton bouton-principal"
            disabled={!pret || micro.etat === 'enCours' || dictee.isPending}
            onClick={() => dictee.mutate()}
          >
            {dictee.isPending ? t.analyse : t.proposer}
          </button>
        </div>
      </div>
    </div>
  )
}

function Propositions({
  resultat,
  defis,
  regles,
  onRecommencer,
  onEnregistre,
}: {
  resultat: ReponseDictee
  defis: readonly Defi[]
  regles: readonly RegleParcours[]
  onRecommencer: () => void
  onEnregistre: (n: number) => void
}) {
  const deja = (p: PropositionRegle) => p.type === 'regle' && regleExisteDeja(p.regle, regles)
  const [gardees, setGardees] = useState<boolean[]>(() =>
    resultat.propositions.map((p) => !deja(p)),
  )
  const [erreur, setErreur] = useState<string | null>(null)
  const titre = (defiId: string) => defis.find((d) => d.id === defiId)?.titre ?? ''
  const choisies = resultat.propositions.filter((_p, i) => gardees[i])

  const enregistrement = useMutation({
    mutationFn: async () => {
      let faites = 0
      try {
        for (const p of choisies) {
          if (p.type === 'regle') await creerRegle(p.regle)
          else await modifierDefi({ id: p.defi_id, valeur: { obligatoire: false } })
          faites += 1
        }
      } catch {
        throw new Error(String(faites))
      }
      return faites
    },
    onSuccess: onEnregistre,
    onError: (e: Error) => setErreur(t.erreurEnregistrement(Number(e.message))),
  })

  return (
    <div className={`carte ${styles.formulaire}`}>
      <details className={local.transcription}>
        <summary className="etiquette">{t.ceQueTuAsDit}</summary>
        <p>{resultat.texte}</p>
      </details>

      {resultat.propositions.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <div>
          <p className={styles.compte}>{t.nombre(resultat.propositions.length)}</p>
          <ul className={local.propositions}>
            {resultat.propositions.map((p, i) => {
              const defiId = p.type === 'regle' ? p.regle.defi_id : p.defi_id
              const existe = deja(p)
              return (
                <li key={i} className={local.proposition}>
                  <input
                    type="checkbox"
                    aria-label={t.garder}
                    checked={gardees[i] ?? false}
                    disabled={existe}
                    onChange={(e) =>
                      setGardees((g) => g.map((v, j) => (j === i ? e.target.checked : v)))
                    }
                  />
                  <div className={local.propositionTexte}>
                    {p.type === 'regle' ? (
                      <>
                        <span className={styles.titre}>{titre(defiId)}</span>
                        <span>{condition(p.regle)}</span>
                      </>
                    ) : (
                      <span className={styles.titre}>{t.reserver(titre(defiId))}</span>
                    )}
                    <span className={local.citation}>
                      {'« '}
                      {p.citation}
                      {' »'}
                    </span>
                  </div>
                  <div className={styles.badges}>
                    {p.type === 'regle' ? (
                      <span className={styles.badgeValide}>
                        {fr.parcours.effets[p.regle.effet]}
                      </span>
                    ) : null}
                    {existe ? <span className={styles.badgeInactif}>{t.dejaLa}</span> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {resultat.incompris.length > 0 ? (
        <div className={local.incompris}>
          <p className="etiquette">{t.incompris}</p>
          {resultat.incompris.map((phrase) => (
            <p key={phrase} className={local.citation}>
              {'« '}
              {phrase}
              {' »'}
            </p>
          ))}
        </div>
      ) : null}

      {erreur ? (
        <p className="erreur-champ" role="alert">
          {erreur}
        </p>
      ) : null}

      <div className={styles.piedFormulaire}>
        <div>
          <button
            type="button"
            className="bouton bouton-principal"
            disabled={choisies.length === 0 || enregistrement.isPending}
            onClick={() => {
              setErreur(null)
              enregistrement.mutate()
            }}
          >
            {t.enregistrer(choisies.length)}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onRecommencer}>
            {t.recommencer}
          </button>
        </div>
      </div>
    </div>
  )
}
