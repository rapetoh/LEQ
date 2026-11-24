import { useId, useState } from 'react'
import { LONGUEURS_SCENARIO, type ScenarioRow } from '@leq/domaine'

import { fr } from '../../fr'
import {
  saisieDepuisScene,
  validerSaisieScene,
  type ErreursScene,
  type SaisieScene,
  type TexteEtape,
} from '../../modele/ville'
import { ChampTexte } from './ChampTexte'
import { messageErreur } from './erreurs'
import styles from './Ville.module.css'

const t = fr.ville.scenes

/**
 * Every text of a scene, to correct by hand: the opening, then each step's. The texts are checked
 * against what the phone shows and set in French typography before they leave the form.
 */
export function FormulaireScene({
  scene,
  libelleValider,
  onValider,
  onAnnuler,
}: {
  scene: Pick<ScenarioRow, 'titre' | 'contenu'>
  libelleValider: string
  onValider: (valeur: { titre: string; contenu: ScenarioRow['contenu'] }) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [saisie, setSaisie] = useState<SaisieScene>(() => saisieDepuisScene(scene))
  const [erreurs, setErreurs] = useState<ErreursScene>({})
  const [invalide, setInvalide] = useState(false)
  const etapes = scene.contenu.etapes

  function changer(cle: string, modifier: (s: SaisieScene) => SaisieScene) {
    setSaisie(modifier)
    setInvalide(false)
    setErreurs((courantes) => {
      if (!(cle in courantes)) return courantes
      const reste = { ...courantes }
      delete reste[cle]
      return reste
    })
  }
  const changerEtape = (
    i: number,
    cle: string,
    modifier: (e: SaisieScene['etapes'][number]) => SaisieScene['etapes'][number],
  ) => changer(cle, (s) => ({ ...s, etapes: s.etapes.map((e, j) => (j === i ? modifier(e) : e)) }))

  return (
    <form
      className={styles.formulaire}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const resultat = validerSaisieScene(scene.contenu, saisie)
        if (!resultat.ok) {
          setErreurs(resultat.erreurs)
          setInvalide(resultat.invalide)
          return
        }
        onValider(resultat.valeur)
      }}
    >
      <ChampTexte
        id={`${id}-titre`}
        libelle={fr.ville.champs.titre}
        valeur={saisie.titre}
        max={LONGUEURS_SCENARIO.titre}
        erreur={messageErreur(erreurs.titre)}
        onChange={(v) => changer('titre', (s) => ({ ...s, titre: v }))}
      />
      <ChampTexte
        id={`${id}-accroche`}
        libelle={fr.ville.champs.accroche}
        valeur={saisie.accroche}
        max={LONGUEURS_SCENARIO.accroche}
        lignes={2}
        erreur={messageErreur(erreurs.accroche)}
        onChange={(v) => changer('accroche', (s) => ({ ...s, accroche: v }))}
      />
      <ChampTexte
        id={`${id}-situation`}
        libelle={fr.ville.champs.situation}
        valeur={saisie.situation}
        max={LONGUEURS_SCENARIO.situation}
        lignes={4}
        erreur={messageErreur(erreurs.situation)}
        onChange={(v) => changer('situation', (s) => ({ ...s, situation: v }))}
      />

      {etapes.map((etape, i) => {
        const s = saisie.etapes[i]
        if (!s) return null
        const nom = fr.ville.mecaniques[etape.mecanique]
        return (
          <div key={i} className={styles.groupe} role="group" aria-labelledby={`${id}-${i}-etape`}>
            <h3 id={`${id}-${i}-etape`} className={styles.sousTitre}>
              {etapes.length > 1 ? fr.ville.etape(i + 1, nom) : nom}
            </h3>
            <ChampTexte
              id={`${id}-${i}-consigne`}
              libelle={fr.ville.champs.consigne}
              valeur={s.consigne}
              max={LONGUEURS_SCENARIO.consigne}
              lignes={2}
              erreur={messageErreur(erreurs[`etapes.${i}.consigne`])}
              onChange={(v) =>
                changerEtape(i, `etapes.${i}.consigne`, (e) => ({ ...e, consigne: v }))
              }
            />
            {s.conseil !== null ? (
              <ChampTexte
                id={`${id}-${i}-conseil`}
                libelle={fr.ville.champs.conseil}
                valeur={s.conseil}
                max={LONGUEURS_SCENARIO.conseil}
                lignes={2}
                erreur={messageErreur(erreurs[`etapes.${i}.conseil`])}
                onChange={(v) =>
                  changerEtape(i, `etapes.${i}.conseil`, (e) => ({ ...e, conseil: v }))
                }
              />
            ) : null}
            {s.textes.map((texte, j) => {
              const cle = `etapes.${i}.${texte.chemin}`
              return (
                <ChampTexte
                  key={texte.chemin}
                  id={`${id}-${i}-t${j}`}
                  libelle={libelleTexte(texte)}
                  valeur={texte.valeur}
                  max={texte.max}
                  lignes={2}
                  erreur={messageErreur(erreurs[cle])}
                  onChange={(v) =>
                    changerEtape(i, cle, (e) => ({
                      ...e,
                      textes: e.textes.map((x, k) => (k === j ? { ...x, valeur: v } : x)),
                    }))
                  }
                />
              )
            })}
          </div>
        )
      })}

      {invalide ? (
        <p className="erreur-champ" role="alert">
          {t.invalide}
        </p>
      ) : null}

      <div className={styles.pied}>
        <button type="submit" className="bouton bouton-principal">
          {libelleValider}
        </button>
        <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
          {fr.commun.annuler}
        </button>
      </div>
    </form>
  )
}

/** The label of a text inside a step, with the item it belongs to. */
function libelleTexte(texte: TexteEtape): string {
  const [n = 1, k = 1] = texte.numeros
  switch (texte.genre) {
    case 'conseilQuestion':
      return t.conseilQuestion(n)
    case 'explicationPassage':
      return t.explicationPassage(n)
    case 'pourquoiMorceau':
      return t.pourquoiMorceau(n, k)
    case 'situationCarte':
      return t.situationCarte(n)
    case 'pourquoiCarte':
      return t.pourquoiCarte(n)
    case 'questionManche':
      return t.questionManche(n)
    case 'explicationVersion':
      return t.explicationVersion(n, k)
    case 'explicationManche':
      return t.explicationManche(n)
    case 'explicationElement':
      return t.explicationElement(n)
  }
}
