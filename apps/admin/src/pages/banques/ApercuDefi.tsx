import type { BrouillonDefi, Jeu, ModeleActe } from '@leq/domaine'
import { fr } from '../../fr'
import { numeroActe } from '../../modele/defis'
import styles from './ApercuDefi.module.css'

const t = fr.defis.dictee
const tel = t.telephone

/**
 * The challenge as the phone will show it before it starts: the level card in the colour of its
 * kind, then the instruction, or the game's rule and what it takes to win, then the button. Drawn
 * from the same words the app uses, so Rebecca checks the real thing.
 */
export function TelephoneDefi({
  brouillon,
  actes,
}: {
  brouillon: BrouillonDefi
  actes: readonly ModeleActe[]
}) {
  const jeu = brouillon.format === 'jeu' ? (brouillon.jeu as Jeu | null) : null
  const acte = actes.find((a) => a.ordre === brouillon.ordre_acte) ?? null
  const genre = brouillon.format === 'jeu' ? 'jeu' : 'voix'
  return (
    <div className={styles.telephone} aria-label={t.apercu}>
      <div className={styles.ecran}>
        <div className={`${styles.niveau} ${genre === 'jeu' ? styles.niveauJeu : ''}`}>
          <div className={styles.pilules}>
            <span className={styles.pilule}>
              {jeu || brouillon.format === 'jeu'
                ? tel.jeu
                : tel.duree(fr.exercices.duree(brouillon.duree_max_s ?? 120))}
            </span>
            <span className={`${styles.pilule} ${styles.piluleOr}`}>
              ★ {tel.points(brouillon.points ?? 0)}
            </span>
          </div>
          <div className={styles.medaillon}>
            <IconeDefi format={brouillon.format} mecanique={jeu?.mecanique ?? null} />
          </div>
          <p className={styles.titre}>{brouillon.titre ?? '…'}</p>
          {acte ? (
            <p className={styles.position}>
              {tel.position(numeroActe(actes, acte.ordre), acte.titre)}
            </p>
          ) : null}
        </div>

        {jeu ? (
          <>
            <div className={styles.carte}>
              <p>{tel.regles[jeu.mecanique]}</p>
            </div>
            <div className={styles.gagner}>
              <span className={styles.trophee} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7 3h10v3h3v2a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5 5 0 0 1 8.6 13 5 5 0 0 1 4 8V6h3zm0 5V8H6a3 3 0 0 0 1.1 2.3zm10 0v2.3A3 3 0 0 0 18 8z" />
                </svg>
              </span>
              <div>
                <strong>{tel.pourGagner}</strong>
                <p>{pourGagner(jeu)}</p>
              </div>
            </div>
          </>
        ) : (
          <>
            {brouillon.consigne ? (
              <div className={styles.carte}>
                <p>«&#8239;{brouillon.consigne}&#8239;»</p>
              </div>
            ) : null}
            {brouillon.format === 'texte' && brouillon.texte_a_lire ? (
              <div className={`${styles.carte} ${styles.carteDouce}`}>
                <p>«&#8239;{brouillon.texte_a_lire}&#8239;»</p>
              </div>
            ) : null}
            {brouillon.focus ? (
              <div className={styles.focus}>{tel.retourRegardera(brouillon.focus)}</div>
            ) : null}
          </>
        )}

        <div className={styles.bouton}>
          {jeu
            ? jeu.mecanique === 'sans_euh' || jeu.mecanique === 'mots_imposes'
              ? tel.jeMeLance
              : tel.jouer
            : tel.pret}
        </div>
      </div>
    </div>
  )
}

function pourGagner(jeu: Jeu): string {
  switch (jeu.mecanique) {
    case 'mots_tombants':
      return tel.gagnerMotsTombants(jeu.min_attrapes)
    case 'phrase_a_trou':
      return tel.gagnerPhrase(jeu.min_bonnes, jeu.questions.length)
    case 'bon_ordre':
      return tel.gagnerOrdre(jeu.max_erreurs)
    case 'sans_euh':
      return tel.gagnerSansEuh(jeu.duree_s)
    case 'mots_imposes':
      return tel.gagnerMotsImposes(jeu.duree_s)
  }
}

