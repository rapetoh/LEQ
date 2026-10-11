import { useId } from 'react'
import { fr } from '../../../fr'
import {
  jeuVierge,
  lignes,
  MECANIQUES_JEU,
  morceauVierge,
  problemesJeu,
  questionVierge,
  serieVierge,
  type Jeu,
  type JeuDe,
  type MecaniqueJeu,
  type ProblemeJeu,
} from '../../../modele/jeux'
import { Champ, Nombre } from '../FormulaireDefi'
import styles from './EditeurJeu.module.css'

type Props = {
  valeur: Jeu
  onChange: (jeu: Jeu) => void
  /** Shown once a save was refused, so the list of what is missing appears when it matters. */
  montrerProblemes: boolean
}

const t = fr.jeux
const c = fr.jeux.champs

/**
 * The game of a défi of format `jeu`: which mechanic, then its content. Every field writes the
 * game object straight away; what keeps it from being playable is listed above the save button
 * once a save has been refused.
 */
export function EditeurJeu({ valeur, onChange, montrerProblemes }: Props) {
  const id = useId()
  const problemes = montrerProblemes ? problemesJeu(valeur) : []

  function changerMecanique(mecanique: MecaniqueJeu) {
    if (mecanique === valeur.mecanique) return
    onChange(jeuVierge(mecanique))
  }

  return (
    <fieldset className={styles.jeu}>
      <legend className="etiquette">{t.mecanique}</legend>
      <div className={styles.mecaniques} role="radiogroup" aria-label={t.mecanique}>
        {MECANIQUES_JEU.map((mecanique) => (
          <button
            key={mecanique}
            type="button"
            role="radio"
            aria-checked={valeur.mecanique === mecanique}
            className={`${styles.mecanique} ${valeur.mecanique === mecanique ? styles.choisie : ''}`}
            onClick={() => changerMecanique(mecanique)}
          >
            <span className={styles.nom}>{t.mecaniques[mecanique].nom}</span>
            <span className={styles.description}>{t.mecaniques[mecanique].description}</span>
          </button>
        ))}
      </div>

      {valeur.mecanique === 'mots_tombants' ? (
        <MotsTombants id={id} jeu={valeur} onChange={onChange} />
      ) : valeur.mecanique === 'phrase_a_trou' ? (
        <PhraseATrou id={id} jeu={valeur} onChange={onChange} />
      ) : valeur.mecanique === 'bon_ordre' ? (
        <BonOrdre id={id} jeu={valeur} onChange={onChange} />
      ) : valeur.mecanique === 'sans_euh' ? (
        <SansEuh id={id} jeu={valeur} onChange={onChange} />
      ) : (
        <MotsImposes id={id} jeu={valeur} onChange={onChange} />
      )}

      {problemes.length > 0 ? (
        <div className={styles.problemes} role="alert">
          <p className={styles.problemesTitre}>{t.problemes.titre}</p>
          <ul>
            {problemes.map((probleme, index) => (
              <li key={index}>{phraseProbleme(probleme)}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </fieldset>
  )
}

function phraseProbleme(p: ProblemeJeu): string {
  const m = t.problemes
  switch (p.code) {
    case 'bonsManquants':
      return m.bonsManquants(p.manque)
    case 'piegesManquants':
      return m.piegesManquants(p.manque)
    case 'phrasesManquantes':
      return m.phrasesManquantes(p.manque)
    case 'trouManquant':
      return m.trouManquant(p.numero)
    case 'choixVide':
      return m.choixVide(p.numero)
    case 'explicationVide':
      return m.explicationVide(p.numero)
    case 'morceauxManquants':
      return m.morceauxManquants(p.manque)
    case 'morceauVide':
      return m.morceauVide(p.numero)
    case 'serieIncomplete':
      return m.serieIncomplete(p.numero)
    case 'minAttrapes':
    case 'minBonnes':
    case 'situationVide':
    case 'sujetsManquants':
    case 'nombres':
      return m[p.code]
  }
}

type PropsMecanique<M extends MecaniqueJeu> = {
  id: string
  jeu: JeuDe<M>
  onChange: (jeu: Jeu) => void
}

const entier = (texte: string) => {
  const n = Number(texte.trim())
  return Number.isFinite(n) ? Math.round(n) : 0
}

function MotsTombants({ id, jeu, onChange }: PropsMecanique<'mots_tombants'>) {
  return (
    <>
      <div className={styles.deuxColonnes}>
        <Champ id={`${id}-bons`} libelle={c.bons} aide={c.bonsAide}>
          <textarea
            id={`${id}-bons`}
            className="champ"
            rows={8}
            value={jeu.bons.join('\n')}
            onChange={(e) => onChange({ ...jeu, bons: lignes(e.target.value) })}
          />
        </Champ>
        <Champ id={`${id}-pieges`} libelle={c.pieges} aide={c.piegesAide}>
          <textarea
            id={`${id}-pieges`}
            className="champ"
            rows={8}
            value={jeu.pieges.join('\n')}
            onChange={(e) => onChange({ ...jeu, pieges: lignes(e.target.value) })}
          />
        </Champ>
      </div>
      <div className={styles.nombres}>
        <Champ id={`${id}-vies`} libelle={c.vies}>
          <Nombre
            id={`${id}-vies`}
            valeur={String(jeu.vies)}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, vies: entier(v) })}
          />
        </Champ>
        <Champ id={`${id}-duree`} libelle={c.duree}>
          <Nombre
            id={`${id}-duree`}
            valeur={String(jeu.duree_s)}
            unite={c.secondes}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, duree_s: entier(v) })}
          />
        </Champ>
        <Champ id={`${id}-min`} libelle={c.minAttrapes}>
          <Nombre
            id={`${id}-min`}
            valeur={String(jeu.min_attrapes)}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, min_attrapes: entier(v) })}
          />
        </Champ>
      </div>
    </>
  )
}

