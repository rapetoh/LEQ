/**
 * What a play of La Ville keeps, read back (docs/DATA-MODEL.md, `parties.resultat`), and the
 * written retour the server returns after a spoken scene (`/ville/retour`). The phone writes the
 * first at the end of the scene; the retour is added once, later, by `completer_partie`.
 *
 * Reading is lenient on purpose: a row written before 2026-11-12 carries only `etapes` with the
 * mechanic's own figures, and it must still open.
 */
import { z } from 'zod'

/** A quoted moment of the retour: the person's own words, checked, and when they were said. */
export const ElementRetourSchema = z.object({
  /** Four to eight words, a sentence with a verb, addressed to the person. */
  titre: z.string().min(1),
  /** Words of one of the person's phrases, as said (checked word for word on the server). */
  citation: z.string().min(1),
  /** Seconds from the start of the step, read from the phrase that holds the quote. */
  t: z.number().min(0),
  /** The step of the scene the phrase belongs to. */
  etape: z.int().min(0).max(5),
  explication: z.string().min(1),
})
export type ElementRetour = z.infer<typeof ElementRetourSchema>

export const RetourPartieSchema = z.object({
  version: z.literal(1),
  /** One sentence on the whole scene; may be empty when it did not survive the checks. */
  bilan: z.string(),
  forces: z.array(ElementRetourSchema).max(2),
  a_reprendre: z.array(ElementRetourSchema).max(2),
  levier: z.object({ titre: z.string().min(1), conseil: z.string().min(1) }).nullable(),
})
export type RetourPartie = z.infer<typeof RetourPartieSchema>

/** True when a retour has something to show: a section is never drawn empty. */
export function retourAffichable(r: RetourPartie): boolean {
  return r.bilan !== '' || r.forces.length > 0 || r.a_reprendre.length > 0 || r.levier !== null
}

/** A line of the result as the person read it: done, missed, or a plain fact. */
export const LigneResultatPartieSchema = z.object({
  texte: z.string(),
  ok: z.boolean().nullable(),
  detail: z.string().optional(),
})
export type LigneResultatPartie = z.infer<typeof LigneResultatPartieSchema>

/** A phrase the person said, as the phone recognised it: text and time, never audio. */
export const PhraseDitePartieSchema = z.object({
  t: z.number().min(0),
  texte: z.string(),
  /** In « Répondre », the question it answered (0-based). */
  question: z.int().min(0).optional(),
})
export type PhraseDitePartie = z.infer<typeof PhraseDitePartieSchema>

/** One step of a play as stored; the mechanic's own figures ride along (loose). */
export const EtapePartieLueSchema = z.looseObject({
  mecanique: z.string(),
  gagnee: z.boolean().nullable().optional(),
  lignes: z.array(LigneResultatPartieSchema).optional(),
  phrases: z.array(PhraseDitePartieSchema).optional(),
  /** The model's reason in a conversation or a debate, as the result showed it. */
  raison: z.string().optional(),
})

/** `parties.resultat` read back; every field past `etapes` dates from 2026-11-12. */
export const ResultatPartieLuSchema = z.looseObject({
  etapes: z.array(EtapePartieLueSchema).default([]),
  /** The written advice the result showed, when it showed one. */
  conseil: z.string().nullable().optional(),
  /** What a character decided, in their own words (the judge's sentence). */
  decision: z.object({ par: z.string(), nom: z.string(), texte: z.string() }).nullable().optional(),
  /** Added once by `completer_partie`; read with `RetourPartieSchema` on its own. */
  retour: z.unknown().optional(),
})
export type ResultatPartieLu = z.infer<typeof ResultatPartieLuSchema>
