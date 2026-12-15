// Pure model of the announcement form (docs/DATA-MODEL.md, `annonces`). No I/O.
import { texteFr } from './texte'
import { NouvelleAnnonceSchema } from '@leq/domaine'

/**
 * What the form sends, checked against the contract. Every announcement goes to everyone (Roch,
 * 2026-10-10): an empty list of regions is « no filter » for `publier_annonce`. It was written
 * null that day, which the contract refuses, so the button sent nothing and said nothing for a
 * month; the test beside this file holds it. No workshop is named either: the app opens
 * « Avec Rebecca » on any announcement, where the workshops already are.
 */
export function lireAnnonce(saisie: { titre: string; corps: string; image: string | null }) {
  return NouvelleAnnonceSchema.safeParse({
    titre: texteFr(saisie.titre),
    corps: texteFr(saisie.corps),
    atelier_id: null,
    regions: [],
    image_chemin: saisie.image,
  })
}
