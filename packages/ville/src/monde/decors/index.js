// Every decor the host can ask for, by the key the database uses (`activites.decor`).
import { cafeTerrasse } from './cafe.js'
import { chezToi } from './chez_toi.js'
import { marche, meeting, parc } from './foules.js'
import { portrait, salleDesFetes, telephone } from './fete.js'
import { fac, mairie } from './institutions.js'
import { radio, theatre } from './scenes.js'
import { bureau, incubateur } from './travail.js'
import { tribunal } from './tribunal.js'

export const DECORS = {
  tribunal,
  cafe: cafeTerrasse,
  chez_toi: chezToi,
  parc,
  marche,
  meeting,
  bureau,
  incubateur,
  radio,
  theatre,
  mairie,
  fac,
  salle_des_fetes: salleDesFetes,
  telephone,
  portrait,
}
