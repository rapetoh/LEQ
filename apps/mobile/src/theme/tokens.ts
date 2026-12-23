// Design tokens of LEQ, taken from the validated mockup (Brainstorming/, 50 screens).
// Screens never use raw hex values: they read these tokens through useTheme().

export const couleurs = {
  bleuNuit: '#001636',
  bleu: '#114DA8',
  or: '#FFBD59',
  orange: '#FF5E01',
  encre: '#33415c',
  encre2: '#8fa3c4',
  encre3: '#c7d3e8',
  // oklch(0.965 0.006 80) converted to sRGB.
  fondChaud: '#F6F3EF',
  // The light blue the character editor's portrait stands on.
  fondPortrait: '#e8eef9',
  fondCarte: '#FFFFFF',
  orangeDoux: '#FFF3E2',
  // The far end of the hero card's gradient, and the two light inks the mockup sets on it.
  orangeSombre: '#e04e00',
  orangeClair: '#ffe0cc',
  encreClair: '#e6edf8',
  bleuDoux: '#e8effc',
  // The pale end of the map's land gradient.
  bleuDouxClair: '#f6f9ff',
  vertDoux: '#e8f3ec',
  // oklch(0.93 0.01 80): the neutral tile behind a grey icon.
  neutreDoux: '#ECE8E1',
  vert: '#2c7a4b',
  rouge: '#c2410c',
  // A green and an orange that read on bleu nuit, for chips: the two above are drawn for a light
  // page and go muddy on the dark one.
  vertSurNuit: '#8FD9AE',
  vertSurNuitFond: 'rgba(95, 184, 132, 0.18)',
  orangeSurNuit: '#FFA36E',
  orangeSurNuitFond: 'rgba(255, 94, 1, 0.2)',
  // A wrong answer or a running-out clock on bleu nuit.
  roseSurNuit: '#FF8A9E',
  roseSurNuitFond: 'rgba(255, 138, 158, 0.14)',
  // The chosen plan on the offer page: a gold wash under a gold border.
  orSurNuitFond: 'rgba(255, 189, 89, 0.1)',
  // White veils on bleu nuit, for the games: a chip, its border, a lane.
  voile: 'rgba(255, 255, 255, 0.12)',
  voileFort: 'rgba(255, 255, 255, 0.35)',
  voileClair: 'rgba(255, 255, 255, 0.08)',
  // The games' own green and the dark edge of their keys: a right answer lights up in it.
  vertJeu: '#22b066',
  vertJeuSombre: '#168a4e',
  socleTouche: '#c8d3e6',
  orangeSocle: '#c24300',
  blanc: '#FFFFFF',
  // Rétor's voice in the face-à-face: a cool blue that goes white at the heart, against the
  // person's gold (components/debat/OrbeVoix.tsx).
  voixRetor: '#6E95E6',
  voixRetorClair: '#9DB8F2',
  voixRetorPale: '#C9D8FA',
  voixRetorBlanc: '#F4F7FF',
  voixToiPale: '#FFF4DC',
  voixToiVoile: '#FFE0A8',
} as const

export const rayons = {
  s: 12,
  m: 14,
  l: 16,
  xl: 18,
  xxl: 20,
  xxxl: 22,
  hero: 24,
  pilule: 100,
} as const

export const espaces = {
  xxs: 4,
  xs: 8,
  s: 12,
  m: 16,
  l: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const

// Font family names as registered by @expo-google-fonts/manrope (loaded in app/_layout.tsx).
export const polices = {
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extraBold: 'Manrope_800ExtraBold',
} as const

export const typographie = {
  titreHero: { fontFamily: polices.extraBold, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  titreEcran: { fontFamily: polices.extraBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  titreSection: { fontFamily: polices.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  titreCarte: { fontFamily: polices.bold, fontSize: 17, lineHeight: 22 },
  corps: { fontFamily: polices.medium, fontSize: 16, lineHeight: 24 },
  corpsFort: { fontFamily: polices.semiBold, fontSize: 16, lineHeight: 24 },
  petit: { fontFamily: polices.medium, fontSize: 13, lineHeight: 18 },
  etiquette: { fontFamily: polices.bold, fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  bouton: { fontFamily: polices.extraBold, fontSize: 16, lineHeight: 20 },
  chiffre: { fontFamily: polices.extraBold, fontSize: 32, lineHeight: 36, letterSpacing: -0.5 },
} as const

export type Theme = {
  nom: 'clair' | 'sombre'
  sombre: boolean
  // Content screens (warm white in the mockup, bleu nuit at night).
  fond: string
  carte: string
  carteDouce: string
  texte: string
  texteSecondaire: string
  texteTertiaire: string
  bordure: string
  // Action (orange) and voice (or).
  accent: string
  accentDoux: string
  accentTexte: string
  voix: string
  voixDoux: string
  lien: string
  // Hero screens are always bleu nuit, whatever the mode.
  hero: string
  heroTexte: string
  heroTexteSecondaire: string
  heroBordure: string
  /** Cards on a bleu nuit screen (the mockup's #0d2a4e). */
  heroCarte: string
  succes: string
  erreur: string
  barreOnglets: string
  barreOngletsBordure: string
  ongletActif: string
  ongletInactif: string
}

export const themeClair: Theme = {
  nom: 'clair',
  sombre: false,
  fond: couleurs.fondChaud,
  carte: couleurs.fondCarte,
  carteDouce: couleurs.bleuDoux,
  texte: couleurs.bleuNuit,
  texteSecondaire: couleurs.encre,
  texteTertiaire: couleurs.encre2,
  bordure: couleurs.encre3,
  accent: couleurs.orange,
  accentDoux: couleurs.orangeDoux,
  accentTexte: couleurs.blanc,
  voix: couleurs.or,
  voixDoux: '#FFF1D6',
  lien: couleurs.bleu,
  hero: couleurs.bleuNuit,
  heroTexte: couleurs.blanc,
  heroTexteSecondaire: couleurs.encre3,
  heroBordure: 'rgba(255, 255, 255, 0.28)',
  heroCarte: '#0D2A4E',
  succes: couleurs.vert,
  erreur: couleurs.rouge,
  barreOnglets: couleurs.fondCarte,
  barreOngletsBordure: '#E6E1DA',
  ongletActif: couleurs.orange,
  ongletInactif: couleurs.encre2,
}

export const themeSombre: Theme = {
  nom: 'sombre',
  sombre: true,
  fond: couleurs.bleuNuit,
  carte: '#0B2450',
  carteDouce: '#12305F',
  texte: couleurs.blanc,
  texteSecondaire: couleurs.encre3,
  texteTertiaire: couleurs.encre2,
  bordure: 'rgba(199, 211, 232, 0.25)',
  accent: couleurs.orange,
  accentDoux: '#3A2410',
  accentTexte: couleurs.blanc,
  voix: couleurs.or,
  voixDoux: '#3D2F14',
  lien: couleurs.or,
  hero: couleurs.bleuNuit,
  heroTexte: couleurs.blanc,
  heroTexteSecondaire: couleurs.encre3,
  heroBordure: 'rgba(255, 255, 255, 0.28)',
  heroCarte: '#0D2A4E',
  succes: '#5FB884',
  erreur: '#F0844F',
  barreOnglets: '#061C42',
  barreOngletsBordure: 'rgba(199, 211, 232, 0.15)',
  ongletActif: couleurs.or,
  ongletInactif: couleurs.encre2,
}
