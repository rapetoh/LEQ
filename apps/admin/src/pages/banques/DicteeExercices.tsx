import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'
import type { PropositionExercice, ReponseDicteeExercices } from '@leq/domaine'

import {
  Citation,
  Incompris,
  SaisieDictee,
  Transcription,
} from '../../composants/dictee/SaisieDictee'
import { fr } from '../../fr'
import { cleLibre, validerExercice, type Erreurs, type ExerciceEditable } from '../../modele/defis'
import { creerExercice, dicterExercices } from '../../services/defis'
import styles from './Banques.module.css'
import { ChoixCompetence } from './ChoixCompetence'
import local from './Exercices.module.css'
import { Champ, Nombre } from './FormulaireDefi'

const t = fr.exercices.dictee
const c = fr.banques.champs

type Brouillon = {
  garder: boolean
  titre: string
  consigne: string
  duree_s: string
  competence: string
  citation: string
}

const versBrouillon = (p: PropositionExercice): Brouillon => ({
  garder: true,
  titre: p.titre,
  consigne: p.consigne,
  duree_s: String(p.duree_s),
  competence: p.competence,
  citation: p.citation,
})

/**
 * Rebecca describes her exercises; each one comes back as a small form she corrects, keeps or
 * drops. What she saves is hers, so it is saved as validated, through the same checks as an
 * exercise written by hand.
 */
export function DicteeExercices({
  connues,
  clesPrises,
  onEnregistre,
}: {
  connues: readonly string[]
  clesPrises: readonly string[]
  onEnregistre: (n: number) => void
}) {
  const [resultat, setResultat] = useState<ReponseDicteeExercices | null>(null)
  return resultat === null ? (
    <SaisieDictee
      intro={t.intro}
      exemple={t.exemple}
      libelleProposer={t.proposer}
      envoyer={dicterExercices}
      onResultat={setResultat}
    />
  ) : (
    <Brouillons
      resultat={resultat}
      connues={connues}
      clesPrises={clesPrises}
      onRecommencer={() => setResultat(null)}
      onEnregistre={onEnregistre}
    />
  )
}

function Brouillons({
  resultat,
  connues,
  clesPrises,
  onRecommencer,
  onEnregistre,
}: {
  resultat: ReponseDicteeExercices
  connues: readonly string[]
  clesPrises: readonly string[]
  onRecommencer: () => void
  onEnregistre: (n: number) => void
}) {
  const id = useId()
  const [brouillons, setBrouillons] = useState<Brouillon[]>(() =>
    resultat.propositions.map(versBrouillon),
  )
  const [invalides, setInvalides] = useState<Record<number, Erreurs>>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const gardes = brouillons.filter((b) => b.garder).length

  const changer = <K extends keyof Brouillon>(i: number, champ: K, valeur: Brouillon[K]) => {
    setBrouillons((tous) => tous.map((b, j) => (j === i ? { ...b, [champ]: valeur } : b)))
    setInvalides((courants) => {
      const reste = { ...(courants[i] ?? {}) }
      delete reste[champ]
      return { ...courants, [i]: reste }
    })
  }

  const enregistrement = useMutation({
    mutationFn: async () => {
      // Checked all together first: nothing is written while one kept draft is incomplete.
      const prises = [...clesPrises]
      const valeurs: ExerciceEditable[] = []
      const problemes: Record<number, Erreurs> = {}
      brouillons.forEach((b, i) => {
        if (!b.garder) return
        const lu = validerExercice({
          cle: cleLibre(b.titre, prises, 'exercice'),
          titre: b.titre,
          consigne: b.consigne,
          duree_s: b.duree_s,
          competence: b.competence,
          provisoire: false,
          actif: true,
        })
        if (lu.ok) {
          prises.push(lu.valeur.cle)
          valeurs.push(lu.valeur)
        } else problemes[i] = lu.erreurs
      })
      if (Object.keys(problemes).length > 0) {
        setInvalides(problemes)
        throw new Error('incomplet')
      }
      let faits = 0
      try {
        for (const valeur of valeurs) {
          await creerExercice(valeur)
          faits += 1
        }
      } catch {
        throw new Error(String(faits))
      }
      return faits
    },
    onSuccess: onEnregistre,
    onError: (e: Error) =>
      setErreur(e.message === 'incomplet' ? null : t.erreurEnregistrement(Number(e.message))),
  })

  return (
    <div className={styles.formulaire} style={{ maxWidth: 'none', padding: 0 }}>
      <Transcription texte={resultat.texte} />

      {brouillons.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <div>
          <p className={styles.compte}>{t.nombre(brouillons.length)}</p>
          <ul className={local.brouillons}>
            {brouillons.map((b, i) => {
              const erreurs = invalides[i] ?? {}
              const message = (champ: string) => {
                const code = erreurs[champ]
                return code ? fr.banques.erreurs[code] : null
              }
              const base = `${id}-${i}`
              return (
                <li
                  key={i}
                  className={`${local.brouillon} ${b.garder ? '' : local.brouillonEcarte}`}
                >
                  <input
                    type="checkbox"
                    className={local.garder}
                    aria-label={fr.dictee.garder}
                    checked={b.garder}
                    onChange={(e) => changer(i, 'garder', e.target.checked)}
                  />
                  <div className={local.brouillonChamps}>
                    <div className={local.brouillonLigne}>
                      <Champ id={`${base}-titre`} libelle={c.titre} erreur={message('titre')}>
                        <input
                          id={`${base}-titre`}
                          className="champ"
                          value={b.titre}
                          disabled={!b.garder}
                          onChange={(e) => changer(i, 'titre', e.target.value)}
                          aria-invalid={erreurs.titre ? 'true' : undefined}
                        />
                      </Champ>
                      <Champ
                        id={`${base}-competence`}
                        libelle={c.competence}
                        erreur={message('competence')}
                        {...(b.competence !== '' && !connues.includes(b.competence)
                          ? { aide: t.nouvelleCompetence }
                          : {})}
                      >
                        <ChoixCompetence
                          id={`${base}-competence`}
                          valeur={b.competence}
                          connues={connues}
                          invalide={Boolean(erreurs.competence)}
                          onChange={(v) => changer(i, 'competence', v)}
                        />
                      </Champ>
                      <Champ
                        id={`${base}-duree`}
                        libelle={fr.exercices.dureeChamp}
                        erreur={message('duree_s')}
                      >
                        <Nombre
                          id={`${base}-duree`}
                          valeur={b.duree_s}
                          unite={fr.defis.edition.secondes}
                          invalide={Boolean(erreurs.duree_s)}
                          onChange={(v) => changer(i, 'duree_s', v)}
                        />
                      </Champ>
                    </div>
                    <Champ
                      id={`${base}-consigne`}
                      libelle={c.consigne}
                      erreur={message('consigne')}
                    >
                      <textarea
                        id={`${base}-consigne`}
                        className="champ"
                        rows={2}
                        value={b.consigne}
                        disabled={!b.garder}
                        onChange={(e) => changer(i, 'consigne', e.target.value)}
                        aria-invalid={erreurs.consigne ? 'true' : undefined}
                      />
                    </Champ>
                    <Citation texte={b.citation} />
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
            disabled={gardes === 0 || enregistrement.isPending}
            onClick={() => {
              setErreur(null)
              enregistrement.mutate()
            }}
          >
            {t.enregistrer(gardes)}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onRecommencer}>
            {fr.dictee.recommencer}
          </button>
        </div>
      </div>
    </div>
  )
}
