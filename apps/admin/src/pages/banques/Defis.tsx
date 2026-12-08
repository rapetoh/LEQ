import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DialogueConfirmation } from '../../composants/Dialogue'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { Chevron } from '../../composants/LigneOuvrable'
import { Echec, Squelette } from '../../composants/Etats'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  grouperParActe,
  minutesDe,
  numeroActe,
  voisinPourEchange,
  type Defi,
  type GroupeActe,
  type ModeleActe,
} from '../../modele/defis'
import { chargerConfiguration, cleRequeteConfiguration } from '../../services/configuration'
import {
  chargerDefis,
  chargerModelesActes,
  cleRequeteActes,
  cleRequeteDefis,
  dupliquerDefi,
  echangerOrdreDefis,
  enregistrerModeleActe,
  supprimerModeleActe,
  type ModeleActeEditable,
} from '../../services/defis'
import styles from './Banques.module.css'
import { Champ } from './FormulaireDefi'
import { DicteeDefi } from './DicteeDefi'
import local from './Defis.module.css'

/** The bank of défis, act by act: reorder, rename an act, open a défi, create one. */
export function Defis() {
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const actes = useQuery({ queryKey: cleRequeteActes, queryFn: chargerModelesActes })
  const defis = useQuery({ queryKey: cleRequeteDefis, queryFn: chargerDefis })
  const [nouvelActe, setNouvelActe] = useState(false)
  const [dictee, setDictee] = useState(false)
  const naviguer = useNavigate()

  const echange = useMutation({
    mutationFn: ({ a, b }: { a: string; b: string }) => echangerOrdreDefis(a, b),
    onSuccess: () => notifier({ type: 'succes', message: fr.defis.ordreEchange }),
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: fr.defis.erreurOrdre, details: erreur.message }),
    // The promise is returned so the arrows stay disabled until the list is fresh.
    onSettled: () => clientRequetes.invalidateQueries({ queryKey: cleRequeteDefis }),
  })

  const [renommage, setRenommage] = useState<number | null>(null)
  // Which acts are open, remembered in this browser: back from editing a challenge, Rebecca
  // finds the act where she left it. Folded by default, so the whole path fits on one screen.
  const [ouverts, setOuverts] = useState<number[]>(() => lireOuverts())
  const basculer = (ordre: number) =>
    setOuverts((courants) => {
      const suivants = courants.includes(ordre)
        ? courants.filter((o) => o !== ordre)
        : [...courants, ordre]
      ecrireOuverts(suivants)
      return suivants
    })
  const toutOuvrir = (ouvrir: boolean) => {
    const suivants = ouvrir ? (actes.data ?? []).map((a) => a.ordre) : []
    ecrireOuverts(suivants)
    setOuverts(suivants)
  }
  // Reusing a challenge without retyping it: the same quiz every Friday with different answers,
  // or one exercise that belongs in two actes.
  const [aDupliquer, setADupliquer] = useState<Defi | null>(null)
  const duplication = useMutation({
    mutationFn: (cible: number) =>
      dupliquerDefi({ defi: aDupliquer!, ordreActe: cible, defis: defis.data ?? [] }),
    onSuccess: (copie) => {
      void defis.refetch()
      setADupliquer(null)
      notifier({ type: 'succes', message: fr.defis.duplique(copie.titre) })
    },
    onError: (e: Error) =>
      notifier({ type: 'erreur', message: fr.defis.erreurDuplication, details: e.message }),
  })

  const acte = useMutation({
    mutationFn: enregistrerModeleActe,
    onSuccess: () => {
      notifier({ type: 'succes', message: fr.defis.acteEnregistre })
      setNouvelActe(false)
      setRenommage(null)
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: fr.defis.edition.erreur, details: erreur.message }),
    onSettled: () => clientRequetes.invalidateQueries({ queryKey: cleRequeteActes }),
  })

  const [aSupprimer, setASupprimer] = useState<ModeleActe | null>(null)
  const suppression = useMutation({
    mutationFn: (ordre: number) => supprimerModeleActe(ordre),
    onSuccess: (_r, ordre) => {
      notifier({ type: 'succes', message: fr.defis.acteSupprime })
      setOuverts((courants) => {
        const suivants = courants.filter((o) => o !== ordre)
        ecrireOuverts(suivants)
        return suivants
      })
    },
    onError: (erreur: Error) =>
      notifier({
        type: 'erreur',
        message: fr.defis.erreurSuppressionActe,
        details: erreur.message,
      }),
    onSettled: () => clientRequetes.invalidateQueries({ queryKey: cleRequeteActes }),
  })

  function deplacer(defi: Defi, direction: 'haut' | 'bas') {
    const voisin = voisinPourEchange(defis.data ?? [], defi.id, direction)
    if (voisin) echange.mutate({ a: defi.id, b: voisin.id })
  }

  const chargement = actes.isPending || defis.isPending
  const erreur = actes.error ?? defis.error
  const groupes = actes.data && defis.data ? grouperParActe(actes.data, defis.data) : []
  const prochainActe = (actes.data ?? []).reduce((max, a) => Math.max(max, a.ordre), 0) + 1
  // The act in the dialog: one being renamed, or the next one being added.
  const indexRenomme = groupes.findIndex((g) => g.acte.ordre === renommage)
  const acteEdite =
    indexRenomme >= 0
      ? {
          acte: groupes[indexRenomme]!.acte,
          ordre: renommage!,
          numero: indexRenomme + 1,
          defis: groupes[indexRenomme]!.defis.length,
        }
      : nouvelActe
        ? { acte: undefined, ordre: prochainActe, numero: groupes.length + 1, defis: 0 }
        : null
  const fermerActe = () => {
    setNouvelActe(false)
    setRenommage(null)
  }
  // « validé à 18 sur 30 »: the 30 is what every take is scored on.
  const configuration = useQuery({
    queryKey: cleRequeteConfiguration,
    queryFn: chargerConfiguration,
  })
  const valeurNoteMax = configuration.data?.find((l) => l.cle === 'note_max_prestation')?.valeur
  const noteMax = typeof valeurNoteMax === 'number' ? valeurNoteMax : null

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{fr.defis.titre}</h1>
        </div>
        <div className={local.enteteBoutons}>
          {(actes.data ?? []).length > 0 ? (
            <button
              type="button"
              className="bouton bouton-discret"
              onClick={() => toutOuvrir(ouverts.length < (actes.data ?? []).length)}
            >
              {ouverts.length < (actes.data ?? []).length
                ? fr.defis.toutDeplier
                : fr.defis.toutReplier}
            </button>
          ) : null}
          <button
            type="button"
            className="bouton bouton-principal"
            disabled={chargement || Boolean(erreur)}
            onClick={() => setDictee(true)}
          >
            {fr.defis.dicter}
          </button>
        </div>
      </header>

      {chargement ? (
        <Squelette lignes={6} />
      ) : erreur ? (
        <Echec
          titre={fr.defis.erreurChargement}
          detail={erreur.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => {
                void actes.refetch()
                void defis.refetch()
              }}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : (
        <>
          {groupes.length === 0 ? <p className="etat">{fr.defis.vide}</p> : null}
          {groupes.map((groupe, index) => (
            <Acte
              key={groupe.acte.ordre}
              groupe={groupe}
              numero={index + 1}
              ouvert={ouverts.includes(groupe.acte.ordre)}
              onBasculer={() => basculer(groupe.acte.ordre)}
              noteMax={noteMax}
              enCours={echange.isPending || defis.isFetching}
              onOuvrirRenommage={() => setRenommage(groupe.acte.ordre)}
              onDeplacer={deplacer}
              onDupliquer={setADupliquer}
            />
          ))}
          <button type="button" className={local.nouvelActe} onClick={() => setNouvelActe(true)}>
            {fr.defis.ajouterActe}
          </button>
        </>
      )}

      <DialogueEdition
        ouvert={acteEdite !== null}
        titre={acteEdite?.acte ? fr.defis.modifierActe : fr.defis.ajouterActe}
        description={acteEdite ? fr.defis.acte(acteEdite.numero) : undefined}
        onFermer={fermerActe}
      >
        {acteEdite ? (
          <FormulaireActe
            acte={acteEdite.acte}
            ordre={acteEdite.ordre}
            enregistrement={acte.isPending}
            onEnregistrer={(valeur) => acte.mutate(valeur)}
            onAnnuler={fermerActe}
            {...(acteEdite.acte
              ? {
                  suppression: {
                    defis: acteEdite.defis,
                    onSupprimer: () => {
                      const aRetirer = acteEdite.acte
                      fermerActe()
                      if (aRetirer) setASupprimer(aRetirer)
                    },
                  },
                }
              : {})}
          />
        ) : null}
      </DialogueEdition>

      <DialogueEdition
        ouvert={dictee}
        titre={fr.defis.dictee.titre}
        large
        onFermer={() => setDictee(false)}
      >
        {dictee ? (
          <DicteeDefi
            actes={actes.data ?? []}
            defis={defis.data ?? []}
            onCree={(defi) => {
              setDictee(false)
              void clientRequetes.invalidateQueries({ queryKey: cleRequeteDefis })
              setOuverts((courants) => {
                const suivants = courants.includes(defi.ordre_acte)
                  ? courants
                  : [...courants, defi.ordre_acte]
                ecrireOuverts(suivants)
                return suivants
              })
              notifier({ type: 'succes', message: fr.defis.dictee.cree(defi.titre) })
            }}
            onModifier={(saisie) => {
              setDictee(false)
              void naviguer('/defis/nouveau', { state: { saisie } })
            }}
          />
        ) : null}
      </DialogueEdition>

      <DialogueEdition
        ouvert={aDupliquer !== null}
        titre={fr.defis.dupliquerTitre}
        description={aDupliquer ? fr.defis.dupliquerIntro(aDupliquer.titre) : undefined}
        onFermer={() => setADupliquer(null)}
      >
        <div className={styles.duplication}>
          {(actes.data ?? []).map((a) => (
            <button
              key={a.ordre}
              type="button"
              className="bouton bouton-secondaire"
              disabled={duplication.isPending}
              onClick={() => duplication.mutate(a.ordre)}
            >
              {fr.defis.acte(numeroActe(actes.data ?? [], a.ordre))} · {a.titre}
            </button>
          ))}
        </div>
      </DialogueEdition>

      <DialogueConfirmation
        ouvert={aSupprimer !== null}
        titre={aSupprimer ? fr.defis.supprimerActeTitre(aSupprimer.titre) : ''}
        message={fr.defis.supprimerActeMessage}
        libelleConfirmer={fr.defis.supprimer}
        libelleAnnuler={fr.commun.annuler}
        onConfirmer={() => {
          if (aSupprimer) suppression.mutate(aSupprimer.ordre)
          setASupprimer(null)
        }}
        onAnnuler={() => setASupprimer(null)}
      />
    </div>
  )
}

