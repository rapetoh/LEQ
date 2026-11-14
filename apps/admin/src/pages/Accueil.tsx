import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Echec, Squelette } from '../composants/Etats'
import { Icone, type NomIcone } from '../composants/Icone'
import { fr } from '../fr'
import { chargerTableau, cleRequeteTableau, type Tableau } from '../services/tableauDeBord'
import styles from './Accueil.module.css'

/**
 * The home of the space.
 *
 * It used to be a grid of cards pointing at the pages already listed in the left menu, which
 * told Rebecca nothing she could not read from the menu itself. It answers three questions now,
 * in the order she would ask them on opening it: what is waiting for me, what is the product
 * doing, and what is still missing before this can be published.
 *
 * With La Ville on (2026-10-24, Rebecca took the défis out of the app), the défis, the
 * exercises and the steps no longer exist for anyone: their count, their week and their
 * to-do leave this page, and the scenes played take their place. With it off, nothing changes.
 */
export function Accueil() {
  const tableau = useQuery({ queryKey: cleRequeteTableau, queryFn: chargerTableau })

  return (
    <div className="page">
      <header className="page-entete">
        <h1>{fr.accueil.titre}</h1>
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

const FONCTIONS = ['arene', 'duels', 'face_a_face', 'ville'] as const

function Contenu({ tableau }: { tableau: Tableau }) {
  const { a_traiter, semaine, etat, a_ecrire } = tableau
  const ville = etat.drapeaux.ville === true
  const areneEnLigne = etat.drapeaux.arene === true
  const enAttente = a_traiter.moderation + a_traiter.echanges + a_traiter.demandes_donnees
  const aEcrire =
    (ville ? 0 : a_ecrire.defis + a_ecrire.exercices) +
    a_ecrire.recompenses +
    a_ecrire.sujets_arene +
    a_ecrire.theses

  return (
    <>
      <section aria-labelledby="titre-attente" className={styles.section}>
        <h2 id="titre-attente">{fr.accueil.attente.titre}</h2>
        {enAttente === 0 ? <p className={styles.sousTitre}>{fr.accueil.attente.rien}</p> : null}
        <div className={styles.filesAttente}>
          <File
            icone="moderation"
            vers="/moderation"
            nombre={a_traiter.moderation}
            libelle={fr.accueil.attente.moderation(a_traiter.moderation)}
          />
          <File
            icone="echanges"
            vers="/echanges"
            nombre={a_traiter.echanges}
            libelle={fr.accueil.attente.echanges(a_traiter.echanges)}
          />
          <File
            icone="exports"
            vers="/exports"
            nombre={a_traiter.demandes_donnees}
            libelle={fr.accueil.attente.demandes(a_traiter.demandes_donnees)}
          />
        </div>
      </section>

      <section aria-labelledby="titre-semaine" className={styles.section}>
        <h2 id="titre-semaine">{fr.accueil.semaine.titre}</h2>
        <p className={styles.sousTitre}>{fr.accueil.semaine.intro}</p>
        <div className={styles.chiffres}>
          {ville && semaine.parties !== undefined ? (
            <Chiffre
              valeur={semaine.parties}
              libelle={fr.accueil.semaine.parties(semaine.parties)}
            />
          ) : null}
          <Chiffre valeur={semaine.prises} libelle={fr.accueil.semaine.prises(semaine.prises)} />
          <Chiffre
            valeur={semaine.personnes}
            libelle={fr.accueil.semaine.personnes(semaine.personnes)}
          />
          {ville ? null : (
            <Chiffre
              valeur={semaine.defis_valides}
              libelle={fr.accueil.semaine.defisValides(semaine.defis_valides)}
            />
          )}
          <Chiffre valeur={semaine.comptes} libelle={fr.accueil.semaine.comptes(semaine.comptes)} />
        </div>
      </section>

      <section aria-labelledby="titre-etat" className={styles.section}>
        <h2 id="titre-etat">{fr.accueil.etat.titre}</h2>
        <div className={`carte ${styles.etat}`}>
          <LigneEtat vers="/drapeaux" libelle={fr.accueil.etat.fonctions}>
            <div className={styles.pastilles}>
              {FONCTIONS.map((cle) => (
                <span
                  key={cle}
                  className={etat.drapeaux[cle] ? styles.pastilleLigne : styles.pastilleHors}
                >
                  {fr.accueil.etat.noms[cle]}
                </span>
              ))}
            </div>
          </LigneEtat>

          {/* Nobody sees the subject of an Arena that is offline: the line would describe a
              week no one is answering. */}
          {areneEnLigne ? (
            <LigneEtat vers="/sujets" libelle={fr.accueil.etat.sujet}>
              <span className={styles.etatValeur}>
                {etat.sujet_arene
                  ? fr.accueil.etat.sujetJour(etat.sujet_arene.texte, etat.sujet_arene.jour)
                  : fr.accueil.etat.sujetAucun}
              </span>
            </LigneEtat>
          ) : null}

          <LigneEtat vers="/annonces" libelle={fr.accueil.etat.annonces}>
            <span className={styles.etatValeur}>
              {fr.accueil.etat.annoncesValeur(etat.annonces_ce_mois, etat.plafond_annonces)}
            </span>
          </LigneEtat>

          <LigneEtat vers="/grille" libelle={fr.accueil.etat.grille}>
            <span className={etat.grille_publiee ? styles.pastilleLigne : styles.pastilleAttention}>
              {etat.grille_publiee ? fr.accueil.etat.grillePubliee : fr.accueil.etat.grilleAbsente}
            </span>
          </LigneEtat>
        </div>
      </section>

      <section aria-labelledby="titre-ecrire" className={styles.section}>
        <h2 id="titre-ecrire">{fr.accueil.ecrire.titre}</h2>
        <p className={styles.sousTitre}>
          {aEcrire === 0 ? fr.accueil.ecrire.rien : fr.accueil.ecrire.intro}
        </p>
        <div className={styles.filesAttente}>
          {ville ? null : (
            <>
              <File
                icone="defis"
                vers="/defis"
                nombre={a_ecrire.defis}
                libelle={fr.accueil.ecrire.defis(a_ecrire.defis)}
                calme
              />
              <File
                icone="exercices"
                vers="/exercices"
                nombre={a_ecrire.exercices}
                libelle={fr.accueil.ecrire.exercices(a_ecrire.exercices)}
                calme
              />
            </>
          )}
          <File
            icone="recompenses"
            vers="/recompenses"
            nombre={a_ecrire.recompenses}
            libelle={fr.accueil.ecrire.recompenses(a_ecrire.recompenses)}
            calme
          />
          <File
            icone="sujets"
            vers="/sujets"
            nombre={a_ecrire.sujets_arene}
            libelle={fr.accueil.ecrire.sujets(a_ecrire.sujets_arene)}
            calme
          />
          <File
            icone="theses"
            vers="/theses"
            nombre={a_ecrire.theses}
            libelle={fr.accueil.ecrire.theses(a_ecrire.theses)}
            calme
          />
        </div>
      </section>
    </>
  )
}

/** A line of « En ce moment »: what it is, where it stands, and the page that changes it. */
function LigneEtat({
  vers,
  libelle,
  children,
}: {
  vers: string
  libelle: string
  children: ReactNode
}) {
  return (
    <Link to={vers} className={styles.etatLigne}>
      <span className={styles.etatLibelle}>{libelle}</span>
      <span className={styles.etatContenu}>{children}</span>
      <span className={styles.chevron} aria-hidden="true">
        ›
      </span>
    </Link>
  )
}

/** A queue: how many, of what, and the way to it. Zero is a good state and looks like one. */
function File({
  icone,
  vers,
  nombre,
  libelle,
  calme = false,
}: {
  icone: NomIcone
  vers: string
  nombre: number
  libelle: string
  calme?: boolean
}) {
  const vide = nombre === 0
  return (
    <Link to={vers} className={`carte ${styles.file} ${vide ? styles.fileVide : ''}`}>
      <span className={calme || vide ? styles.fileMarqueCalme : styles.fileMarque}>
        <Icone nom={icone} taille={17} />
      </span>
      <span className={styles.fileNombre}>{nombre}</span>
      <span className={styles.fileLibelle}>{libelle}</span>
    </Link>
  )
}

function Chiffre({ valeur, libelle }: { valeur: number; libelle: string }) {
  return (
    <div className={`carte ${styles.chiffre}`}>
      <span className={styles.chiffreValeur}>{valeur}</span>
      <span className={styles.chiffreLibelle}>{libelle}</span>
    </div>
  )
}
