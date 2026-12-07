import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import { SaisieDictee, Transcription } from '../../composants/dictee/SaisieDictee'
import { fr } from '../../fr'
import { criteresRetires, type CritereEditable } from '../../modele/grille'
import {
  dicterGrille,
  remplacerCriteres,
  type CriterePropose,
  type GrilleAvecCriteres,
  type ReponseGrille,
} from '../../services/grille'
import local from './Grille.module.css'
import { nomMesure } from './mesures'

const t = fr.grille.dictee
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/**
 * The grid drafted for Rebecca. She says what matters to her (or nothing: the draft then starts
 * from what she decided in September), reads the whole grid with the note three typical speakers
 * would get, and keeps it in the draft she opened, where she corrects it criterion by criterion
 * before publishing. Nothing is written until she keeps it.
 */
export function DicteeGrille({
  grille,
  onGardee,
}: {
  grille: GrilleAvecCriteres
  onGardee: () => void
}) {
  const [reponse, setReponse] = useState<ReponseGrille | null>(null)
  const corrige = grille.criteres.length > 0

  if (reponse === null) {
    return (
      <SaisieDictee
        intro={corrige ? t.introCorriger : t.intro}
        exemple={t.exemple}
        libelleProposer={t.proposer}
        envoyer={(entree) => dicterGrille(entree, corrige ? grille.id : null)}
        onResultat={setReponse}
        attente={t.attente}
        erreur={t.erreur}
        sansMots={!corrige}
      />
    )
  }
  return (
    <Proposition
      reponse={reponse}
      grille={grille}
      onRecommencer={() => setReponse(null)}
      onGardee={onGardee}
    />
  )
}

function Proposition({
  reponse,
  grille,
  onRecommencer,
  onGardee,
}: {
  reponse: ReponseGrille
  grille: GrilleAvecCriteres
  onRecommencer: () => void
  onGardee: () => void
}) {
  const proposition = reponse.proposition
  const garder = useMutation({
    mutationFn: () => {
      const criteres: CritereEditable[] = (proposition?.criteres ?? []).map((c, i) => ({
        cle: c.cle,
        nom: c.nom,
        definition: c.definition,
        source: c.source,
        exemple_cinq: c.source === 'jugement' ? c.exemple_cinq : null,
        exemple_deux: c.source === 'jugement' ? c.exemple_deux : null,
        regle: c.regle,
        ordre: i + 1,
      }))
      return remplacerCriteres(grille.id, criteres)
    },
    onSuccess: onGardee,
  })

  if (!proposition) {
    return (
      <div className={local.proposition}>
        <Transcription texte={reponse.texte} />
        <p className="erreur-champ" role="alert">
          {t.echec}
        </p>
        <div className={local.pied}>
          <button type="button" className="bouton bouton-principal" onClick={onRecommencer}>
            {fr.dictee.recommencer}
          </button>
        </div>
      </div>
    )
  }

  const { calibrage } = proposition
  const retires = criteresRetires(grille.criteres, proposition.criteres)
  return (
    <div className={local.proposition}>
      <Transcription texte={reponse.texte} />

      <section aria-labelledby="calibrage">
        <h3 id="calibrage" className="etiquette">
          {t.calibrage}
        </h3>
        <div className={local.calibrage}>
          {(['debutant', 'correct', 'entraine'] as const).map((profil) => (
            <div key={profil} className={local.profil}>
              <span className={local.profilNote}>
                {t.note(nombre.format(calibrage[profil]), nombre.format(calibrage.max))}
              </span>
              <span className={local.profilNom}>{t.profils[profil]}</span>
            </div>
          ))}
        </div>
      </section>

      <ol className={local.axes}>
        {proposition.criteres.map((critere, i) => (
          <Axe key={`${critere.cle}-${i}`} critere={critere} numero={i + 1} />
        ))}
      </ol>

      {proposition.questions.length > 0 ? (
        <section aria-labelledby="questions" className={local.questions}>
          <h3 id="questions" className="etiquette">
            {t.questions}
          </h3>
          <ul>
            {proposition.questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {retires.length > 0 ? (
        <section aria-labelledby="retires" className={local.questions}>
          <h3 id="retires" className="etiquette">
            {t.retires(retires.length)}
          </h3>
          <ul>
            {retires.map((critere) => (
              <li key={critere.cle}>{critere.nom}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {garder.isError ? (
        <p className="erreur-champ" role="alert">
          {t.erreurGarder}
        </p>
      ) : null}

      <div className={local.pied}>
        <button
          type="button"
          className="bouton bouton-principal"
          disabled={garder.isPending}
          onClick={() => garder.mutate()}
        >
          {grille.criteres.length > 0 ? t.remplacer : t.garder}
        </button>
        <button
          type="button"
          className="bouton bouton-discret"
          disabled={garder.isPending}
          onClick={onRecommencer}
        >
          {fr.dictee.recommencer}
        </button>
      </div>
    </div>
  )
}

/** One drafted criterion: its name, how it is scored, what it looks at, and why, for her. */
function Axe({ critere, numero }: { critere: CriterePropose; numero: number }) {
  return (
    <li className={local.axe}>
      <span className={local.axeNumero}>{numero}</span>
      <div className={local.axeTexte}>
        <span className={local.axeNom}>{critere.nom}</span>
        <p className={local.axeDetail}>
          {[
            fr.grille.sources[critere.source],
            fr.grille.surMax(critere.regle.score_max),
            ...critere.regle.elements.map((e) => nomMesure(e.mesure)),
          ].join(' · ')}
        </p>
        <p className={local.definition}>{critere.definition}</p>
        {critere.pourquoi ? <p className={local.pourquoi}>{critere.pourquoi}</p> : null}
        {critere.source === 'jugement' && critere.exemple_cinq && critere.exemple_deux ? (
          <details className={local.exemples}>
            <summary>{t.exemples}</summary>
            <p className="etiquette">{t.exempleCinq}</p>
            <p className={local.exemple}>{critere.exemple_cinq}</p>
            <p className="etiquette">{t.exempleDeux}</p>
            <p className={local.exemple}>{critere.exemple_deux}</p>
          </details>
        ) : null}
      </div>
    </li>
  )
}
