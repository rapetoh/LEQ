import { useId, useMemo, type ReactNode } from 'react'
import {
  CLE_TOI,
  type Activite,
  type Depassement,
  type Lieu,
  type Personnage,
  type ReponseDicteeScene,
} from '@leq/domaine'

import { Incompris, SaisieDictee, Transcription } from '../../composants/dictee/SaisieDictee'
import { ApercuVille } from '../../composants/ville/ApercuVille'
import { fr } from '../../fr'
import { commandeDecor, partagerDepassements } from '../../modele/ville'
import { dicterScene } from '../../services/ville'
import { EtapeLisible } from './EtapeLisible'
import styles from './Ville.module.css'

const t = fr.ville.creer

/**
 * A scene read the way the phone tells it, beside its decor in 3D: the opening, each step, what
 * stops it from going live, what to check, the questions only Rebecca can answer, and the box
 * where she says what to change. The creator and an existing scene share it; each brings its own
 * buttons, since one publishes a new scene and the other saves the one it opened.
 */
export function SceneLue({
  reponse,
  lieux,
  activites,
  personnages,
  activite,
  onActivite,
  onMiseAJour,
  tour,
  titrePrincipal = false,
  pied,
}: {
  reponse: ReponseDicteeScene
  lieux: readonly Lieu[]
  activites: readonly Activite[]
  personnages: readonly Personnage[]
  /** The activity chosen in the box, sent with her next words. */
  activite: string
  /** Absent when the scene stays in its activity (a saved scene keeps its place in the city). */
  onActivite?: ((cle: string) => void) | undefined
  onMiseAJour: (r: ReponseDicteeScene) => void
  /** Changes after each update, so the box is emptied of what she said last. */
  tour: number
  /** True when the scene's title is the page's own heading. */
  titrePrincipal?: boolean
  pied: (etat: { bloquee: boolean; activite: Activite | null }) => ReactNode
}) {
  const id = useId()
  const { brouillon, questions, incompris, alertes } = reponse
  const { scenario } = brouillon

  const act = activites.find((a) => a.cle === brouillon.activite) ?? null
  const lieu = lieux.find((l) => l.cle === act?.lieu) ?? null
  const noms = useMemo(
    () =>
      new Map<string, string>([
        ...personnages.map((p): [string, string] => [p.cle, p.nom]),
        [CLE_TOI, fr.ville.personne],
      ]),
    [personnages],
  )
  const apparences = useMemo(
    () => new Map(personnages.map((p) => [p.cle, p.apparence])),
    [personnages],
  )
  const commande = useMemo(
    () => commandeDecor(scenario.decor, apparences),
    [scenario.decor, apparences],
  )
  const enScene = scenario.decor.distribution
    .filter((d) => d.personnage !== CLE_TOI)
    .map((d) => noms.get(d.personnage) ?? d.personnage)
  const { bloquants, autres } = partagerDepassements(brouillon.titre, scenario)
  const aVerifier = [...alertes, ...autres.map(libelleDepassement)]
  const choisie = activite || brouillon.activite
  const Titre = titrePrincipal ? 'h1' : 'h2'

  return (
    <div className={styles.colonnes}>
      <div className={styles.colonneApercu}>
        <ApercuVille commande={commande} titre={fr.ville.apercu.titre} />
        <dl className={styles.resume}>
          <dt>{fr.ville.champs.lieu}</dt>
          <dd>{lieu?.nom ?? brouillon.activite}</dd>
          <dt>{fr.ville.champs.activite}</dt>
          <dd>{act?.titre ?? brouillon.activite}</dd>
          {enScene.length > 0 ? (
            <>
              <dt>{fr.ville.champs.enScene}</dt>
              <dd>{fr.ville.liste(enScene)}</dd>
            </>
          ) : null}
        </dl>
      </div>

      <div className={styles.colonneDetails}>
        <div className={styles.ouverture}>
          <Titre className={styles.ouvertureTitre}>{brouillon.titre}</Titre>
          <p className={styles.accroche}>{scenario.accroche}</p>
          <p className={styles.situation}>{scenario.situation}</p>
        </div>

        {scenario.etapes.map((etape, i) => (
          <EtapeLisible
            key={i}
            etape={etape}
            index={i}
            total={scenario.etapes.length}
            noms={noms}
          />
        ))}

        {bloquants.length > 0 ? (
          <section className={styles.encadre}>
            <p className={styles.etiquette}>{t.aRaccourcir}</p>
            <ul>
              {bloquants.map((d) => (
                <li key={d.chemin}>{libelleDepassement(d)}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {aVerifier.length > 0 ? (
          <section className={styles.encadre}>
            <p className={styles.etiquette}>{t.aVerifier}</p>
            <ul>
              {aVerifier.map((ligne) => (
                <li key={ligne}>{ligne}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {questions.length > 0 ? (
          <section className={styles.encadre}>
            <p className={styles.etiquette}>{t.aPreciser}</p>
            <ul>
              {questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className={styles.correction} aria-labelledby={`${id}-changer`}>
          <h2 id={`${id}-changer`} className={styles.correctionTitre}>
            {questions.length > 0 ? t.repondre : t.changer}
          </h2>
          {onActivite ? (
            <div className={styles.choix}>
              <ChoixActivite
                id={`${id}-activite`}
                valeur={choisie}
                libre={false}
                lieux={lieux}
                activites={activites}
                onChange={onActivite}
              />
            </div>
          ) : null}
          <SaisieDictee
            key={tour}
            intro=""
            exemple={t.reponseExemple}
            libelleProposer={t.mettreAJour}
            attente={t.attente}
            erreur={t.erreurMiseAJour}
            sansMots={choisie !== brouillon.activite}
            envoyer={(entree) => dicterScene(entree, { brouillon, activite: choisie })}
            onResultat={onMiseAJour}
          />
          <Incompris titre={t.incompris} phrases={incompris} />
          <Transcription texte={reponse.texte} />
        </section>

        <div className={styles.piedScene}>
          {pied({ bloquee: bloquants.length > 0, activite: act })}
        </div>
      </div>
    </div>
  )
}

/** The activities of the city by place; `libre` adds « D'après ce que tu dis » on top. */
export function ChoixActivite({
  id,
  valeur,
  libre,
  lieux,
  activites,
  onChange,
}: {
  id: string
  valeur: string
  /** True when the activity may be left to what she says. */
  libre: boolean
  lieux: readonly Lieu[]
  activites: readonly Activite[]
  onChange: (cle: string) => void
}) {
  return (
    <div>
      <label htmlFor={id} className="etiquette">
        {t.activite}
      </label>
      <select id={id} className="champ" value={valeur} onChange={(e) => onChange(e.target.value)}>
        {libre ? <option value="">{t.activiteLibre}</option> : null}
        {lieux.map((lieu) => {
          const siennes = activites.filter(
            (a) => a.lieu === lieu.cle && (a.actif || a.cle === valeur),
          )
          if (siennes.length === 0) return null
          return (
            <optgroup key={lieu.cle} label={lieu.nom}>
              {siennes.map((a) => (
                <option key={a.cle} value={a.cle}>
                  {a.titre}
                </option>
              ))}
            </optgroup>
          )
        })}
      </select>
    </div>
  )
}

/** A field too long, said with its step when it belongs to one. */
function libelleDepassement(d: Depassement): string {
  const champ = fr.ville.longueurs[d.champ]
  return fr.ville.depassement(
    d.etape === null ? champ : fr.ville.champEtape(d.etape + 1, champ),
    d.longueur,
    d.max,
  )
}
