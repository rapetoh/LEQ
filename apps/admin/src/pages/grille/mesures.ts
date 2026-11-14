import { fr } from '../../fr'
import { PREFIXE_PAR_TYPE } from '../../modele/grille'

type Nommee = { nom: string; libelle: string }
const MESURES: Readonly<Record<string, Nommee>> = fr.grille.mesures

/** The short name of a measure, for a criterion's line and a drafted axis. */
export function nomMesure(chemin: string): string {
  if (chemin.startsWith(PREFIXE_PAR_TYPE)) {
    return fr.grille.mesureMot(chemin.slice(PREFIXE_PAR_TYPE.length))
  }
  return MESURES[chemin]?.nom ?? chemin
}

/** The name with its unit, for the select where the measure is chosen. */
export function libelleMesure(chemin: string): string {
  return MESURES[chemin]?.libelle ?? chemin
}
