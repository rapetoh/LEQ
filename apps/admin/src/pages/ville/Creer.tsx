import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  CLE_TOI,
  type Activite,
  type Depassement,
  type Lieu,
  type Personnage,
  type ReponseDicteeScene,
} from '@leq/domaine'

import { useSession } from '../../auth/sessionContext'
import { Incompris, SaisieDictee, Transcription } from '../../composants/dictee/SaisieDictee'
import { Echec, Squelette } from '../../composants/Etats'
import { useNotifier } from '../../composants/toastContext'
import { ApercuVille } from '../../composants/ville/ApercuVille'
import { fr } from '../../fr'
import { commandeDecor, partagerDepassements } from '../../modele/ville'
import {
  chargerActivites,
  chargerLieux,
  chargerPersonnages,
  clesVille,
  dicterScene,
  publierScene,
} from '../../services/ville'
import { EtapeLisible, type Marque } from './EtapeLisible'
import styles from './Ville.module.css'

const t = fr.ville.creer

type Publiee = { titre: string; lieu: string; activite: string }

/**
 * Rebecca's creator (docs/VILLE.md): she says the scene she wants, sees it in its decor and read
 * step by step, answers what only she can decide, corrects by voice, and publishes. Nothing is
 * saved before « Publier la scène ».
 */
export function Creer() {
  const lieux = useQuery({ queryKey: clesVille.lieux, queryFn: chargerLieux })
  const activites = useQuery({ queryKey: clesVille.activites, queryFn: chargerActivites })
  const personnages = useQuery({ queryKey: clesVille.personnages, queryFn: chargerPersonnages })
  const [reponse, setReponse] = useState<ReponseDicteeScene | null>(null)
  const [activite, setActivite] = useState('')
  // A new answer box after each update, so what she said last is not left in it.
  const [tour, setTour] = useState(0)
  const [publiee, setPubliee] = useState<Publiee | null>(null)
  const id = useId()

  const chargement = lieux.isPending || activites.isPending || personnages.isPending
  const erreur = lieux.error ?? activites.error ?? personnages.error

  function recommencer() {
    setReponse(null)
    setPubliee(null)
    setActivite('')
    setTour((n) => n + 1)
  }

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
        </div>
      </header>

      {chargement ? (
        <Squelette lignes={4} />
      ) : erreur ? (
        <Echec titre={t.erreurChargement} detail={erreur.message} />
      ) : publiee ? (
        <div className={styles.succes} role="status">
          <span className="vide-marque" aria-hidden="true">
            ✓
          </span>
          <h2>{t.publiee(publiee.titre)}</h2>
          <p>{fr.ville.lieuActivite(publiee.lieu, publiee.activite)}</p>
          <div className={styles.succesActions}>
            <button type="button" className="bouton bouton-principal" onClick={recommencer}>
              {t.autre}
            </button>
            <Link to="/ville/scenes" className="bouton bouton-secondaire">
              {t.voirScenes}
            </Link>
          </div>
        </div>
      ) : reponse === null ? (
        <div className={`carte ${styles.saisie}`}>
          <p className={styles.intro}>{t.intro}</p>
          <div className={styles.choix}>
            <ChoixActivite
              id={`${id}-activite`}
              valeur={activite}
              libre
              lieux={lieux.data ?? []}
              activites={activites.data ?? []}
              onChange={setActivite}
            />
          </div>
          <SaisieDictee
            key={tour}
            intro=""
            exemple={t.exemple}
            libelleProposer={t.proposer}
            attente={t.attente}
            envoyer={(entree) =>
              dicterScene(entree, { brouillon: null, activite: activite || null })
            }
            onResultat={(r) => {
              setReponse(r)
              setActivite(r.brouillon.activite)
            }}
          />
        </div>
      ) : (
        <Brouillon
          key={tour}
          reponse={reponse}
          lieux={lieux.data ?? []}
          activites={activites.data ?? []}
          personnages={personnages.data ?? []}
          activite={activite}
          onActivite={setActivite}
          onMiseAJour={(r) => {
            // Everything she said, in order: the transcript keeps the whole conversation.
            setReponse({ ...r, texte: [reponse.texte, r.texte].filter(Boolean).join('\n') })
            setActivite(r.brouillon.activite)
            setTour((n) => n + 1)
          }}
          onRecommencer={recommencer}
          onPubliee={setPubliee}
        />
      )}
    </div>
  )
}

