import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { Defi, PropositionRegle, ReponseDictee } from '@leq/domaine'

import {
  Citation,
  Incompris,
  SaisieDictee,
  Transcription,
} from '../../composants/dictee/SaisieDictee'
import { fr } from '../../fr'
import { regleExisteDeja, type RegleParcours } from '../../modele/parcours'
import { modifierDefi } from '../../services/defis'
import { creerRegle, dicterRegles } from '../../services/parcours'
import styles from '../banques/Banques.module.css'
import local from './Parcours.module.css'
import { condition } from './phrases'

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
    <SaisieDictee
      intro={t.intro}
      exemple={t.exemple}
      libelleProposer={t.proposer}
      envoyer={dicterRegles}
      onResultat={setResultat}
    />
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
      <Transcription texte={resultat.texte} />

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
                    aria-label={fr.dictee.garder}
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
                    <Citation texte={p.citation} />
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

      <Incompris titre={t.incompris} phrases={resultat.incompris} />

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
            {fr.dictee.recommencer}
          </button>
        </div>
      </div>
    </div>
  )
}
