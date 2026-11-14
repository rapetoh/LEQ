import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { type AtelierEditable } from '@leq/domaine'
import { useSession } from '../../auth/sessionContext'
import { Interrupteur } from '../../composants/Interrupteur'
import { ChampImage } from '../../composants/ChampImage'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { DicteeFormulaire } from '../../composants/dictee/DicteeFormulaire'
import { Echec, Squelette, Vide } from '../../composants/Etats'
import { FeuilleDate } from '../../composants/Lignes'
import lignes from '../../composants/Lignes.module.css'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import {
  chargerAteliers,
  cleRequeteAteliers,
  creerAtelier,
  dicterAtelier,
  modifierAtelier,
} from '../../services/annonces'
import { chargerRecompenses, cleRequeteRecompenses } from '../../services/recompenses'
import { depuis, validerAtelier, vierge, type SaisieAtelier as Saisie } from '../../modele/ateliers'
import { Champ, Nombre } from '../banques/FormulaireDefi'
import styles from '../banques/Banques.module.css'

const t = fr.ateliers

function formaterDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' }).format(
    new Date(iso),
  )
}

/** Beside the calendar leaf, which already says the day and the month: the weekday and the hour. */
function formaterJourEtHeure(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function Ateliers() {
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const ateliers = useQuery({ queryKey: cleRequeteAteliers, queryFn: chargerAteliers })
  const recompenses = useQuery({ queryKey: cleRequeteRecompenses, queryFn: chargerRecompenses })
  const [edition, setEdition] = useState<string | null>(null)
  const enEdition = (ateliers.data ?? []).find((a) => a.id === edition) ?? null
  const invalider = () => clientRequetes.invalidateQueries({ queryKey: cleRequeteAteliers })
  const creation = useMutation({
    mutationFn: (valeur: AtelierEditable) => creerAtelier(valeur, session?.user.id ?? ''),
    onSuccess: () => {
      notifier({ type: 'succes', message: t.cree })
      setEdition(null)
      return invalider()
    },
    onError: (e: Error) => notifier({ type: 'erreur', message: t.erreur, details: e.message }),
  })
  const modification = useMutation({
    mutationFn: ({ id, valeur }: { id: string; valeur: Partial<AtelierEditable> }) =>
      modifierAtelier(id, valeur),
    onSuccess: (_, { valeur }) => {
      // The button on the row says what changed for the people using the app; the form says it
      // was saved.
      const message =
        Object.keys(valeur).length === 1 && valeur.publie !== undefined
          ? valeur.publie
            ? t.publieFait
            : t.depublieFait
          : t.enregistre
      notifier({ type: 'succes', message })
      setEdition(null)
      return invalider()
    },
    onError: (e: Error) => notifier({ type: 'erreur', message: t.erreur, details: e.message }),
  })
  const enregistrement = creation.isPending || modification.isPending
  // Read once when the page opens: a workshop does not turn « passé » under her eyes.
  const [maintenant] = useState(() => Date.now())

  return (
    <div className="page">
      <header className={styles.entete}>
        <div>
          <h1>{t.titre}</h1>
        </div>
        <button
          type="button"
          className="bouton bouton-principal"
          disabled={edition === 'nouveau'}
          onClick={() => setEdition('nouveau')}
        >
          {t.creer}
        </button>
      </header>
      {ateliers.isPending ? (
        <Squelette lignes={3} />
      ) : ateliers.isError ? (
        <Echec
          titre={t.erreurChargement}
          detail={ateliers.error.message}
          action={
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => void ateliers.refetch()}
            >
              {fr.commun.reessayer}
            </button>
          }
        />
      ) : ateliers.data.length === 0 ? (
        <Vide marque="◉" titre={t.vide} texte={t.videTexte} />
      ) : (
        <div className={`carte ${lignes.liste}`}>
          {ateliers.data.map((a) => {
            const passe = new Date(a.date_debut).getTime() < maintenant
            const meta = [a.en_ligne ? t.enLigne : a.lieu]
            if (a.places !== null) meta.push(t.places(a.places))
            return (
              <div
                key={a.id}
                className={`${lignes.ligne} ${a.publie && !passe ? '' : lignes.eteinte}`}
              >
                <FeuilleDate iso={a.date_debut} libelle={formaterDate(a.date_debut)} />
                <div className={lignes.corps}>
                  <span className={lignes.titre}>{a.titre}</span>
                  <p className={lignes.texte}>{formaterJourEtHeure(a.date_debut)}</p>
                  <p className={lignes.meta}>{meta.join(' · ')}</p>
                </div>
                <div className={lignes.cote}>
                  <div className={lignes.pastilles}>
                    {passe ? (
                      <span className={lignes.pastilleCalme}>{t.passe}</span>
                    ) : (
                      <span className={a.publie ? lignes.pastilleSucces : lignes.pastille}>
                        {a.publie ? t.publie : t.brouillon}
                      </span>
                    )}
                  </div>
                  <div className={lignes.actions}>
                    {passe && !a.publie ? null : (
                      <button
                        type="button"
                        className="bouton bouton-discret"
                        disabled={enregistrement}
                        onClick={() =>
                          modification.mutate({ id: a.id, valeur: { publie: !a.publie } })
                        }
                      >
                        {a.publie ? t.depublier : t.publier}
                      </button>
                    )}
                    <button
                      type="button"
                      className="bouton bouton-secondaire"
                      onClick={() => setEdition(a.id)}
                    >
                      {t.modifier}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <DialogueEdition
        ouvert={edition !== null}
        titre={edition === 'nouveau' ? t.creer : t.modifierTitre}
        onFermer={() => setEdition(null)}
        large
      >
        {edition === 'nouveau' ? (
          <FormulaireAtelier
            initiale={vierge()}
            recompenses={recompenses.data ?? []}
            enregistrement={enregistrement}
            onEnregistrer={(v) => creation.mutate(v)}
            onAnnuler={() => setEdition(null)}
          />
        ) : enEdition ? (
          <FormulaireAtelier
            initiale={depuis(enEdition)}
            recompenses={recompenses.data ?? []}
            enregistrement={enregistrement}
            onEnregistrer={(v) => modification.mutate({ id: enEdition.id, valeur: v })}
            onAnnuler={() => setEdition(null)}
          />
        ) : null}
      </DialogueEdition>
    </div>
  )
}

function FormulaireAtelier({
  initiale,
  recompenses,
  enregistrement,
  onEnregistrer,
  onAnnuler,
}: {
  initiale: Saisie
  recompenses: ReadonlyArray<{ id: string; titre: string; type: string }>
  enregistrement: boolean
  onEnregistrer: (valeur: AtelierEditable) => void
  onAnnuler: () => void
}) {
  const id = useId()
  const [s, setS] = useState<Saisie>(initiale)
  const [erreurs, setErreurs] = useState<Record<string, string>>({})
  const c = t.champs
  const maj = <K extends keyof Saisie>(k: K, v: Saisie[K]) => {
    setS((courante) => ({ ...courante, [k]: v }))
    setErreurs({})
  }
  const nouveau = initiale.titre === ''
  const [date = '', heure = ''] = s.date_debut.split('T')
  const joindre = (jour: string, horaire: string) =>
    jour === '' && horaire === '' ? '' : `${jour}T${horaire}`
  // A place is bought with a reward of the shop: the distinctions are given, never exchanged.
  const echangeables = recompenses.filter((r) => r.type !== 'distinction')
  return (
    <form
      className={`carte ${styles.formulaire}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const r = validerAtelier(s)
        if (!r.ok) {
          setErreurs(r.erreurs)
          return
        }
        onEnregistrer(r.valeur)
      }}
    >
      <DicteeFormulaire
        ouverte={nouveau}
        libelleOuvrir={s.titre === '' ? t.dictee.ouvrir : t.dictee.modifier}
        libelleFermer={t.dictee.fermer}
        intro={s.titre === '' ? t.dictee.intro : t.dictee.introModifier}
        exemple={t.dictee.exemple}
        libelleProposer={t.dictee.proposer}
        erreur={t.dictee.erreur}
        envoyer={(entree) =>
          dicterAtelier(
            s.titre === ''
              ? entree
              : {
                  ...entree,
                  parametres: {
                    brouillon: {
                      titre: s.titre,
                      date: date,
                      heure: heure,
                      en_ligne: s.en_ligne,
                      lieu: s.lieu,
                      places: s.places,
                      description: s.description,
                      lien: s.lien,
                    },
                  },
                },
          )
        }
        onResultat={({ brouillon: b }) => {
          setS((courante) => ({
            ...courante,
            titre: b.titre,
            date_debut: b.date === '' && b.heure === '' ? '' : `${b.date}T${b.heure}`,
            en_ligne: b.en_ligne,
            lieu: b.lieu,
            places: b.places === null ? '' : String(b.places),
            description: b.description,
            lien: b.lien ?? '',
          }))
          setErreurs({})
        }}
      />
      <Champ id={`${id}-titre`} libelle={c.titre} erreur={erreurs.titre ?? null}>
        <input
          id={`${id}-titre`}
          className="champ"
          value={s.titre}
          onChange={(e) => maj('titre', e.target.value)}
          aria-invalid={erreurs.titre ? 'true' : undefined}
        />
      </Champ>
      <div className={styles.grilleChamps}>
        <Champ id={`${id}-date`} libelle={c.date} erreur={erreurs.date_debut ?? null}>
          {/* The day and the hour apart: a dictated workshop often comes with one of the two,
              and a field that holds both cannot keep half of it. */}
          <div className={styles.formulaireInline}>
            <input
              id={`${id}-date`}
              type="date"
              className="champ"
              style={{ flex: '1 1 150px' }}
              value={date}
              onChange={(e) => maj('date_debut', joindre(e.target.value, heure))}
              aria-invalid={erreurs.date_debut ? 'true' : undefined}
            />
            <input
              type="time"
              className="champ"
              style={{ flex: '0 1 120px' }}
              aria-label={c.heure}
              value={heure}
              onChange={(e) => maj('date_debut', joindre(date, e.target.value))}
              aria-invalid={erreurs.date_debut ? 'true' : undefined}
            />
          </div>
        </Champ>
        <Champ
          id={`${id}-places`}
          libelle={c.places}
          aide={c.placesAide}
          erreur={erreurs.places ?? null}
        >
          <Nombre
            id={`${id}-places`}
            valeur={s.places}
            invalide={Boolean(erreurs.places)}
            onChange={(v) => maj('places', v)}
          />
        </Champ>
      </div>
      <div className={styles.interrupteurLigne}>
        <Interrupteur
          id={`${id}-en-ligne`}
          actif={s.en_ligne}
          libelle={c.enLigne}
          onChange={(v) => maj('en_ligne', v)}
        />
        <label htmlFor={`${id}-en-ligne`} className="etiquette" style={{ marginBottom: 0 }}>
          {c.enLigne}
        </label>
      </div>
      {s.en_ligne ? null : (
        <Champ id={`${id}-lieu`} libelle={c.lieu} aide={c.lieuAide} erreur={erreurs.lieu ?? null}>
          <input
            id={`${id}-lieu`}
            className="champ"
            value={s.lieu}
            onChange={(e) => maj('lieu', e.target.value)}
            aria-invalid={erreurs.lieu ? 'true' : undefined}
          />
        </Champ>
      )}
      <Champ id={`${id}-description`} libelle={c.description} aide={c.descriptionAide}>
        <textarea
          id={`${id}-description`}
          className="champ"
          rows={3}
          value={s.description}
          onChange={(e) => maj('description', e.target.value)}
        />
      </Champ>
      <ChampImage
        usage="ateliers"
        valeur={s.image_chemin}
        onChange={(chemin) => maj('image_chemin', chemin)}
        libelle={c.image}
        aide={c.imageAide}
      />
      <div className={styles.grilleChamps}>
        <Champ id={`${id}-lien`} libelle={c.lien} aide={c.lienAide}>
          <input
            id={`${id}-lien`}
            className="champ"
            type="url"
            inputMode="url"
            value={s.lien}
            onChange={(e) => maj('lien', e.target.value)}
          />
        </Champ>
        {echangeables.length > 0 ? (
          <Champ id={`${id}-recompense`} libelle={c.recompense} aide={c.recompenseAide}>
            <select
              id={`${id}-recompense`}
              className="champ"
              value={s.recompense_id}
              onChange={(e) => maj('recompense_id', e.target.value)}
            >
              <option value="">{c.sansRecompense}</option>
              {echangeables.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.titre}
                </option>
              ))}
            </select>
          </Champ>
        ) : null}
      </div>
      <div className={styles.interrupteurLigne}>
        <Interrupteur
          id={`${id}-publie`}
          actif={s.publie}
          libelle={c.publie}
          onChange={(v) => maj('publie', v)}
        />
        <div>
          <label htmlFor={`${id}-publie`} className="etiquette" style={{ marginBottom: 0 }}>
            {c.publie}
          </label>
          <p className={styles.aide}>{c.publieAide}</p>
        </div>
      </div>
      <div className={styles.piedFormulaire}>
        <div>
          <button type="submit" className="bouton bouton-principal" disabled={enregistrement}>
            {fr.commun.enregistrer}
          </button>
          <button type="button" className="bouton bouton-discret" onClick={onAnnuler}>
            {fr.commun.annuler}
          </button>
        </div>
      </div>
    </form>
  )
}
