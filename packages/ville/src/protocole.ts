// The messages between the 3D page and whoever hosts it: the phone (a web view) or Rebecca's
// admin (an iframe). The page draws and animates; the host decides everything else, and every
// word a person reads on the page arrives in a command, never written in the page itself
// (docs/STRINGS.md: strings live in fr.ts or in the database).

export const VERSION_PROTOCOLE = 1

export type StyleCheveux =
  'court' | 'plaque' | 'afro' | 'chignon' | 'long' | 'tresses' | 'queue' | 'couronne' | 'chauve'

export type Tenue = 'pull' | 'chemise' | 'robe' | 'tablier' | 'tailleur'

/** How a character looks: what `personnage()` builds. Colours are hex strings. */
export interface Apparence {
  peau: string
  cheveux: { style: StyleCheveux; couleur: string }
  tenue: Tenue
  haut?: string
  bas?: string
  chaussures?: string
  tablier?: string
  cravate?: string
  /** The lapels of a jacket, over the shirt. */
  revers?: string
  lunettes?: string
  barbe?: boolean
  sourcils?: 'doux' | 'malin' | 'severe'
  levres?: string
}

/** The light of the moment, from the person's local hour: nothing ever closes at night. */
export type Moment = 'matin' | 'jour' | 'soir' | 'nuit'

/** The sky behind the city at each moment: the host shows the same ground while the city builds. */
export const CIEL: Record<Moment, string> = {
  matin: '#dfe9f6',
  jour: '#cfe0f5',
  soir: '#f2d2b8',
  nuit: '#1b2747',
}

/** A place's marker on the map. `libelle` is the place's name as the database writes it. */
export interface Repere {
  cle: string
  libelle: string
  ouvert: boolean
  /** A dot on the marker: a case waiting, something new. */
  signal: boolean
}

/** A shop or office built from settings, for a place Rebecca creates (`lieuKit` in the world). */
export interface ReglagesLieu {
  L: number
  P: number
  etages: number
  couleur: string
  toit: string
  rezDeChaussee: string
  enseigne: string
  fondEnseigne: string
  encre: string
  auvent: [string, string] | null
  croix: string | null
}

/** A place added to the city from the database: where it stands and how it is built. */
export interface LieuAjoute {
  cle: string
  /** Block coordinates on the city grid, a free lot. */
  bloc: [number, number]
  reglages: ReglagesLieu
}

/**
 * A real player's house in the neighbourhood (docs/VILLE.md, « Le quartier », 2026-11-27). The
 * page builds it on a lot of the outer ring and stands the player's character at its door. A tap
 * on it, a walk to it and the arrival travel like a place's, under `cle`.
 */
export interface Voisin {
  /** `voisin:` followed by the player's id. */
  cle: string
  /** The sign on the house: the first name, or the address. Written by the host. */
  libelle: string
  apparence: Apparence
  /**
   * Its rank in the neighbourhood, 0 first: the page gives the lots nearest home first, and draws
   * the first 24 (two houses per free block of the outer ring). A house keeps its lot only while
   * its rank stays the same.
   */
  rang: number
}

/** Someone in a decor: which character, standing in which of the decor's places. */
export interface Acteur {
  /** The name the host uses to move them (`retor`, `toi`, `pharmacienne`). */
  cle: string
  /** The decor's slot (`president`, `adverse`, `barre`, `public`). Unknown slots are ignored. */
  place: string
  apparence: Apparence
  /** The face they start with, and their posture. */
  expression?: Expression
  geste?: GestePublic
  /**
   * Someone in the room to read (« Lis la salle »): a face drawn to be read from afar, and turned
   * to the person when the camera frames the room.
   */
  auditeur?: boolean
}

export type Expression = 'neutre' | 'joie' | 'doute' | 'ennui' | 'colere'

/** The sign above a listener on the easier difficulties of « Lis la salle »: an icon, no words. */
export type Signe = 'ennui' | 'doute' | 'colere' | 'joie'

/** What a listener's body says, held until told otherwise (« Lis la salle »). */
export type GestePublic = 'aucun' | 'main_levee' | 'detourne' | 'tete_baissee' | 'bras_croises'

export type Action =
  | { nom: 'parler'; actif: boolean }
  | { nom: 'expression'; valeur: Expression }
  | { nom: 'hocher' }
  | { nom: 'noter' }
  | { nom: 'repos' }
  | { nom: 'geste'; cote: 'gauche' | 'droit' }
  | { nom: 'lever'; cote: 'gauche' | 'droit' | 'deux' }
  | { nom: 'regarder'; cible: string }
  | { nom: 'posture'; geste: GestePublic }

