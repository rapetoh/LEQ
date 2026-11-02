// The city's own people: how each host looks when nobody has told the page otherwise. The
// database's `personnages` carry the same values; Rebecca's new characters arrive with theirs.
import { PEAUX, CHEVEUX } from './perso.js'

export const CASTING = {
  toi: { peau: PEAUX[3], cheveux: { style: 'afro', couleur: CHEVEUX.noir }, tenue: 'chemise', haut: '#FFBD59', bas: '#26334f', chaussures: '#f4f1ea' },
  retor: { peau: PEAUX[0], cheveux: { style: 'plaque', couleur: CHEVEUX.noir }, tenue: 'robe', sourcils: 'malin', levres: '#8a4a42' },
  ines: { peau: PEAUX[2], cheveux: { style: 'chignon', couleur: CHEVEUX.brun }, tenue: 'tablier', haut: '#f4efe6', bas: '#3b3a44', tablier: '#2f6b55' },
  juge: { peau: PEAUX[4], tenue: 'robe', cheveux: { style: 'couronne', couleur: CHEVEUX.gris }, sourcils: 'severe', lunettes: '#7a6440' },
  karim: { peau: PEAUX[1], cheveux: { style: 'court', couleur: CHEVEUX.brun }, tenue: 'tailleur', haut: '#24324f', bas: '#24324f', cravate: '#FF5E01' },
  lea: { peau: PEAUX[0], cheveux: { style: 'long', couleur: CHEVEUX.roux }, tenue: 'pull', haut: '#7fb3e8', bas: '#33415c' },
  sam: { peau: PEAUX[3], cheveux: { style: 'court', couleur: CHEVEUX.noir }, tenue: 'pull', haut: '#33415c', bas: '#26334f', barbe: true, lunettes: '#1b1c22' },
  mamadou: { peau: PEAUX[5], cheveux: { style: 'chauve', couleur: CHEVEUX.noir }, tenue: 'tablier', haut: '#86c06a', bas: '#3b3a44', tablier: '#2f6b55', barbe: true },
  diallo: { peau: PEAUX[4], cheveux: { style: 'tresses', couleur: CHEVEUX.noir }, tenue: 'tailleur', haut: '#f4efe6', bas: '#33415c', cravate: '#114DA8', revers: '#d8d0c4' },
  okafor: { peau: PEAUX[5], cheveux: { style: 'couronne', couleur: CHEVEUX.gris }, tenue: 'chemise', haut: '#e9dcc4', bas: '#4a3b2f', lunettes: '#5b4a35' },
  maire: { peau: PEAUX[1], cheveux: { style: 'court', couleur: CHEVEUX.gris }, tenue: 'tailleur', haut: '#2b3550', bas: '#2b3550', cravate: '#e33b3b' },
  roux: { peau: PEAUX[0], cheveux: { style: 'queue', couleur: CHEVEUX.blond }, tenue: 'tailleur', haut: '#7a4e8c', bas: '#33415c', cravate: '#FFBD59', revers: '#5e3a6e' },
  president: { peau: PEAUX[4], tenue: 'robe', cheveux: { style: 'couronne', couleur: CHEVEUX.gris }, sourcils: 'severe', lunettes: '#7a6440' },
  greffiere: { peau: PEAUX[4], cheveux: { style: 'tresses', couleur: CHEVEUX.noir }, tenue: 'robe', lunettes: '#1b1c22' },
  fontaine: { peau: PEAUX[0], cheveux: { style: 'chignon', couleur: CHEVEUX.gris }, tenue: 'pull', haut: '#c96f8a', bas: '#3b3a44', lunettes: '#7a3b52' },
  voisin: { peau: PEAUX[0], cheveux: { style: 'chauve', couleur: CHEVEUX.gris }, tenue: 'pull', haut: '#86c3ec', bas: '#33415c', sourcils: 'severe' },
}

/** Passers-by: drawn from these, varied by skin and colour, for crowds and the streets. */
export const PASSANTS = [
  { peau: PEAUX[2], cheveux: { style: 'tresses', couleur: CHEVEUX.noir }, tenue: 'pull', haut: '#e85d4a', bas: '#2b3550' },
  { peau: PEAUX[0], cheveux: { style: 'queue', couleur: CHEVEUX.blond }, tenue: 'chemise', haut: '#86c06a', bas: '#33415c' },
  { peau: PEAUX[3], cheveux: { style: 'afro', couleur: CHEVEUX.noir }, tenue: 'pull', haut: '#7a4e8c', bas: '#2b3550' },
  { peau: PEAUX[1], cheveux: { style: 'chignon', couleur: CHEVEUX.roux }, tenue: 'chemise', haut: '#86c3ec', bas: '#33415c' },
  { peau: PEAUX[5], cheveux: { style: 'court', couleur: CHEVEUX.noir }, tenue: 'chemise', haut: '#f4efe6', bas: '#24324f' },
  { peau: PEAUX[1], cheveux: { style: 'court', couleur: CHEVEUX.chatain }, tenue: 'pull', haut: '#f2c14e', bas: '#2b3550' },
  { peau: PEAUX[4], cheveux: { style: 'long', couleur: CHEVEUX.noir }, tenue: 'pull', haut: '#114DA8', bas: '#3b3a44' },
  { peau: PEAUX[2], cheveux: { style: 'plaque', couleur: CHEVEUX.brun }, tenue: 'tailleur', haut: '#3b3a44', bas: '#3b3a44', cravate: '#86c06a' },
  { peau: PEAUX[0], cheveux: { style: 'long', couleur: CHEVEUX.chatain }, tenue: 'chemise', haut: '#FFBD59', bas: '#26334f' },
  { peau: PEAUX[3], cheveux: { style: 'chauve', couleur: CHEVEUX.noir }, tenue: 'pull', haut: '#e07a5f', bas: '#2b3550', barbe: true },
]