function PhraseATrou({ id, jeu, onChange }: PropsMecanique<'phrase_a_trou'>) {
  const changerQuestion = (index: number, question: (typeof jeu.questions)[number]) =>
    onChange({ ...jeu, questions: jeu.questions.map((q, i) => (i === index ? question : q)) })
  return (
    <>
      <p className={styles.sousTitre}>{c.phrases}</p>
      <ol className={styles.questions}>
        {jeu.questions.map((question, index) => (
          <li key={index} className={styles.carteQuestion}>
            <div className={styles.carteEntete}>
              <span className={styles.numero}>{c.phrase(index + 1)}</span>
              {jeu.questions.length > 1 ? (
                <button
                  type="button"
                  className="bouton bouton-discret"
                  aria-label={c.retirerPhrase(index + 1)}
                  onClick={() =>
                    onChange({ ...jeu, questions: jeu.questions.filter((_q, i) => i !== index) })
                  }
                >
                  ×
                </button>
              ) : null}
            </div>
            <Champ id={`${id}-phrase-${index}`} libelle={c.phrase(index + 1)} aide={c.phraseAide}>
              <input
                id={`${id}-phrase-${index}`}
                className="champ"
                value={question.phrase}
                onChange={(e) => changerQuestion(index, { ...question, phrase: e.target.value })}
              />
            </Champ>
            <div className={styles.choix} role="radiogroup" aria-label={c.bonne}>
              {question.choix.map((choix, k) => (
                <label key={k} className={styles.unChoix}>
                  <input
                    type="radio"
                    name={`${id}-bonne-${index}`}
                    checked={question.bonne === k}
                    aria-label={c.bonneChoix(k + 1)}
                    onChange={() => changerQuestion(index, { ...question, bonne: k })}
                  />
                  <input
                    className="champ"
                    aria-label={c.choix(k + 1)}
                    placeholder={c.choix(k + 1)}
                    value={choix}
                    onChange={(e) =>
                      changerQuestion(index, {
                        ...question,
                        choix: question.choix.map((x, j) => (j === k ? e.target.value : x)),
                      })
                    }
                  />
                </label>
              ))}
              {question.choix.length < 4 ? (
                <button
                  type="button"
                  className="bouton bouton-discret"
                  onClick={() =>
                    changerQuestion(index, { ...question, choix: [...question.choix, ''] })
                  }
                >
                  {c.ajouterChoix}
                </button>
              ) : null}
            </div>
            <p className={styles.aide}>{c.bonne}</p>
            <Champ
              id={`${id}-explication-${index}`}
              libelle={c.explication}
              aide={c.explicationAide}
            >
              <input
                id={`${id}-explication-${index}`}
                className="champ"
                value={question.explication}
                onChange={(e) =>
                  changerQuestion(index, { ...question, explication: e.target.value })
                }
              />
            </Champ>
          </li>
        ))}
      </ol>
      {jeu.questions.length < 10 ? (
        <button
          type="button"
          className="bouton bouton-secondaire"
          onClick={() => onChange({ ...jeu, questions: [...jeu.questions, questionVierge()] })}
        >
          {c.ajouterPhrase}
        </button>
      ) : null}
      <div className={styles.nombres}>
        <Champ id={`${id}-min-bonnes`} libelle={c.minBonnes}>
          <Nombre
            id={`${id}-min-bonnes`}
            valeur={String(jeu.min_bonnes)}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, min_bonnes: entier(v) })}
          />
        </Champ>
        <Champ id={`${id}-secondes`} libelle={c.secondesParPhrase} aide={c.secondesAide}>
          <Nombre
            id={`${id}-secondes`}
            valeur={String(jeu.secondes_par_question)}
            unite={c.secondes}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, secondes_par_question: entier(v) })}
          />
        </Champ>
      </div>
    </>
  )
}

