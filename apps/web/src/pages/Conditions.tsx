import { Document } from '../composants/Document'
import { fr } from '../fr'

export function Conditions() {
  return <Document titre={fr.legal.conditionsTitre} sections={fr.legal.conditions} />
}