function ChoixActivite({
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
          const siennes = activites.filter((a) => a.lieu === lieu.cle && a.actif)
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

function Brouillon({
  reponse,
  lieux,
  activites,
  personnages,
  activite,
  onActivite,
  onMiseAJour,
  onRecommencer,
  onPubliee,
}: {
  reponse: ReponseDicteeScene
  lieux: readonly Lieu[]
  activites: readonly Activite[]
  personnages: readonly Personnage[]
  activite: string
  onActivite: (cle: string) => void
  onMiseAJour: (r: ReponseDicteeScene) => void
  onRecommencer: () => void
  onPubliee: (p: Publiee) => void
}) {
  const { brouillon, questions, incompris, alertes, corrections } = reponse
  const { scenario } = brouillon
  const id = useId()
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()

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

  const marque: Marque = (prefixe) => {
    const lignes = corrections.filter(
      (c) => c.chemin === prefixe || c.chemin.startsWith(`${prefixe}.`),
    )
    if (lignes.length === 0) return null
    return lignes.map((c) => (
      <p key={c.chemin} className={styles.corrige}>
        {t.corrige(c.raison)}
      </p>
    ))
  }

  const publication = useMutation({
    mutationFn: () => {
      if (!act) throw new Error('activité inconnue')
      return publierScene({ brouillon, activiteId: act.id, creePar: session?.user.id ?? null })
    },
    onSuccess: () => {
      void clientRequetes.invalidateQueries({ queryKey: clesVille.scenes })
      onPubliee({
        titre: brouillon.titre,
        lieu: lieu?.nom ?? '',
        activite: act?.titre ?? '',
      })
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreurPublication, details: erreur.message }),
  })

  const aVerifier = [...alertes, ...autres.map(libelleDepassement)]

  return (
    <div className={styles.colonnes}>
      <div className={styles.colonneApercu}>
        <p className={styles.etiquette}>{t.decor}</p>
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
          <h2>{brouillon.titre}</h2>
          {marque('titre')}
          <p className={styles.accroche}>{scenario.accroche}</p>
          {marque('accroche')}
          <p className={styles.situation}>{scenario.situation}</p>
          {marque('situation')}
        </div>

        {scenario.etapes.map((etape, i) => (
          <EtapeLisible
            key={i}
            etape={etape}
            index={i}
            total={scenario.etapes.length}
            noms={noms}
            marque={marque}
          />
        ))}

        {bloquants.length > 0 ? (
          <section className={styles.encadre}>
            <p className={styles.etiquette}>{t.avantDePublier}</p>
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

        <section className={styles.bloc}>
          <p className={styles.intro}>
            {questions.length > 0 ? t.reponseIntro : t.changementIntro}
          </p>
          <div className={styles.choix}>
            <ChoixActivite
              id={`${id}-activite`}
              valeur={activite || brouillon.activite}
              libre={false}
              lieux={lieux}
              activites={activites}
              onChange={onActivite}
            />
          </div>
          <SaisieDictee
            intro=""
            exemple={t.reponseExemple}
            libelleProposer={t.mettreAJour}
            attente={t.attente}
            envoyer={(entree) =>
              dicterScene(entree, { brouillon, activite: activite || brouillon.activite })
            }
            onResultat={onMiseAJour}
          />
        </section>

        <Transcription texte={reponse.texte} />
        <Incompris titre={t.incompris} phrases={incompris} />

        <div className={styles.pied}>
          <button
            type="button"
            className="bouton bouton-principal"
            disabled={bloquants.length > 0 || !act || publication.isPending}
            onClick={() => publication.mutate()}
          >
            {t.publier}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onRecommencer}>
            {fr.dictee.recommencer}
          </button>
        </div>
      </div>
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
