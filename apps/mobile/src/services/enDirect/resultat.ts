/**
 * The end of a segment: won or lost, the stars, and the moment that cost the most, which is what
 * the result screen names first. A star counts a goal; nothing here is a mark on the voice
 * (STRINGS.md rule 8).
 */
import type { Moment } from './public'
import type { Objectif, Segment } from './segments'

/** What the segment measured besides the audience. */
export interface Bilan {
  spectateurs: number
  pertes: readonly Moment[]
  bequilles: number
  pausesReussies: number
  /** Share of the speaking time spent in the green of the meter, 0 to 1. */
  partVolumeVert: number
  /** The whole prompter text read before the jingle. */
  texteLu: boolean
  /**
   * False when the segment counts words and none came back while the person spoke: the phone
   * could not recognise them, and a goal about words is then not given for nothing.
   */
  motsEntendus: boolean
}

export interface Resultat {
  gagne: boolean
  etoiles: 0 | 1 | 2 | 3
  spectateurs: number
  depart: number
  objectifs: { objectif: Objectif; atteint: boolean }[]
  /** The loss that cost the most viewers, if one cost at least 20. */
  pire: Moment | null
  /** The segment needed words and the phone heard none. */
  motsManquants: boolean
}

export function objectifAtteint(objectif: Objectif, bilan: Bilan): boolean {
  switch (objectif.type) {
    case 'aucunBlanc':
      return !bilan.pertes.some((m) => m.cause === 'blanc')
    case 'aucuneBequille':
      return bilan.motsEntendus && bilan.bequilles === 0
    case 'spectateurs':
      return bilan.spectateurs >= objectif.min
    case 'texteLu':
      return bilan.motsEntendus && bilan.texteLu
    case 'pauses':
      return bilan.pausesReussies >= objectif.min
    case 'volumeVert':
      return bilan.partVolumeVert >= objectif.part
  }
}

export function resultat(segment: Segment, bilan: Bilan): Resultat {
  // Won when the audience at the jingle is at least the audience at the red light.
  const gagne = bilan.spectateurs >= segment.depart
  const objectifs = segment.objectifs.map((objectif) => ({
    objectif,
    atteint: objectifAtteint(objectif, bilan),
  }))
  const etoiles = gagne ? ((1 + objectifs.filter((o) => o.atteint).length) as 1 | 2 | 3) : 0
  const pire = [...bilan.pertes].sort((a, b) => b.perte - a.perte)[0] ?? null
  return {
    gagne,
    etoiles,
    spectateurs: bilan.spectateurs,
    depart: segment.depart,
    objectifs,
    pire: pire && pire.perte >= 20 ? pire : null,
    motsManquants: !bilan.motsEntendus,
  }
}
