import { estParlee, type EtapeScene } from '@leq/domaine'
import type { ReactNode } from 'react'

import { fr } from '../../fr'
import styles from './Ville.module.css'

const v = fr.ville
const c = fr.ville.champs

/** The corrections of the second reading under a path, as notes under the block they changed. */
export type Marque = (prefixe: string) => ReactNode

/**
 * One step of a scene, read the way Rebecca thinks about it: what the person is told, what is in
 * play (the pieces, the questions, the character's brief), and what wins. Nothing is raw data:
 * characters by name, durations in minutes, the hidden briefs marked as such.
 */
export function EtapeLisible({
  etape,
  index,
  total,
  noms,
  marque,
}: {
  etape: EtapeScene
  index: number
  total: number
  noms: ReadonlyMap<string, string>
  marque: Marque
}) {
  const p = `etapes.${index}`
  const nomMecanique = v.mecaniques[etape.mecanique]
  return (
    <section className={styles.etape}>
      <header className={styles.etapeEntete}>
        <h3>{total > 1 ? v.etape(index + 1, nomMecanique) : nomMecanique}</h3>
        {estParlee(etape.mecanique) ? null : (
          <span className={styles.pastille}>{v.sansParler}</span>
        )}
      </header>
      <Bloc libelle={c.consigne} marque={marque(`${p}.consigne`)}>
        <p className={styles.consigne}>{etape.consigne}</p>
      </Bloc>
      <Contenu etape={etape} p={p} nom={(cle) => noms.get(cle) ?? cle} marque={marque} />
      {'conseil' in etape ? (
        <Bloc libelle={c.conseil} marque={marque(`${p}.conseil`)}>
          <p>{etape.conseil}</p>
        </Bloc>
      ) : null}
    </section>
  )
}

function Bloc({
  libelle,
  marque,
  children,
}: {
  libelle: string
  marque?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={styles.bloc}>
      <p className={styles.etiquette}>{libelle}</p>
      {children}
      {marque}
    </div>
  )
}

function Lignes({ lignes }: { lignes: Array<[string, ReactNode]> }) {
  return (
    <dl className={styles.lignes}>
      {lignes.map(([libelle, valeur]) => (
        <div key={libelle} style={{ display: 'contents' }}>
          <dt>{libelle}</dt>
          <dd>{valeur}</dd>
        </div>
      ))}
    </dl>
  )
}

function Cache({ libelle, texte, marque }: { libelle: string; texte: string; marque: ReactNode }) {
  return (
    <Bloc libelle={libelle} marque={marque}>
      <p className={styles.cache}>
        <span className={styles.meta}>{c.cache}</span>
        <br />
        {texte}
      </p>
    </Bloc>
  )
}