function BonOrdre({ id, jeu, onChange }: PropsMecanique<'bon_ordre'>) {
  const deplacer = (index: number, vers: number) => {
    const morceaux = [...jeu.morceaux]
    const [pris] = morceaux.splice(index, 1)
    if (!pris) return
    morceaux.splice(vers, 0, pris)
    onChange({ ...jeu, morceaux })
  }
  return (
    <>
      <Champ id={`${id}-situation`} libelle={c.situation} aide={c.situationAide}>
        <input
          id={`${id}-situation`}
          className="champ"
          value={jeu.situation}
          onChange={(e) => onChange({ ...jeu, situation: e.target.value })}
        />
      </Champ>
      <p className={styles.sousTitre}>{c.morceaux}</p>
      <p className={styles.aide}>{c.morceauxAide}</p>
      <ol className={styles.morceaux}>
        {jeu.morceaux.map((morceau, index) => (
          <li key={index} className={styles.morceau}>
            <span className={styles.numero}>{index + 1}</span>
            <input
              className="champ"
              aria-label={`${c.role} ${index + 1}`}
              placeholder={c.roleExemple}
              value={morceau.role}
              onChange={(e) =>
                onChange({
                  ...jeu,
                  morceaux: jeu.morceaux.map((m, i) =>
                    i === index ? { ...m, role: e.target.value } : m,
                  ),
                })
              }
            />
            <input
              className="champ"
              aria-label={`${c.texte} ${index + 1}`}
              placeholder={c.texte}
              value={morceau.texte}
              onChange={(e) =>
                onChange({
                  ...jeu,
                  morceaux: jeu.morceaux.map((m, i) =>
                    i === index ? { ...m, texte: e.target.value } : m,
                  ),
                })
              }
            />
            <div className={styles.actionsMorceau}>
              <button
                type="button"
                className="bouton bouton-discret"
                aria-label={c.monter(index + 1)}
                disabled={index === 0}
                onClick={() => deplacer(index, index - 1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="bouton bouton-discret"
                aria-label={c.descendre(index + 1)}
                disabled={index === jeu.morceaux.length - 1}
                onClick={() => deplacer(index, index + 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className="bouton bouton-discret"
                aria-label={c.retirerMorceau(index + 1)}
                disabled={jeu.morceaux.length <= 1}
                onClick={() =>
                  onChange({ ...jeu, morceaux: jeu.morceaux.filter((_m, i) => i !== index) })
                }
              >
                ×
              </button>
            </div>
          </li>
        ))}
      </ol>
      {jeu.morceaux.length < 6 ? (
        <button
          type="button"
          className="bouton bouton-secondaire"
          onClick={() => onChange({ ...jeu, morceaux: [...jeu.morceaux, morceauVierge()] })}
        >
          {c.ajouterMorceau}
        </button>
      ) : null}
      <div className={styles.nombres}>
        <Champ id={`${id}-erreurs`} libelle={c.maxErreurs}>
          <Nombre
            id={`${id}-erreurs`}
            valeur={String(jeu.max_erreurs)}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, max_erreurs: entier(v) })}
          />
        </Champ>
      </div>
    </>
  )
}

function SansEuh({ id, jeu, onChange }: PropsMecanique<'sans_euh'>) {
  return (
    <>
      <Champ id={`${id}-sujets`} libelle={c.sujets} aide={c.sujetsAide}>
        <textarea
          id={`${id}-sujets`}
          className="champ"
          rows={6}
          value={jeu.sujets.join('\n')}
          onChange={(e) => onChange({ ...jeu, sujets: lignes(e.target.value) })}
        />
      </Champ>
      <div className={styles.nombres}>
        <Champ id={`${id}-duree`} libelle={c.duree}>
          <Nombre
            id={`${id}-duree`}
            valeur={String(jeu.duree_s)}
            unite={c.secondes}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, duree_s: entier(v) })}
          />
        </Champ>
        <Champ id={`${id}-vies`} libelle={c.vies}>
          <Nombre
            id={`${id}-vies`}
            valeur={String(jeu.vies)}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, vies: entier(v) })}
          />
        </Champ>
      </div>
    </>
  )
}

