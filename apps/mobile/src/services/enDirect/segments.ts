/**
 * Chapter 1 of « En direct », « Nuit blanche » (docs/JEUX.md): six segments, each teaching one
 * thing about holding the air, the last one combining them. The words of each segment (title,
 * instruction, subject, text, advice) are in fr.ts under `jeux.enDirect.segments`; they are
 * provisional until Rebecca authors the game in the admin.
 */
import type { Regle } from './public'

export type Objectif =
  | { type: 'aucunBlanc' }
  | { type: 'aucuneBequille' }
  | { type: 'spectateurs'; min: number }
  | { type: 'texteLu' }
  | { type: 'pauses'; min: number }
  | { type: 'volumeVert'; part: number }

export type IdSegment =
  'pasDeBlanc' | 'vumetre' | 'prompteur' | 'respire' | 'sansBequille' | 'premierLive'

export interface Segment {
  id: IdSegment
  dureeS: number
  regles: readonly Regle[]
  blancMaxS: number
  /** The audience when the light goes red. */
  depart: number
  /** Two goals: each one met is a star, on top of the one for winning. */
  objectifs: readonly [Objectif, Objectif]
  /** The words that cost viewers, when the segment counts them. */
  bequilles?: readonly string[]
  /** The prompter: the text is fr.ts `jeux.enDirect.segments.<id>.texte`. */
  prompteur?: boolean
  /** Subjects drawn at random: fr.ts `jeux.enDirect.segments.<id>.sujets`, by number. */
  sujetsTires?: number
}

export const BEQUILLES_EN_DIRECT = [
  'du coup',
  'en fait',
  'voilà',
  'genre',
  'ben',
  'bah',
  'tu vois',
  'en gros',
] as const

export const CHAPITRE_1: readonly Segment[] = [
  {
    id: 'pasDeBlanc',
    dureeS: 20,
    regles: ['blanc'],
    blancMaxS: 2,
    depart: 1000,
    objectifs: [{ type: 'aucunBlanc' }, { type: 'spectateurs', min: 1150 }],
  },
  {
    id: 'vumetre',
    dureeS: 25,
    regles: ['blanc', 'volume'],
    blancMaxS: 2,
    depart: 1000,
    objectifs: [{ type: 'volumeVert', part: 0.8 }, { type: 'aucunBlanc' }],
  },
  {
    id: 'prompteur',
    dureeS: 30,
    regles: ['blanc', 'prompteur'],
    blancMaxS: 3,
    depart: 1000,
    prompteur: true,
    objectifs: [{ type: 'texteLu' }, { type: 'spectateurs', min: 1200 }],
  },
  {
    id: 'respire',
    dureeS: 30,
    regles: ['blanc', 'pauses'],
    blancMaxS: 2,
    depart: 1000,
    objectifs: [{ type: 'pauses', min: 3 }, { type: 'aucunBlanc' }],
  },
  {
    id: 'sansBequille',
    dureeS: 30,
    regles: ['blanc', 'bequilles'],
    blancMaxS: 2,
    depart: 1000,
    bequilles: BEQUILLES_EN_DIRECT,
    objectifs: [{ type: 'aucuneBequille' }, { type: 'spectateurs', min: 1250 }],
  },
  {
    id: 'premierLive',
    dureeS: 60,
    regles: ['blanc', 'volume', 'pauses', 'bequilles'],
    blancMaxS: 2,
    depart: 1000,
    bequilles: BEQUILLES_EN_DIRECT,
    sujetsTires: 5,
    objectifs: [{ type: 'aucunBlanc' }, { type: 'aucuneBequille' }],
  },
]

export function segment(id: string): Segment | undefined {
  return CHAPITRE_1.find((s) => s.id === id)
}
