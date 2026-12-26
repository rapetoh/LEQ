// « Le ton juste » on Eleven v4. The voice is directed by audio tags in English between square
// brackets, never by a sentence of instructions, so the actor's direction a scene carries in
// French (« Voix lasse, débit traînant, ton de quelqu'un qui répète la même chose ») becomes a
// few tags, once per direction, and the register the take is measured against (registres.ts)
// adds its own tag and its stability.
import type { RegistreTon } from '@leq/domaine'

import { appelerJson, MODELE_TEXTE, type ConfigOpenAI } from '../openai/client.js'
import type { Relance } from '../ville/registres.js'

export interface Balises {
  /** Said before the line: the voice, the pace, a sigh. */
  avant: string
  /** After it: a laugh at the end, when the direction asks for one. */
  apres: string
}

/** A register is a shape of the voice: its tag, and how far the delivery may move. */
export const REGISTRES_V4: Record<RegistreTon, { balise: string; stabilite: number }> = {
  plat: { balise: '[completely flat, monotone, robotic voice, no intonation]', stabilite: 1 },
  pose: { balise: '[slow, calm, deliberate, long pauses]', stabilite: 0.7 },
  vif: { balise: '[very animated, big rises and falls in pitch]', stabilite: 0.2 },
}

/** Added to a new take when the last one missed its register, in the direction it missed. */
export const RELANCES_V4: Record<Relance, { balise: string; stabilite?: number }> = {
  plus_plat: { balise: '[even flatter, robotic, no stress at all]', stabilite: 1 },
  plus_vif: { balise: '[much more melodic, very high peaks and low drops]', stabilite: 0 },
  plus_lent: { balise: '[slower still, long pauses]' },
  plus_calme: { balise: '[calmer, gentle, no peaks]' },
  plus_chaud: { balise: '[a little warmer and more melodic]' },
}

const UNE_BALISE = /\[[^[\]\n]{1,60}\]/g
const QUE_DES_BALISES = /^\s*(?:\[[^[\]\n]{1,60}\]\s*){0,3}$/

/** Keeps what is made only of tags, three at most; anything else would be read aloud. */
export function nettoyerBalises(texte: unknown): string {
  if (typeof texte !== 'string' || !QUE_DES_BALISES.test(texte)) return ''
  return (texte.match(UNE_BALISE) ?? []).join(' ')
}

const CONSIGNE_BALISES = `Tu prépares une réplique française pour une voix de synthèse qui se dirige par des balises audio en anglais, entre crochets. On te donne l'indication de jeu, en français.
Réponds en JSON :
- "avant" : une à trois balises courtes en anglais qui décrivent la voix, le volume et le débit demandés, et un bruit de voix qui vient avant la phrase s'il y en a un. Exemples : "[low, monotone voice] [slow, even pace]", "[sighs] [dry, fed up]", "[loud, cheerful, a smile in the voice]", "[whispering, shy]".
- "apres" : une balise pour un bruit de voix demandé à la fin de la phrase (exemple : "[laughs]"), sinon "".
Chaque balise décrit la voix d'une personne : jamais un bruit d'ambiance, un geste ni une musique. Six mots au plus par balise. Ne recopie pas la réplique.`

/** One direction, turned into tags once: the next round with the same direction reuses them. */
const deja = new Map<string, Promise<Balises>>()

export function balisesDuTon(config: ConfigOpenAI, ton: string): Promise<Balises> {
  const connu = deja.get(ton)
  if (connu) return connu
  const promesse = (async (): Promise<Balises> => {
    try {
      const r = await appelerJson<{ choices?: { message?: { content?: string } }[] }>(
        config,
        '/v1/chat/completions',
        {
          model: MODELE_TEXTE,
          temperature: 0,
          messages: [
            { role: 'system', content: CONSIGNE_BALISES },
            { role: 'user', content: `Indication de jeu : ${ton}` },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'balises',
              strict: true,
              schema: {
                type: 'object',
                additionalProperties: false,
                required: ['avant', 'apres'],
                properties: { avant: { type: 'string' }, apres: { type: 'string' } },
              },
            },
          },
        },
        15_000,
      )
      const lu = JSON.parse(r.choices?.[0]?.message?.content ?? '{}') as Record<string, unknown>
      return { avant: nettoyerBalises(lu.avant), apres: nettoyerBalises(lu.apres) }
    } catch {
      // Without its tags the line is still said, in its register.
      deja.delete(ton)
      return { avant: '', apres: '' }
    }
  })()
  deja.set(ton, promesse)
  return promesse
}

/**
 * A calm take must come slower than a conversation, pauses included, and Eleven v4 has no speed
 * setting: its pace follows the punctuation, so each comma and each full stop becomes a held
 * pause.
 */
export function ralentir(texte: string): string {
  return texte.replace(/(?<!\.)[,.;:](?=\s)/g, '...').replace(/(?<!\.)\.$/, '...')
}

/** The text sent to the voice and its stability, for one take of a line in a register. */
export function prise(
  texte: string,
  balises: Balises,
  registre: RegistreTon | undefined,
  relance: Relance | null | undefined,
): { texte: string; stabilite: number } {
  const r = registre ? REGISTRES_V4[registre] : null
  const rl = relance ? RELANCES_V4[relance] : null
  // The register first: it is what the take is measured against; the direction colours it.
  const avant = [r?.balise, rl?.balise, balises.avant].filter(Boolean).join(' ')
  const dit = registre === 'pose' || relance === 'plus_lent' ? ralentir(texte) : texte
  return {
    texte: [avant, dit, balises.apres].filter(Boolean).join(' '),
    stabilite: rl?.stabilite ?? r?.stabilite ?? 0.5,
  }
}