const CLE_OUVERTS = 'leq.admin.defis.actesOuverts'

function lireOuverts(): number[] {
  try {
    const brut = localStorage.getItem(CLE_OUVERTS)
    const lu: unknown = brut ? JSON.parse(brut) : []
    return Array.isArray(lu) ? lu.filter((n): n is number => typeof n === 'number') : []
  } catch {
    return []
  }
}

function ecrireOuverts(ouverts: number[]): void {
  try {
    localStorage.setItem(CLE_OUVERTS, JSON.stringify(ouverts))
  } catch {
    // A browser that refuses storage still folds and unfolds; it only forgets.
  }
}

/** The colours of the acts, in order: the app paints its map with the same family. */
const TEINTES_ACTES = ['#114da8', '#ff5e01', '#d99a2b', '#001636', '#1b7f4b']

const CHIFFRES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

function Acte({
  groupe,
  numero,
  ouvert,
  onBasculer,
  noteMax,
  enCours,
  onOuvrirRenommage,
  onDeplacer,
  onDupliquer,
}: {
  groupe: GroupeActe
  /** Its place among the acts, which is the number people read. */
  numero: number
  ouvert: boolean
  onBasculer: () => void
  noteMax: number | null
  enCours: boolean
  onOuvrirRenommage: () => void
  onDeplacer: (defi: Defi, direction: 'haut' | 'bas') => void
  onDupliquer: (defi: Defi) => void
}) {
  const { acte, defis } = groupe
  const provisoires = defis.filter((d) => d.provisoire).length
  const teinte = TEINTES_ACTES[(numero - 1) % TEINTES_ACTES.length]
  return (
    <section
      className={local.acte}
      style={{ '--teinte': teinte } as React.CSSProperties}
      aria-labelledby={`acte-${acte.ordre}`}
    >
      <header className={local.acteEntete}>
        <button
          type="button"
          className={local.bascule}
          aria-expanded={ouvert}
          aria-controls={`defis-acte-${acte.ordre}`}
          aria-label={ouvert ? fr.defis.replier(acte.titre) : fr.defis.deplier(acte.titre)}
          onClick={onBasculer}
        />
        <span className={local.medaillon} aria-hidden="true">
          {CHIFFRES[numero - 1] ?? numero}
        </span>
        <div className={local.acteTextes}>
          <span className={local.surtitre}>
            {fr.defis.acte(numero)} · {fr.defis.nombreDefis(defis.length)}
            {provisoires > 0 ? ` · ${fr.defis.nombreProvisoires(provisoires)}` : ''}
          </span>
          <h2 id={`acte-${acte.ordre}`} className={local.acteTitre}>
            {acte.titre}
          </h2>
          {acte.sous_titre ? <p className={local.acteSousTitre}>{acte.sous_titre}</p> : null}
          {acte.objectif ? (
            <p className={local.acteObjectif}>{fr.defis.acteObjectifLigne(acte.objectif)}</p>
          ) : null}
        </div>
        <div className={local.acteActions}>
          <Link
            to={`/defis/nouveau?acte=${acte.ordre}`}
            className="bouton bouton-secondaire"
            onClick={() => {
              if (!ouvert) onBasculer()
            }}
          >
            {fr.defis.ajouterDefiIci}
          </Link>
          {/* The act's own window holds its title, its subtitle, its goal and its deletion: one
              pencil here instead of a word and a bin on every act. */}
          <button
            type="button"
            className={local.icone}
            aria-label={fr.defis.modifierActe}
            title={fr.defis.modifierActe}
            onClick={onOuvrirRenommage}
          >
            <Picto nom="crayon" />
          </button>
          <span
            className={`${local.chevron} ${ouvert ? local.chevronOuvert : ''}`}
            aria-hidden="true"
          >
            <Picto nom="bas" />
          </span>
        </div>
      </header>

      {!ouvert ? null : defis.length === 0 ? (
        <div className={local.vide}>
          <p>{fr.defis.aucunDefi}</p>
          <Link to={`/defis/nouveau?acte=${acte.ordre}`} className="bouton bouton-secondaire">
            {fr.defis.premierDefi}
          </Link>
        </div>
      ) : (
        <ol className={local.chemin} id={`defis-acte-${acte.ordre}`}>
          {defis.map((defi, index) => (
            <li key={defi.id} className={`${local.etape} ${defi.actif ? '' : local.etapeInactive}`}>
              <span className={local.noeud} aria-hidden="true">
                {index + 1}
              </span>
              <div className={`${local.carte} ligne-ouvrable`}>
                <div className={local.corps}>
                  <Link to={`/defis/${defi.id}`} className={`${local.titre} ligne-ouvrir`}>
                    {defi.titre}
                  </Link>
                  <div className={local.puces}>
                    <span className={local.puce}>
                      <Picto nom="format" />
                      {fr.banques.formats[defi.format]}
                    </span>
                    <span className={local.puce}>
                      <Picto nom="duree" />
                      {fr.defis.minutes(minutesDe(defi.duree_max_s))}
                    </span>
                    <span className={local.puce}>
                      <Picto nom="points" />
                      {fr.defis.points(defi.points)}
                    </span>
                    {/* A game is won by its own rule: its threshold is 0 and is not read. */}
                    {defi.format === 'jeu' ? null : (
                      <span className={local.puce}>
                        <Picto nom="seuil" />
                        {fr.defis.seuil(String(defi.seuil_reussite).replace('.', ','), noteMax)}
                      </span>
                    )}
                  </div>
                </div>
                <div className={local.etats}>
                  {/* Said once in the act's line when every défi of it is provisional. */}
                  {defi.provisoire && provisoires < defis.length ? (
                    <span className={styles.badge}>{fr.banques.badges.provisoire}</span>
                  ) : null}
                  {defi.obligatoire ? null : (
                    <span className={styles.badgeInactif}>{fr.banques.badges.reserve}</span>
                  )}
                  {defi.actif ? null : (
                    <span className={styles.badgeInactif}>{fr.banques.badges.inactif}</span>
                  )}
                </div>
                <div className={local.outils}>
                  <button
                    type="button"
                    className={local.icone}
                    title={fr.defis.monter(defi.titre)}
                    aria-label={fr.defis.monter(defi.titre)}
                    disabled={enCours || index === 0}
                    onClick={() => onDeplacer(defi, 'haut')}
                  >
                    <Picto nom="haut" />
                  </button>
                  <button
                    type="button"
                    className={local.icone}
                    title={fr.defis.descendre(defi.titre)}
                    aria-label={fr.defis.descendre(defi.titre)}
                    disabled={enCours || index === defis.length - 1}
                    onClick={() => onDeplacer(defi, 'bas')}
                  >
                    <Picto nom="bas" />
                  </button>
                  <button
                    type="button"
                    className={local.icone}
                    title={fr.defis.dupliquer}
                    aria-label={fr.defis.dupliquerDefi(defi.titre)}
                    onClick={() => onDupliquer(defi)}
                  >
                    <Picto nom="copie" />
                  </button>
                  <Chevron />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

type NomPicto = 'format' | 'duree' | 'points' | 'seuil' | 'haut' | 'bas' | 'copie' | 'crayon'

/** Small line icons, one stroke weight, drawn for this page's tags and tools. */
function Picto({ nom }: { nom: NomPicto }) {
  const traits: Record<NomPicto, React.ReactNode> = {
    format: <path d="M4 5h12M4 10h12M4 15h7" />,
    duree: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="M10 6v4l2.5 2" />
      </>
    ),
    points: <path d="M11 2 4 11h5l-1 7 7-9h-5z" />,
    seuil: (
      <>
        <circle cx="10" cy="10" r="7" />
        <circle cx="10" cy="10" r="3" />
      </>
    ),
    haut: <path d="m5 12 5-5 5 5" />,
    bas: <path d="m5 8 5 5 5-5" />,
    crayon: (
      <>
        <path d="M12.8 4.2a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L7.5 15.5 4 16l.5-3.5z" />
        <path d="M11.5 5.5l3 3" />
      </>
    ),
    copie: (
      <>
        <rect x="7" y="7" width="10" height="10" rx="2" />
        <path d="M13 4H5a1.5 1.5 0 0 0-1.5 1.5V13" />
      </>
    ),
  }
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {traits[nom]}
    </svg>
  )
}

function FormulaireActe({
  acte,
  ordre,
  enregistrement,
  onEnregistrer,
  onAnnuler,
  suppression,
}: {
  acte: ModeleActe | undefined
  ordre: number
  enregistrement: boolean
  onEnregistrer: (valeur: ModeleActeEditable) => void
  onAnnuler: () => void
  /**
   * An act that exists can be deleted from here once it is empty: an act is emptied by moving
   * its défis, and the database refuses the rest, so while it holds some the footer says how.
   */
  suppression?: { defis: number; onSupprimer: () => void }
}) {
  const id = useId()
  const [titre, setTitre] = useState(acte?.titre ?? '')
  const [sousTitre, setSousTitre] = useState(acte?.sous_titre ?? '')
  const [objectif, setObjectif] = useState(acte?.objectif ?? '')
  const valide = titre.trim() !== ''
  return (
    <form
      className={styles.formulaire}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!valide) return
        onEnregistrer({
          ordre,
          titre: titre.trim(),
          sous_titre: sousTitre.trim() || null,
          objectif: objectif.trim() || null,
        })
      }}
    >
      <Champ id={`${id}-titre`} libelle={fr.defis.acteTitre}>
        <input
          id={`${id}-titre`}
          className="champ"
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
        />
      </Champ>
      <Champ id={`${id}-sous-titre`} libelle={fr.defis.acteSousTitre}>
        <input
          id={`${id}-sous-titre`}
          className="champ"
          value={sousTitre}
          onChange={(e) => setSousTitre(e.target.value)}
        />
      </Champ>
      <Champ id={`${id}-objectif`} libelle={fr.defis.acteObjectif} aide={fr.defis.acteObjectifAide}>
        <textarea
          id={`${id}-objectif`}
          className="champ"
          rows={2}
          value={objectif}
          onChange={(e) => setObjectif(e.target.value)}
        />
      </Champ>
      <div className={styles.piedFormulaire}>
        <div>
          <button
            type="submit"
            className="bouton bouton-principal"
            disabled={!valide || enregistrement}
          >
            {fr.commun.enregistrer}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
            {fr.commun.annuler}
          </button>
        </div>
        {suppression === undefined ? null : suppression.defis > 0 ? (
          <p className={local.suppressionImpossible}>
            {fr.defis.supprimerActeImpossible(suppression.defis)}
          </p>
        ) : (
          <button
            type="button"
            className="bouton bouton-discret-danger"
            onClick={suppression.onSupprimer}
          >
            {fr.defis.supprimerCetActe}
          </button>
        )}
      </div>
    </form>
  )
}