/** From the host to the page. */
export type Commande =
  | {
      type: 'carte'
      reperes: Repere[]
      joueur: Apparence
      /** The place the player stands at; null on the square. */
      position: string | null
      moment: Moment
      ajoutes: LieuAjoute[]
      /**
       * The other players' houses; absent or empty, the outer ring keeps its calm houses. Sent
       * again to a city already built, an absent list keeps the houses it shows.
       */
      voisins?: Voisin[]
    }
  | { type: 'reperes'; reperes: Repere[] }
  /**
   * The neighbourhood again, in place of the one shown (a house hidden, a block, a refresh). The
   * same list again changes nothing; only the blocks whose people changed are built again.
   */
  | { type: 'voisins'; voisins: Voisin[] }
  | { type: 'aller'; lieu: string }
  /**
   * `largeur`, in world units across the screen, frames closer than the map's own zoom, at once:
   * the pictures of the places on the phone's home are drawn with it (outils/vignettes.mjs).
   */
  | { type: 'vue'; vue: 'quartier' | 'ville'; lieu?: string; largeur?: number }
  /**
   * How much of the screen the host covers, top and bottom, as fractions of its height (a header,
   * a sheet): the map keeps the walking character in the band left free.
   */
  | { type: 'marges'; haut: number; bas: number }
  | {
      type: 'decor'
      decor: string
      acteurs: Acteur[]
      moment: Moment
      /** The decor's named viewpoint to start on. */
      vue?: string
      /** What the decor may vary: the jury at the assises, the rooster's cage. */
      options?: Record<string, string | number | boolean>
    }
  | { type: 'acteur'; cle: string; action: Action }
  /** A character redressed where it stands: the character editor, one choice at a time. */
  | { type: 'apparence'; cle: string; apparence: Apparence }
  | { type: 'camera'; vue: string }
  /** For a crowd: how many of the decor's passers-by stand listening (0 to its maximum). */
  | { type: 'foule'; presents: number }
  | { type: 'apercu'; reglages: ReglagesLieu; acteur: Apparence | null }
  /**
   * The camera frames these places together, keeping the direction it looks from. `yeux`: seen
   * through the person's eyes, as a room to read is (« Le ton juste »: the one who speaks).
   */
  | { type: 'cadrerSur'; places: string[]; yeux?: boolean }
  /** Taps on the people of a decor are told to the host (`acteurTouche`). */
  | { type: 'touchable'; actif: boolean }
  /** A ring on the floor under someone: picked, right, wrong, or none. */
  | { type: 'marquer'; place: string; etat: 'choisi' | 'juste' | 'faux' | null }
  /** The signs above these listeners, in place of any shown before; an empty list clears them. */
  | { type: 'signes'; signes: { place: string; signe: Signe }[] }
  | { type: 'pause' }
  | { type: 'reprise' }

/** From the page to the host. */
export type Evenement =
  | { type: 'pret'; version: number }
  | { type: 'lieu'; cle: string }
  | { type: 'arrive'; cle: string }
  | { type: 'decorPret'; decor: string; places: string[]; foule: number; vues: string[] }
  | { type: 'acteurTouche'; cle: string; place: string }
  /** The scene just asked for is on screen (its first images drawn): a host's veil can lift. */
  | { type: 'visible' }
  | { type: 'erreur'; message: string }

/** The script a web view runs to deliver a command (react-native-webview `injectJavaScript`). */
export function scriptCommande(commande: Commande): string {
  return `window.__ville && window.__ville(${JSON.stringify(commande)}); true;`
}

const TYPES_EVENEMENT = new Set([
  'pret',
  'lieu',
  'arrive',
  'decorPret',
  'acteurTouche',
  'visible',
  'erreur',
])

/** Reads an event sent by the page; anything else (another page's message) is null. */
export function lireEvenement(donnees: unknown): Evenement | null {
  let brut: unknown = donnees
  if (typeof donnees === 'string') {
    try {
      brut = JSON.parse(donnees)
    } catch {
      return null
    }
  }
  if (typeof brut !== 'object' || brut === null) return null
  const type = (brut as { type?: unknown }).type
  if (typeof type !== 'string' || !TYPES_EVENEMENT.has(type)) return null
  return brut as Evenement
}
