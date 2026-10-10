import {
  LIBELLES_BLOCAGE,
  LIBELLES_CONTEXTE,
  LIBELLES_OBJECTIF,
  type RegleParcoursEditable,
} from '@leq/domaine'

import { fr } from '../../fr'
import { seuilLisible, type QuestionRegle } from '../../modele/parcours'

const t = fr.parcours

/** The label a person picked on the phone, for a code of the onboarding. */
export function libelleReponse(question: QuestionRegle, valeur: string): string {
  const libelles: Record<string, string> =
    question === 'contexte'
      ? LIBELLES_CONTEXTE
      : question === 'blocage'
        ? LIBELLES_BLOCAGE
        : LIBELLES_OBJECTIF
  return libelles[valeur] ?? valeur
}

/** A rule as one line Rebecca reads: « Ce qui la bloque : « Le trac… » ». */
export function condition(regle: RegleParcoursEditable): string {
  if (regle.source === 'reponse')
    return t.conditionReponse(
      t.questions[regle.question],
      libelleReponse(regle.question, regle.valeur),
    )
  const mesure = t.mesures[regle.mesure]
  return t.conditionMesure(
    mesure.nom,
    t.comparaisons[regle.comparaison],
    t.valeur(seuilLisible(regle.mesure, Number(regle.seuil)), mesure.unite),
  )
}
