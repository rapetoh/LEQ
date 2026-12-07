import { useQuery } from '@tanstack/react-query'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'

import { Echec, Squelette } from '../composants/Etats'
import { Icone, type NomIcone } from '../composants/Icone'
import { fr } from '../fr'
import { chargerTableau, cleRequeteTableau, type Tableau } from '../services/tableauDeBord'
import styles from './Accueil.module.css'

/**
 * The home of the space, in the order Rebecca reads it on opening: what is waiting for her, how
 * the week is going against the weeks before, what is left to finish, and what is online.
 *
 * A queue at zero is not shown: three tiles reading « 0 » sat in the first place of the page and
 * said nothing. Nothing waiting is one line. The week draws each count over eight weeks, because a
 * number since Monday reads 0 every Monday morning. « À finir » is one list with its progress,
 * the grid first; a thing done keeps its line with a tick, and the whole card leaves once
 * everything is done.
 *
 * With La Ville on (2026-10-24, Rebecca took the défis out of the app), the défis, the
 * exercises and the steps no longer exist for anyone: their count, their week and their
 * to-do leave this page, and the scenes played take their place. With it off, nothing changes.
 */
export function Accueil() {
  const tableau = useQuery({ queryKey: cleRequeteTableau, queryFn: chargerTableau })
  const maintenant = new Date()
  const heure = maintenant.getHours()

  return (
    <div className="page">
      <header className={styles.entete}>
        <p className={styles.date}>{fr.accueil.date(maintenant)}</p>
        <h1 className={styles.salut}>{fr.accueil.bonjour(heure >= 18 || heure < 5)}</h1>
      </header>

      {tableau.isPending ? (
        <Squelette lignes={5} />
      ) : tableau.isError ? (
        <Echec titre={fr.accueil.erreurChargement} detail={tableau.error.message} />
      ) : (
        <Contenu tableau={tableau.data} />
      )}
    </div>
  )
}

/** The switches the home reports, in the order the Fonctions page lists them. */
const FONCTIONS = ['ville', 'quartier', 'arene', 'duels', 'face_a_face'] as const

type Chose = { cle: string; icone: NomIcone; vers: string; n: number; texte: string }
type Tache = {
  cle: string
  icone: NomIcone
  vers: string
  titre: string
  fait: boolean
  /** What is left, or the state, when not done. */
  reste: string
}

