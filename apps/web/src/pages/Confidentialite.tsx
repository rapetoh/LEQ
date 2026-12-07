import { Document } from '../composants/Document'
import { fr } from '../fr'

// Chapter 2, written for the person reading it: what is kept, who processes it, what they can do.
export function Confidentialite() {
  return <Document titre={fr.legal.confidentialiteTitre} sections={fr.legal.confidentialite} />
}