/** What the game is made of, laid out for checking: every word, sentence, piece and subject. */
export function ContenuJeu({
  jeu,
  corrections = [],
}: {
  jeu: Jeu
  /** What the second reading changed: a sentence by index, the order of the pieces as null. */
  corrections?: ReadonlyArray<{ index: number | null; raison: string }>
}) {
  const c = t.contenus
  const corrigee = (index: number | null) => corrections.find((x) => x.index === index)
  const note = (index: number | null) => {
    const correction = corrigee(index)
    return correction ? <p className={styles.corrige}>{t.corrige(correction.raison)}</p> : null
  }
  switch (jeu.mecanique) {
    case 'mots_tombants':
      return (
        <div className={styles.contenu}>
          <p className={styles.contenuTitre}>{c.attraper}</p>
          <div className={styles.mots}>
            {jeu.bons.map((m) => (
              <span key={m} className={`${styles.mot} ${styles.motBon}`}>
                {m}
              </span>
            ))}
          </div>
          <p className={styles.contenuTitre}>{c.laisserTomber}</p>
          <div className={styles.mots}>
            {jeu.pieges.map((m) => (
              <span key={m} className={`${styles.mot} ${styles.motPiege}`}>
                {m}
              </span>
            ))}
          </div>
        </div>
      )
    case 'phrase_a_trou':
      return (
        <ol className={styles.liste}>
          {jeu.questions.map((q, i) => {
            const [avant, apres] = q.phrase.split('___')
            return (
              <li
                key={i}
                className={`${styles.question} ${corrigee(i) ? styles.questionCorrigee : ''}`}
              >
                {note(i)}
                <p className={styles.phrase}>
                  {avant}
                  <span className={styles.trou}>{q.choix[q.bonne] ?? '___'}</span>
                  {apres}
                </p>
                <div className={styles.mots}>
                  {q.choix.map((choix, k) => (
                    <span
                      key={k}
                      className={`${styles.mot} ${k === q.bonne ? styles.motBon : ''}`}
                      title={k === q.bonne ? c.bonneReponse : undefined}
                    >
                      {choix}
                    </span>
                  ))}
                </div>
                <p className={styles.explication}>{q.explication}</p>
              </li>
            )
          })}
        </ol>
      )
    case 'bon_ordre':
      return (
        <div className={styles.contenu}>
          <p className={styles.situation}>{jeu.situation}</p>
          {note(null)}
          <ol className={styles.liste}>
            {jeu.morceaux.map((m, i) => (
              <li key={i} className={styles.morceau}>
                <span className={styles.numero}>{i + 1}</span>
                <div>
                  <p className={styles.role}>{m.role}</p>
                  <p>{m.texte}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )
    case 'sans_euh':
      return (
        <div className={styles.contenu}>
          <p className={styles.contenuTitre}>{c.sujets}</p>
          <ul className={styles.liste}>
            {jeu.sujets.map((s) => (
              <li key={s} className={styles.sujet}>
                {s}
              </li>
            ))}
          </ul>
        </div>
      )
    case 'mots_imposes':
      return (
        <ol className={styles.liste}>
          {jeu.series.map((serie, i) => (
            <li key={i} className={styles.question}>
              <p className={styles.contenuTitre}>{c.tirage(i + 1)}</p>
              <p className={styles.phrase}>{serie.sujet}</p>
              <div className={styles.mots}>
                {serie.mots.map((m) => (
                  <span key={m} className={styles.mot}>
                    {m}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )
  }
}

/** The medallion's drawing: a microphone, a page, an hourglass, or the game's own sign. */
function IconeDefi({
  format,
  mecanique,
}: {
  format: BrouillonDefi['format']
  mecanique: Jeu['mecanique'] | null
}) {
  const traits = (() => {
    if (mecanique === 'mots_tombants')
      return (
        <>
          <rect x="5" y="4" width="6" height="5" rx="1.5" />
          <rect x="13" y="10" width="6" height="5" rx="1.5" />
          <rect x="5" y="16" width="6" height="5" rx="1.5" />
        </>
      )
    if (mecanique === 'phrase_a_trou')
      return (
        <>
          <path d="M4 9h5M15 9h5M4 15h16" />
          <rect x="9.5" y="7" width="5" height="4" rx="1" />
        </>
      )
    if (mecanique === 'bon_ordre') return <path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" />
    if (mecanique === 'sans_euh') return <path d="M4 12h1M7 8v8M10 5v14M13 9v6M16 7v10M19 11v2" />
    if (mecanique === 'mots_imposes')
      return (
        <path d="M5 6h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-8l-4 3v-3H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />
      )
    if (format === 'texte')
      return (
        <path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z" />
      )
    if (format === 'long')
      return <path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9" />
    return (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
      </>
    )
  })()
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {traits}
    </svg>
  )
}