function Contenu({
  etape: e,
  p,
  nom,
  marque,
}: {
  etape: EtapeScene
  p: string
  nom: (cle: string) => string
  marque: Marque
}) {
  switch (e.mecanique) {
    case 'plaider': {
      const titres = (cles: readonly string[]) =>
        v.liste(cles.map((cle) => e.pieces.find((x) => x.cle === cle)?.titre ?? cle))
      return (
        <>
          <Lignes
            lignes={[
              [c.juge, nom(e.juge)],
              [c.duree, v.duree(e.duree_s)],
            ]}
          />
          <Bloc libelle={c.pieces} marque={marque(`${p}.pieces`)}>
            <ul className={styles.liste}>
              {e.pieces.map((piece) => (
                <li key={piece.cle} className={styles.element}>
                  <div className={styles.elementEntete}>
                    <strong>{piece.titre}</strong>
                    <span className={`${styles.badge} ${styles[piece.poids]}`}>
                      {c.poids[piece.poids]}
                    </span>
                  </div>
                  <p>{piece.fait}</p>
                  <p className={styles.explication}>{piece.explication}</p>
                </li>
              ))}
            </ul>
          </Bloc>
          {e.objection ? (
            <Bloc libelle={c.objection} marque={marque(`${p}.objection`)}>
              <p className={styles.meta}>
                {c.objectionPar(nom(e.objection.par), e.objection.apres_s)}
              </p>
              <p className={styles.replique}>{v.cite(e.objection.texte)}</p>
              <p className={styles.meta}>{c.reponduAvec(titres(e.objection.repond_avec))}</p>
            </Bloc>
          ) : null}
          <Bloc libelle={c.siGagnee} marque={marque(`${p}.decision.gagnee`)}>
            <p className={styles.replique}>{v.cite(e.decision.gagnee)}</p>
          </Bloc>
          <Bloc libelle={c.siPerdue} marque={marque(`${p}.decision.perdue`)}>
            <p className={styles.replique}>{v.cite(e.decision.perdue)}</p>
          </Bloc>
        </>
      )
    }
    case 'repondre':
      return (
        <>
          <Lignes
            lignes={[
              [c.questionsDe, nom(e.par)],
              [c.pourGagner, c.bonnesReponses(e.minimum, e.questions.length)],
            ]}
          />
          <Bloc libelle={c.questions} marque={marque(`${p}.questions`)}>
            <ol className={styles.liste}>
              {e.questions.map((q, j) => (
                <li key={j} className={styles.element}>
                  <div className={styles.elementEntete}>
                    <strong>{c.question(j + 1)}</strong>
                    <span className={styles.meta}>{v.duree(q.duree_max_s)}</span>
                  </div>
                  <p className={styles.replique}>{v.cite(q.texte)}</p>
                  <p className={styles.meta}>{c.attendu}</p>
                  <ul className={styles.puces}>
                    {q.attendu.map((a) => (
                      <li key={a.cle}>{a.description}</li>
                    ))}
                  </ul>
                  <p className={styles.explication}>{c.conseilDe(q.conseil)}</p>
                </li>
              ))}
            </ol>
          </Bloc>
        </>
      )
    case 'tenir':
      return (
        <>
          <Bloc libelle={c.sujet} marque={marque(`${p}.sujet`)}>
            <p>{e.sujet}</p>
          </Bloc>
          <Lignes
            lignes={[
              [c.duree, v.duree(e.duree_s)],
              [c.pourGagner, c.foule(e.objectif)],
              ...(e.mots_imposes.length > 0
                ? ([[c.motsImposes, v.liste(e.mots_imposes)]] as Array<[string, ReactNode]>)
                : []),
            ]}
          />
          {marque(`${p}.mots_imposes`)}
        </>
      )
    case 'dialoguer':
      return (
        <>
          <Lignes
            lignes={[
              [c.avec, nom(e.avec)],
              [c.duree, c.tours(e.tours_max)],
            ]}
          />
          <Bloc libelle={c.objectif} marque={marque(`${p}.objectif`)}>
            <p className={styles.consigne}>{e.objectif}</p>
          </Bloc>
          <Bloc libelle={c.ouverture} marque={marque(`${p}.ouverture`)}>
            <p className={styles.replique}>{v.cite(e.ouverture)}</p>
          </Bloc>
          <Cache libelle={c.coulisses} texte={e.coulisses} marque={marque(`${p}.coulisses`)} />
          <Cache libelle={c.reussite} texte={e.reussite} marque={marque(`${p}.reussite`)} />
        </>
      )
    case 'dire':
      return (
        <>
          <Bloc libelle={c.texte} marque={marque(`${p}.texte`)}>
            <p className={styles.texteLong}>{e.texte}</p>
          </Bloc>
          <Lignes lignes={[[c.duree, c.dureeCible(e.duree_cible_s)]]} />
        </>
      )
    case 'improviser':
      return (
        <>
          <Bloc libelle={c.sujets} marque={marque(`${p}.sujets`)}>
            <ul className={styles.puces}>
              {e.sujets.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </Bloc>
          <Lignes
            lignes={[
              [c.duree, c.preparation(e.preparation_s, v.duree(e.duree_s))],
              ...(e.structure
                ? ([[c.structure, fr.commun.oui]] as Array<[string, ReactNode]>)
                : []),
              ...(e.interdits.length > 0
                ? ([[c.interdits, v.liste(e.interdits)]] as Array<[string, ReactNode]>)
                : []),
            ]}
          />
          {marque(`${p}.interdits`)}
          {e.attendu.length > 0 ? (
            <Bloc libelle={c.attendu} marque={marque(`${p}.attendu`)}>
              <ul className={styles.puces}>
                {e.attendu.map((a) => (
                  <li key={a.cle}>{a.description}</li>
                ))}
              </ul>
            </Bloc>
          ) : null}
        </>
      )
    case 'raconter':
      return (
        <>
          <Bloc libelle={c.cartes} marque={marque(`${p}.cartes`)}>
            <ul className={styles.liste}>
              {e.cartes.map((carte, j) => (
                <li key={j} className={styles.element}>
                  <strong>{carte.genre}</strong>
                  <p className={styles.explication}>{v.tirage(carte.options)}</p>
                </li>
              ))}
            </ul>
          </Bloc>
          <Lignes
            lignes={[
              [c.duree, v.duree(e.duree_s)],
              ...(e.pause_finale
                ? ([[c.pauseFinale, fr.commun.oui]] as Array<[string, ReactNode]>)
                : []),
            ]}
          />
        </>
      )
    case 'debattre':
      return (
        <>
          <Bloc libelle={c.these} marque={marque(`${p}.these`)}>
            <p className={styles.consigne}>{v.cite(e.these)}</p>
            <p className={styles.meta}>{c.camp[e.camp]}</p>
          </Bloc>
          <Lignes
            lignes={[
              [c.adversaire, nom(e.adversaire)],
              [c.duree, c.toursDebat(e.tours, e.duree_tour_s)],
            ]}
          />
        </>
      )
    case 'echauffer':
      return (
        <Bloc libelle={fr.ville.mecaniques.echauffer} marque={marque(`${p}.exercices`)}>
          <ul className={styles.puces}>
            {e.exercices.map((x, j) => (
              <li key={j}>
                {x.genre === 'virelangue'
                  ? c.exercices.virelangue(x.texte)
                  : x.genre === 'souffle'
                    ? c.exercices.souffle(x.duree_s)
                    : c.exercices[x.genre]}
              </li>
            ))}
          </ul>
        </Bloc>
      )
    case 'choisir':
      return (
        <>
          <Bloc libelle={c.pourGagner}>
            <p>{c.bonsChoix(e.minimum)}</p>
          </Bloc>
          <ul className={styles.liste}>
            {e.manches.map((m, j) => (
              <li key={j} className={styles.element}>
                <div className={styles.elementEntete}>
                  <strong>{m.question}</strong>
                  <span className={styles.meta}>{c.aChoisir(m.nombre)}</span>
                </div>
                <ul className={styles.liste}>
                  {m.options.map((o, k) => (
                    <li key={k}>
                      <div className={styles.elementEntete}>
                        <span>{o.texte}</span>
                        {o.juste ? (
                          <span className={`${styles.badge} ${styles.juste}`}>{c.juste}</span>
                        ) : null}
                      </div>
                      <p className={styles.explication}>{o.explication}</p>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {marque(`${p}.manches`)}
        </>
      )
    case 'juger':
      return (
        <>
          <Bloc libelle={c.plaidoiries} marque={marque(`${p}.plaidoiries`)}>
            <ul className={styles.liste}>
              {e.plaidoiries.map((x, j) => (
                <li key={j} className={styles.element}>
                  <strong>{nom(x.par)}</strong>
                  <p className={styles.replique}>{v.cite(x.texte)}</p>
                </li>
              ))}
            </ul>
          </Bloc>
          <Bloc libelle={e.question} marque={marque(`${p}.options`)}>
            <ul className={styles.liste}>
              {e.options.map((o, k) => (
                <li key={k} className={styles.element}>
                  <div className={styles.elementEntete}>
                    <span>{o.texte}</span>
                    {o.faible ? (
                      <span className={`${styles.badge} ${styles.neTientPas}`}>{c.neTientPas}</span>
                    ) : null}
                  </div>
                  <p className={styles.explication}>{o.explication}</p>
                </li>
              ))}
            </ul>
          </Bloc>
          {marque(`${p}.question`)}
        </>
      )
    case 'ordonner':
      return (
        <Bloc libelle={c.morceaux} marque={marque(`${p}.morceaux`)}>
          <ol className={styles.liste}>
            {e.morceaux.map((m, j) => (
              <li key={j} className={styles.element}>
                <strong>{m.role}</strong>
                <p>{m.texte}</p>
              </li>
            ))}
          </ol>
          <p className={styles.meta}>{c.erreurs(e.max_erreurs)}</p>
        </Bloc>
      )
    case 'reperer':
      return (
        <>
          <Lignes
            lignes={[
              [c.voix, nom(e.voix)],
              [c.cibles, v.liste(e.cibles)],
              [c.pourGagner, c.attrapes(e.minimum)],
            ]}
          />
          <Bloc libelle={c.texte} marque={marque(`${p}.texte`)}>
            <p className={styles.texteLong}>{e.texte}</p>
          </Bloc>
          {marque(`${p}.cibles`)}
        </>
      )
    case 'observer':
      return (
        <>
          <Lignes
            lignes={[
              [c.duree, c.regarder(e.duree_s)],
              ...(e.decor ? ([[c.autreDecor, fr.commun.oui]] as Array<[string, ReactNode]>) : []),
            ]}
          />
          <Bloc libelle={c.details} marque={marque(`${p}.details`)}>
            <ul className={styles.puces}>
              {e.details.map((d) => (
                <li key={d.cle}>{d.description}</li>
              ))}
            </ul>
          </Bloc>
        </>
      )
    case 'couper':
      return (
        <>
          <Lignes lignes={[[c.pourGagner, c.erreurs(e.max_erreurs)]]} />
          {e.passages.map((passage, j) => (
            <Bloc key={j} libelle={c.passage(j + 1)} marque={marque(`${p}.passages.${j}`)}>
              <p className={styles.passage}>
                {passage.segments.map((seg, k) => (
                  <span key={k}>
                    {k > 0 ? ' ' : null}
                    {seg.superflu ? <del className={styles.superflu}>{seg.texte}</del> : seg.texte}
                  </span>
                ))}
              </p>
              <p className={styles.explication}>{passage.explication}</p>
            </Bloc>
          ))}
        </>
      )
    case 'reflexe':
      return (
        <>
          <Lignes
            lignes={[
              [c.duree, c.parCarte(e.secondes)],
              [c.pourGagner, c.bonnesReponses(e.minimum, e.cartes.length)],
            ]}
          />
          <ol className={styles.liste}>
            {e.cartes.map((carte, j) => (
              <li key={j} className={styles.element}>
                <span className={styles.meta}>{c.carte(j + 1)}</span>
                <strong>{carte.situation}</strong>
                <div className={styles.elementEntete}>
                  <span>{carte.bonne}</span>
                  <span className={`${styles.badge} ${styles.juste}`}>{c.bonne}</span>
                </div>
                <div className={styles.elementEntete}>
                  <span>{carte.mauvaise}</span>
                  <span className={`${styles.badge} ${styles.neTientPas}`}>{c.mauvaise}</span>
                </div>
                <p className={styles.explication}>{carte.pourquoi}</p>
              </li>
            ))}
          </ol>
          {marque(`${p}.cartes`)}
        </>
      )
    case 'ecouter_ton':
      return (
        <>
          <Lignes lignes={[[c.pourGagner, c.bonnesReponses(e.minimum, e.manches.length)]]} />
          {e.manches.map((m, j) => (
            <Bloc key={j} libelle={c.manche(j + 1)} marque={marque(`${p}.manches.${j}`)}>
              <p className={styles.meta}>{c.ditePar(nom(m.par))}</p>
              <p className={styles.replique}>{v.cite(m.phrase)}</p>
              <p className={styles.consigne}>{m.question}</p>
              <ul className={styles.liste}>
                {m.versions.map((version, k) => (
                  <li key={k} className={styles.element}>
                    <div className={styles.elementEntete}>
                      <span className={styles.replique}>{version.ton}</span>
                      {version.juste ? (
                        <span className={`${styles.badge} ${styles.juste}`}>{c.juste}</span>
                      ) : null}
                    </div>
                    <p className={styles.explication}>{version.explication}</p>
                  </li>
                ))}
              </ul>
            </Bloc>
          ))}
        </>
      )
    case 'lire_salle':
      return (
        <>
          <Lignes lignes={[[c.pourGagner, c.bonnesReponses(e.minimum, e.manches.length)]]} />
          {e.manches.map((m, j) => (
            <Bloc key={j} libelle={c.manche(j + 1)} marque={marque(`${p}.manches.${j}`)}>
              <p className={styles.consigne}>{m.question}</p>
              <ul className={styles.liste}>
                {m.public.map((x, k) => (
                  <li key={x.place} className={styles.elementEntete}>
                    <span>
                      {c.auditeur(
                        x.personnage ? nom(x.personnage) : c.personneN(k + 1),
                        c.attitude(c.visages[x.expression], c.gestes[x.geste]),
                      )}
                    </span>
                    {m.cibles.includes(x.place) ? (
                      <span className={`${styles.badge} ${styles.faible}`}>{c.aReperer}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
              {m.ensuite ? (
                <div className={styles.element}>
                  <span className={styles.meta}>{c.ensuite}</span>
                  <strong>{m.ensuite.question}</strong>
                  {m.ensuite.options.map((o, k) => (
                    <div key={k}>
                      <div className={styles.elementEntete}>
                        <span>{o.texte}</span>
                        {o.juste ? (
                          <span className={`${styles.badge} ${styles.juste}`}>{c.juste}</span>
                        ) : null}
                      </div>
                      <p className={styles.explication}>{o.explication}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              <p className={styles.explication}>{m.explication}</p>
            </Bloc>
          ))}
        </>
      )
    case 'pauses':
      return (
        <>
          <Bloc libelle={c.texte} marque={marque(`${p}.texte`)}>
            <p className={styles.texteLong}>
              {e.texte.split('/').map((morceau, k) => (
                <span key={k}>
                  {k > 0 ? <span className={styles.pause} role="img" aria-label={c.pause} /> : null}
                  {morceau.trim()}
                </span>
              ))}
            </p>
          </Bloc>
          <Lignes lignes={[[c.pourGagner, c.erreurs(e.max_erreurs)]]} />
          <p className={styles.meta}>{c.tolerance(e.tolerance)}</p>
        </>
      )
    case 'memoire':
      return (
        <>
          <Bloc
            libelle={c.plan}
            marque={
              <>
                {marque(`${p}.titre_plan`)}
                {marque(`${p}.points`)}
              </>
            }
          >
            <strong>{e.titre_plan}</strong>
            <ol className={styles.puces}>
              {e.points.map((point, j) => (
                <li key={j}>{point}</li>
              ))}
            </ol>
          </Bloc>
          {e.leurres.length > 0 ? (
            <Bloc libelle={c.leurres} marque={marque(`${p}.leurres`)}>
              <ul className={styles.puces}>
                {e.leurres.map((leurre, j) => (
                  <li key={j}>{leurre}</li>
                ))}
              </ul>
            </Bloc>
          ) : null}
          <Lignes lignes={[[c.duree, c.lirePlan(e.secondes)]]} />
        </>
      )
    case 'tri':
      return (
        <>
          <Lignes lignes={[[c.pourGagner, c.erreurs(e.max_erreurs)]]} />
          {e.categories.map((categorie) => (
            <Bloc key={categorie.cle} libelle={categorie.nom}>
              <ul className={styles.liste}>
                {e.elements
                  .filter((el) => el.categorie === categorie.cle)
                  .map((el, k) => (
                    <li key={k} className={styles.element}>
                      <span>{el.texte}</span>
                      {el.explication ? (
                        <p className={styles.explication}>{el.explication}</p>
                      ) : null}
                    </li>
                  ))}
              </ul>
            </Bloc>
          ))}
          {marque(`${p}.elements`)}
          {marque(`${p}.categories`)}
        </>
      )
  }
}