function MotsImposes({ id, jeu, onChange }: PropsMecanique<'mots_imposes'>) {
  const changerSerie = (index: number, serie: (typeof jeu.series)[number]) =>
    onChange({ ...jeu, series: jeu.series.map((s, i) => (i === index ? serie : s)) })
  return (
    <>
      <p className={styles.sousTitre}>{c.series}</p>
      <p className={styles.aide}>{c.seriesAide}</p>
      <ol className={styles.questions}>
        {jeu.series.map((serie, index) => (
          <li key={index} className={styles.carteQuestion}>
            <div className={styles.carteEntete}>
              <span className={styles.numero}>{index + 1}</span>
              {jeu.series.length > 1 ? (
                <button
                  type="button"
                  className="bouton bouton-discret"
                  aria-label={c.retirerSerie(index + 1)}
                  onClick={() =>
                    onChange({ ...jeu, series: jeu.series.filter((_s, i) => i !== index) })
                  }
                >
                  ×
                </button>
              ) : null}
            </div>
            <Champ id={`${id}-sujet-${index}`} libelle={c.sujet}>
              <input
                id={`${id}-sujet-${index}`}
                className="champ"
                value={serie.sujet}
                onChange={(e) => changerSerie(index, { ...serie, sujet: e.target.value })}
              />
            </Champ>
            <div className={styles.troisMots}>
              {serie.mots.map((mot, k) => (
                <input
                  key={k}
                  className="champ"
                  aria-label={c.mot(k + 1)}
                  placeholder={c.mot(k + 1)}
                  value={mot}
                  onChange={(e) =>
                    changerSerie(index, {
                      ...serie,
                      mots: serie.mots.map((x, j) => (j === k ? e.target.value : x)),
                    })
                  }
                />
              ))}
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="bouton bouton-secondaire"
        onClick={() => onChange({ ...jeu, series: [...jeu.series, serieVierge()] })}
      >
        {c.ajouterSerie}
      </button>
      <div className={styles.nombres}>
        <Champ id={`${id}-duree`} libelle={c.duree}>
          <Nombre
            id={`${id}-duree`}
            valeur={String(jeu.duree_s)}
            unite={c.secondes}
            invalide={false}
            onChange={(v) => onChange({ ...jeu, duree_s: entier(v) })}
          />
        </Champ>
      </div>
    </>
  )
}
