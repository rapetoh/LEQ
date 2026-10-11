import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { Defi, Jeu, ModeleActe, ReponseDicteeDefi } from '@leq/domaine'

import { Incompris, SaisieDictee, Transcription } from '../../composants/dictee/SaisieDictee'
import { fr } from '../../fr'
import {
  etatBrouillon,
  saisieDepuisBrouillon,
  type ManqueBrouillon,
} from '../../modele/brouillonDefi'
import { numeroActe, type SaisieDefi } from '../../modele/defis'
import { creerDefi, dicterDefi } from '../../services/defis'
import { ContenuJeu, TelephoneDefi } from './ApercuDefi'
import { deroule } from './derouleDefi'
import styles from './Banques.module.css'
import local from './DicteeDefi.module.css'
import { phraseProbleme } from './jeu/problemesJeu'

const t = fr.defis.dictee

/**
 * Rebecca says what challenge or game she wants; she sees it as the phone will show it, with how
 * it plays and, for a game, everything it is made of. What only she can decide comes back as
 * questions; she answers out loud or in writing, or asks for a change, and the draft updates.
 * « Créer le défi » stays off until the regular checks accept the draft: nothing half-done is
 * created. « Modifier dans le formulaire » hands the draft to the full form instead.
 */
export function DicteeDefi({
  actes,
  defis,
  onCree,
  onModifier,
}: {
  actes: readonly ModeleActe[]
  defis: readonly Defi[]
  onCree: (defi: Defi) => void
  onModifier: (saisie: SaisieDefi) => void
}) {
  const [reponse, setReponse] = useState<ReponseDicteeDefi | null>(null)
  // A new answer box after each update, so what she said last is not left in it.
  const [tour, setTour] = useState(0)

  if (reponse === null)
    return (
      <SaisieDictee
        intro={t.intro}
        exemple={t.exemple}
        libelleProposer={t.proposer}
        envoyer={(entree) => dicterDefi(entree, null)}
        onResultat={setReponse}
      />
    )

  return (
    <Brouillon
      key={tour}
      reponse={reponse}
      actes={actes}
      defis={defis}
      onMiseAJour={(r) => {
        // Everything she said, in order: the model keeps the whole conversation in view.
        setReponse({ ...r, texte: [reponse.texte, r.texte].filter(Boolean).join('\n') })
        setTour((n) => n + 1)
      }}
      onRecommencer={() => setReponse(null)}
      onCree={onCree}
      onModifier={onModifier}
    />
  )
}

