import type { ImageSourcePropType } from 'react-native'

// Each place of the city as the 3D city draws it, by day, in its street: the picture the home's
// scene of the day and « Ta dernière scène » carry. Drawn from the city itself by
// `packages/ville/outils/vignettes.mjs`, so a place looks the same on the home and on the map; the
// phone, which has no building, is its call decor.
// A place Rebecca created has no picture of its own and shows the whole city.

const VIGNETTES: Readonly<Record<string, ImageSourcePropType>> = {
  auditorium: require('../../../assets/lieux/auditorium.jpg'),
  banque: require('../../../assets/lieux/banque.jpg'),
  bibliotheque: require('../../../assets/lieux/bibliotheque.jpg'),
  bureau: require('../../../assets/lieux/bureau.jpg'),
  cabinet: require('../../../assets/lieux/cabinet.jpg'),
  cafe: require('../../../assets/lieux/cafe.jpg'),
  chez_toi: require('../../../assets/lieux/chez_toi.jpg'),
  ecole: require('../../../assets/lieux/ecole.jpg'),
  fac: require('../../../assets/lieux/fac.jpg'),
  gare: require('../../../assets/lieux/gare.jpg'),
  incubateur: require('../../../assets/lieux/incubateur.jpg'),
  mairie: require('../../../assets/lieux/mairie.jpg'),
  marche: require('../../../assets/lieux/marche.jpg'),
  musee: require('../../../assets/lieux/musee.jpg'),
  parc: require('../../../assets/lieux/parc.jpg'),
  radio: require('../../../assets/lieux/radio.jpg'),
  restaurant: require('../../../assets/lieux/restaurant.jpg'),
  salle_des_fetes: require('../../../assets/lieux/salle_des_fetes.jpg'),
  stade: require('../../../assets/lieux/stade.jpg'),
  studio_tv: require('../../../assets/lieux/studio_tv.jpg'),
  telephone: require('../../../assets/lieux/telephone.jpg'),
  theatre: require('../../../assets/lieux/theatre.jpg'),
  tribunal: require('../../../assets/lieux/tribunal.jpg'),
}

/** The whole city, for a place without a picture and for « toutes les scènes gagnées ». */
export const VIGNETTE_VILLE: ImageSourcePropType = require('../../../assets/lieux/ville.jpg')

/** Width over height of every picture (354 × 300 points, drawn at 3×). */
export const RATIO_VIGNETTE = 354 / 300

export function vignetteDuLieu(cle: string | null | undefined): ImageSourcePropType {
  return (cle ? VIGNETTES[cle] : undefined) ?? VIGNETTE_VILLE
}
