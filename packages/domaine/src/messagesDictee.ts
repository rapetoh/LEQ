/**
 * What the admin asks Rebecca when a challenge she dictated still lacks a decision only she can
 * take (Défis, « Dicter un défi »). The server builds the list from the fields left empty, so a
 * draft asks exactly what it needs and never the same thing twice.
 */
export const QUESTIONS_BROUILLON_DEFI = {
  format: "C'est un défi où l'on parle, ou un jeu ?",
  mecanique:
    'Quel jeu : les mots qui tombent, la phrase à trou, le bon ordre, sans euh ou les mots imposés ?',
  acte: 'Dans quel acte le placer ?',
  texte_a_lire: 'Quel texte la personne lit-elle à voix haute ?',
  titre: 'Quel nom lui donner ?',
  consigne: 'Que fait la personne pendant ce défi ?',
  competence: 'Quelle compétence travaille-t-il ?',
} as const