function Brouillon({
  reponse,
  actes,
  defis,
  onMiseAJour,
  onRecommencer,
  onCree,
  onModifier,
}: {
  reponse: ReponseDicteeDefi
  actes: readonly ModeleActe[]
  defis: readonly Defi[]
  onMiseAJour: (r: ReponseDicteeDefi) => void
  onRecommencer: () => void
  onCree: (defi: Defi) => void
  onModifier: (saisie: SaisieDefi) => void
}) {
  const { brouillon, questions, incompris, alertes, corrections } = reponse
  const etat = etatBrouillon(brouillon, defis)
  const jeu = brouillon.format === 'jeu' ? (brouillon.jeu as Jeu | null) : null
  const acte = actes.find((a) => a.ordre === brouillon.ordre_acte) ?? null
  const [erreur, setErreur] = useState<string | null>(null)

  const creation = useMutation({
    mutationFn: async () => {
      if (!etat.pret) throw new Error('incomplet')
      return creerDefi(etat.valeur)
    },
    onSuccess: onCree,
    onError: (e: Error) => setErreur(e.message === 'incomplet' ? null : t.erreurCreation),
  })

  // Questions first, as she will answer them; then what the checks still refuse that no
  // question covers (a game short of words, a sentence without its gap).
  const restes = questions.length > 0 ? [] : etat.pret ? [] : etat.manques.map(phraseManque)

  return (
    <div className={local.brouillon}>
      <div className={local.colonneApercu}>
        <p className={local.etiquette}>{t.apercu}</p>
        <TelephoneDefi brouillon={brouillon} actes={actes} />
      </div>

      <div className={local.colonneDetails}>
        <dl className={local.resume}>
          <Ligne libelle={t.resume.acte}>
            {acte ? t.resume.acteValeur(numeroActe(actes, acte.ordre), acte.titre) : null}
          </Ligne>
          <Ligne libelle={t.resume.type}>
            {brouillon.format === 'jeu'
              ? jeu
                ? t.types.jeu(fr.jeux.mecaniques[jeu.mecanique].nom)
                : null
              : brouillon.format
                ? t.types[brouillon.format]
                : null}
          </Ligne>
          {brouillon.format && brouillon.format !== 'jeu' && brouillon.duree_max_s ? (
            <Ligne libelle={t.resume.duree}>{fr.exercices.duree(brouillon.duree_max_s)}</Ligne>
          ) : null}
          <Ligne libelle={t.resume.points}>
            {brouillon.points === null ? null : t.pointsValeur(brouillon.points)}
          </Ligne>
          <Ligne libelle={t.resume.competence}>{brouillon.competence}</Ligne>
          {brouillon.format && brouillon.format !== 'jeu' && brouillon.seuil_reussite !== null ? (
            <Ligne libelle={t.resume.seuil}>
              {String(brouillon.seuil_reussite).replace('.', ',')}
            </Ligne>
          ) : null}
        </dl>

        {deroule(brouillon).length > 0 ? (
          <div className={local.deroule}>
            {deroule(brouillon).map((phrase) => (
              <p key={phrase}>{phrase}</p>
            ))}
          </div>
        ) : null}

        {jeu ? (
          <section className={local.section}>
            <p className={local.etiquette}>{t.contenu}</p>
            <ContenuJeu jeu={jeu} corrections={corrections} />
          </section>
        ) : null}

        {alertes.length > 0 ? (
          <section className={`${local.section} ${local.aPreciser}`}>
            <p className={local.etiquette}>{t.aVerifier}</p>
            <ul>
              {alertes.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {questions.length > 0 || restes.length > 0 ? (
          <section className={`${local.section} ${local.aPreciser}`}>
            <p className={local.etiquette}>{questions.length > 0 ? t.aPreciser : t.avantDeCreer}</p>
            <ul>
              {[...questions, ...restes].map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className={local.section}>
          <SaisieDictee
            intro={questions.length > 0 || restes.length > 0 ? t.reponseIntro : t.changementIntro}
            exemple={t.reponseExemple}
            libelleProposer={t.mettreAJour}
            envoyer={(entree) => dicterDefi(entree, brouillon)}
            onResultat={onMiseAJour}
          />
        </section>

        <Transcription texte={reponse.texte} />
        <Incompris titre={t.incompris} phrases={incompris} />

        {erreur ? (
          <p className="erreur-champ" role="alert">
            {erreur}
          </p>
        ) : null}

        <div className={styles.piedFormulaire}>
          <div>
            <button
              type="button"
              className="bouton bouton-principal"
              disabled={!etat.pret || creation.isPending}
              onClick={() => {
                setErreur(null)
                creation.mutate()
              }}
            >
              {t.creer}
            </button>
            <button
              type="button"
              className="bouton bouton-secondaire"
              onClick={() => onModifier(saisieDepuisBrouillon(brouillon, defis))}
            >
              {t.modifier}
            </button>
            <button type="button" className="bouton bouton-discret" onClick={onRecommencer}>
              {fr.dictee.recommencer}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Ligne({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <>
      <dt>{libelle}</dt>
      <dd className={children === null ? local.aChoisir : undefined}>
        {children ?? t.resume.aChoisir}
      </dd>
    </>
  )
}

function phraseManque(m: ManqueBrouillon): string {
  if (m.champ === 'probleme_jeu') return phraseProbleme(m.probleme)
  return t.problemes[m.champ]
}