function Contenu({ tableau }: { tableau: Tableau }) {
  const { a_traiter, semaine, semaines, etat, a_ecrire } = tableau
  const t = fr.accueil
  const ville = etat.drapeaux.ville === true

  const choses: Chose[] = [
    {
      cle: 'moderation',
      icone: 'moderation' as const,
      vers: '/moderation',
      n: a_traiter.moderation,
      texte: t.attente.moderation(a_traiter.moderation),
    },
    {
      cle: 'echanges',
      icone: 'echanges' as const,
      vers: '/echanges',
      n: a_traiter.echanges,
      texte: t.attente.echanges(a_traiter.echanges),
    },
    {
      cle: 'demandes',
      icone: 'exports' as const,
      vers: '/exports',
      n: a_traiter.demandes_donnees,
      texte: t.attente.demandes(a_traiter.demandes_donnees),
    },
  ].filter((c) => c.n > 0)

  const provisoires = (cle: string, icone: NomIcone, vers: string, titre: string, n: number) => ({
    cle,
    icone,
    vers,
    titre,
    fait: n === 0,
    reste: t.finir.provisoires(n),
  })
  const taches: Tache[] = [
    {
      cle: 'grille',
      icone: 'grille',
      vers: '/grille',
      titre: t.finir.grille,
      fait: etat.grille_publiee,
      reste: t.finir.grilleAPublier,
    },
    ...(ville && a_ecrire.scenes !== undefined
      ? [
          {
            cle: 'scenes',
            icone: 'villeScenes' as const,
            vers: '/ville/scenes',
            titre: t.finir.scenes,
            fait: a_ecrire.scenes === 0,
            reste: t.finir.scenesReste(a_ecrire.scenes),
          },
        ]
      : []),
    ...(ville
      ? []
      : [
          provisoires('defis', 'defis', '/defis', t.finir.defis, a_ecrire.defis),
          provisoires(
            'exercices',
            'exercices',
            '/exercices',
            t.finir.exercices,
            a_ecrire.exercices,
          ),
        ]),
    provisoires(
      'recompenses',
      'recompenses',
      '/recompenses',
      t.finir.recompenses,
      a_ecrire.recompenses,
    ),
    provisoires('sujets', 'sujets', '/sujets', t.finir.sujets, a_ecrire.sujets_arene),
    provisoires('theses', 'theses', '/theses', t.finir.theses, a_ecrire.theses),
  ]
  const faites = taches.filter((x) => x.fait).length
  const toutFini = faites === taches.length

  // This week from the eight when the database sends them, else from `semaine` alone.
  const serie = (cle: 'parties' | 'prises' | 'personnes' | 'defis_valides' | 'comptes') =>
    semaines?.map((s) => s[cle]) ?? null
  const chiffres = [
    ...(ville && semaine.parties !== undefined
      ? [
          {
            cle: 'parties',
            valeur: semaine.parties,
            libelle: t.semaine.parties,
            serie: serie('parties'),
          },
        ]
      : []),
    { cle: 'prises', valeur: semaine.prises, libelle: t.semaine.prises, serie: serie('prises') },
    {
      cle: 'personnes',
      valeur: semaine.personnes,
      libelle: t.semaine.personnes,
      serie: serie('personnes'),
    },
    ...(ville
      ? []
      : [
          {
            cle: 'defis',
            valeur: semaine.defis_valides,
            libelle: t.semaine.defisValides,
            serie: serie('defis_valides'),
          },
        ]),
    {
      cle: 'comptes',
      valeur: semaine.comptes,
      libelle: t.semaine.comptes,
      serie: serie('comptes'),
    },
  ]

  return (
    <>
      <section aria-labelledby="titre-attente" className={styles.section}>
        <h2 id="titre-attente" className={styles.titreSection}>
          {t.attente.titre}
        </h2>
        {choses.length === 0 ? (
          <div className={`carte ${styles.calme}`}>
            <span className={styles.coche} aria-hidden="true">
              <IconeCoche />
            </span>
            {t.attente.rien}
          </div>
        ) : (
          <ul className={`carte ${styles.liste}`}>
            {choses.map((c) => (
              <li key={c.cle}>
                <Link to={c.vers} className={styles.chose}>
                  <span className={styles.choseMarque} aria-hidden="true">
                    <Icone nom={c.icone} taille={17} />
                  </span>
                  <span className={styles.choseTexte}>{c.texte}</span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-semaine" className={styles.section}>
        <div className={styles.titreLigne}>
          <h2 id="titre-semaine" className={styles.titreSection}>
            {t.semaine.titre}
          </h2>
          <span className={styles.titreAside}>{t.semaine.intro}</span>
        </div>
        <div
          className={`carte ${styles.chiffres}`}
          style={{ '--colonnes': chiffres.length } as CSSProperties}
        >
          {chiffres.map((c) => (
            <Chiffre key={c.cle} valeur={c.valeur} libelle={c.libelle(c.valeur)} serie={c.serie} />
          ))}
        </div>
      </section>

      <div className={`${styles.duo} ${toutFini ? styles.duoSeul : ''}`}>
        {toutFini ? null : (
          <section aria-labelledby="titre-finir" className={`carte ${styles.panneau}`}>
            <div className={styles.panneauTete}>
              <h2 id="titre-finir" className={styles.titreSection}>
                {t.finir.titre}
              </h2>
              <span className={styles.progression}>
                {t.finir.progression(faites, taches.length)}
              </span>
            </div>
            <div
              className={styles.jauge}
              role="progressbar"
              aria-labelledby="titre-finir"
              aria-valuemin={0}
              aria-valuemax={taches.length}
              aria-valuenow={faites}
            >
              <span style={{ width: `${(faites / taches.length) * 100}%` }} />
            </div>
            <ul className={styles.taches}>
              {taches.map((x) => (
                <li key={x.cle}>
                  <Link
                    to={x.vers}
                    className={`${styles.tache} ${x.fait ? styles.tacheFaite : ''}`}
                  >
                    <span
                      className={x.fait ? styles.etatFait : styles.etatAFaire}
                      aria-hidden="true"
                    >
                      {x.fait ? <IconeCoche /> : <Icone nom={x.icone} taille={15} />}
                    </span>
                    <span className={styles.tacheTitre}>{x.titre}</span>{' '}
                    <span className={x.fait ? styles.tacheFaitTexte : styles.tacheReste}>
                      {x.fait
                        ? x.cle === 'grille'
                          ? t.finir.grillePubliee
                          : t.finir.fait
                        : x.reste}
                    </span>
                    <Chevron />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="titre-etat" className={`carte ${styles.panneau}`}>
          <div className={styles.panneauTete}>
            <h2 id="titre-etat" className={styles.titreSection}>
              {t.etat.titre}
            </h2>
          </div>
          <ul className={styles.fonctions}>
            {FONCTIONS.filter((cle) => cle in etat.drapeaux).map((cle) => (
              <li key={cle}>
                <Link to="/drapeaux" className={styles.fonction}>
                  <span
                    className={etat.drapeaux[cle] ? styles.pointLigne : styles.pointHors}
                    aria-hidden="true"
                  />
                  <span className={styles.fonctionNom}>{t.etat.noms[cle]}</span>{' '}
                  <span className={etat.drapeaux[cle] ? styles.statutLigne : styles.statutHors}>
                    {etat.drapeaux[cle] ? t.etat.enLigne : t.etat.horsLigne}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {/* Nobody sees the subject of an Arena that is offline: the line would describe a
              week no one is answering. */}
          {etat.drapeaux.arene === true ? (
            <Bloc vers="/sujets" libelle={t.etat.sujet}>
              {etat.sujet_arene ? (
                <>
                  <span className={styles.blocTexte}>{etat.sujet_arene.texte}</span>
                  <span className={styles.blocNote}>{t.etat.sujetJour(etat.sujet_arene.jour)}</span>
                </>
              ) : (
                <span className={styles.blocNote}>{t.etat.sujetAucun}</span>
              )}
            </Bloc>
          ) : null}

          <Bloc vers="/annonces" libelle={t.etat.annonces}>
            <span className={styles.annonces}>
              <span className={styles.blocTexte}>
                {t.etat.annoncesValeur(etat.annonces_ce_mois, etat.plafond_annonces)}
              </span>
              <span className={styles.crans} aria-hidden="true">
                {Array.from({ length: Math.max(etat.plafond_annonces, 0) }, (_, i) => (
                  <span key={i} className={i < etat.annonces_ce_mois ? styles.cranPlein : ''} />
                ))}
              </span>
            </span>
          </Bloc>
        </section>
      </div>
    </>
  )
}

/** A line under « En ce moment »: its label above, its value, and the page that changes it. */
function Bloc({ vers, libelle, children }: { vers: string; libelle: string; children: ReactNode }) {
  return (
    <Link to={vers} className={styles.bloc}>
      <span className={styles.blocLibelle}>{libelle}</span>
      {children}
    </Link>
  )
}

/** A count of the week, with the eight weeks behind it when there are, and last week's figure. */
function Chiffre({
  valeur,
  libelle,
  serie,
}: {
  valeur: number
  libelle: string
  serie: number[] | null
}) {
  const precedente = serie && serie.length >= 2 ? serie[serie.length - 2]! : null
  return (
    <div className={styles.chiffre}>
      <span className={styles.chiffreLibelle}>{libelle}</span>
      <span className={styles.chiffreValeur}>{new Intl.NumberFormat('fr-FR').format(valeur)}</span>
      {serie ? <Barres valeurs={serie} /> : null}
      {precedente !== null ? (
        <span className={styles.chiffrePrecedente}>
          {fr.accueil.semaine.precedente(precedente)}
        </span>
      ) : null}
    </div>
  )
}

/** Eight bars, one per week, this week's in blue; an empty week keeps a stub on the baseline. */
function Barres({ valeurs }: { valeurs: number[] }) {
  const max = Math.max(1, ...valeurs)
  return (
    <span className={styles.barres} aria-hidden="true">
      {valeurs.map((v, i) => (
        <span
          key={i}
          className={i === valeurs.length - 1 ? styles.barreCourante : styles.barre}
          style={{ height: `${Math.max(6, (v / max) * 100)}%` }}
        />
      ))}
    </span>
  )
}

function Chevron() {
  return (
    <svg className={styles.chevron} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M9 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconeCoche() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
