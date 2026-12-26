// The voices LEQ speaks with since 2026-12-26 (ADR-014): ElevenLabs' Eleven v4, one French voice
// for each voice name a character carries. Like OpenAI, everything goes through `fetch`: no SDK,
// so the wire is readable in one file.
import type { ConsommationVoix } from '../debat/consommation.js'
import type { QuiParle, Voix } from '../debat/fournisseurs.js'

export interface ConfigElevenLabs {
  cle: string
  /** Defaults to api.elevenlabs.io. */
  base?: string
}

export class ErreurElevenLabs extends Error {
  override name = 'ErreurElevenLabs'
  constructor(
    message: string,
    readonly statut: number,
  ) {
    super(message)
  }
}

/** The lines made once and kept, and « Le ton juste »: the fullest delivery. */
export const MODELE_VOIX = 'eleven_v4'
/** What is said now (a reply in a conversation, Rétor, a voice heard in the admin). */
export const MODELE_VOIX_DIRECT = 'eleven_v4_turbo'

/**
 * The voice name of a character (`personnages.voix`, what Rebecca picks among in her admin) and
 * the French voice of the ElevenLabs library behind it. The names are the ones the characters
 * had with the first provider; the voices behind them were chosen on 2026-12-26 among the
 * library's French voices with a native accent and a conversational delivery, each one matching
 * the characters who carry the name (who they are is in ADR-014).
 */
export const VOIX_FRANCAISES: Readonly<Record<string, string>> = {
  // Men.
  onyx: 'b0Ev8lcOOXx2o9ZcF46H', // Martin: deep and calm, the judge, the investors, the bosses
  echo: 'kENkNtk0xyzG09WW40xE', // Marcel: warm, the neighbour, the mayor, a colleague
  verse: 'GPAQQPp9dazaB2bl4zg9', // Victor: young and casual, students, a waiter, a little brother
  ash: '1EmYoP3UnnnwhlJKovEy', // Anthony: frank and energetic, Rétor, the radio, the coaches
  fable: 'FG8zfqqRYF7D00PJlTzj', // Denis: fifty and calm, a professor, the grandfathers
  ballad: 'BVBq6HVJVdnwOMJOqvy9', // Nova: deep and unhurried, the market, the older men
  alloy: 'Xy5q4w05TJGcKXPWeWoz', // Max: thirty, relaxed, the friends and the craftsmen
  // Women.
  coral: 'd3AXX0BlgJHYFCuH9X88', // Émilie: warm and natural, the many women of the city
  shimmer: 'F1toM6PcP54s45kOOAyV', // Koraly: expressive, the recruiter, directors, teachers
  sage: 'FFXYdAYPzn8Tw8KiHZqg', // Ingrid: calm and grounded, the clerk, nurses, the grandmothers
  nova: 'Ka6yOFdNGhzFuCVW6VyO', // Emma: twenty-seven and lively, the best friend, a lawyer
}

const VOIX_PAR_DEFAUT = VOIX_FRANCAISES.coral!

/** The French voice behind a character's voice name; an unknown name is not a silent line. */
export function voixFrancaise(nom: string): string {
  return VOIX_FRANCAISES[nom] ?? VOIX_PAR_DEFAUT
}

export type FormatVoix = 'mp3_44100_128' | 'mp3_44100_64' | 'pcm_24000'

export interface DemandeVoix {
  /** An ElevenLabs voice id. */
  voix: string
  texte: string
  modele: string
  format: FormatVoix
  /** 0 to 1: lower lets the delivery move more, higher keeps it to the voice's baseline. */
  stabilite?: number
  /** Eleven v2 models only (v4 has neither): 0.7 to 1.2, and how much style the voice adds. */
  vitesse?: number
  style?: number
  delaiMs?: number
}

const DELAI_MS = 30_000

/** One spoken line, streamed: the caller reads the body as it comes. */
export async function parler(config: ConfigElevenLabs, d: DemandeVoix): Promise<Response> {
  const base = (config.base ?? 'https://api.elevenlabs.io').replace(/\/$/, '')
  const controleur = new AbortController()
  const minuteur = setTimeout(() => controleur.abort(), d.delaiMs ?? DELAI_MS)
  try {
    const reponse = await fetch(
      `${base}/v1/text-to-speech/${encodeURIComponent(d.voix)}/stream?output_format=${d.format}`,
      {
        method: 'POST',
        headers: { 'xi-api-key': config.cle, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: d.texte,
          model_id: d.modele,
          language_code: 'fr',
          voice_settings: {
            stability: d.stabilite ?? 0.5,
            similarity_boost: 0.75,
            ...(d.vitesse !== undefined ? { speed: d.vitesse } : {}),
            ...(d.style !== undefined ? { style: d.style } : {}),
          },
        }),
        signal: controleur.signal,
      },
    )
    if (!reponse.ok) {
      const corps = await reponse.text().catch(() => '')
      throw new ErreurElevenLabs(
        `ElevenLabs : HTTP ${reponse.status} ${corps.slice(0, 300)}`,
        reponse.status,
      )
    }
    return reponse
  } finally {
    clearTimeout(minuteur)
  }
}

/** A whole line as one file. */
export async function parlerEnEntier(
  config: ConfigElevenLabs,
  d: DemandeVoix,
): Promise<Uint8Array> {
  const reponse = await parler(config, d)
  return new Uint8Array(await reponse.arrayBuffer())
}

/**
 * Rétor's voice when the debate runs on the written path (protocol 2: the builds before the live
 * Rétor of ADR-015). The phone plays 24 kHz, 16-bit, mono PCM, which is what `pcm_24000` gives,
 * streamed so it starts playing on the first words. The man is the voice he has in La Ville.
 */
export class VoixElevenLabs implements Voix {
  readonly nom = 'elevenlabs:tts'

  constructor(private readonly config: ConfigElevenLabs) {}

  async *dire(
    texte: string,
    surConsommation?: (partie: ConsommationVoix) => void,
    qui: QuiParle = 'homme',
  ): AsyncIterable<Uint8Array> {
    const reponse = await parler(this.config, {
      voix: voixFrancaise(qui === 'femme' ? 'sage' : 'ash'),
      texte,
      modele: MODELE_VOIX_DIRECT,
      format: 'pcm_24000',
    })
    if (!reponse.body) return
    let octets = 0
    const lecteur = reponse.body.getReader()
    // PCM16: a chunk boundary in the middle of a sample would shift every sample after it. The
    // odd byte, if any, waits for the next chunk.
    let reste: Uint8Array | null = null
    for (;;) {
      const { done, value } = await lecteur.read()
      if (done) {
        surConsommation?.({
          caracteres: texte.length,
          audio_s: Math.round((octets / 48_000) * 100) / 100,
          appels: 1,
        })
        break
      }
      if (!value || value.length === 0) continue
      octets += value.length
      let morceau = value
      if (reste) {
        const joint = new Uint8Array(reste.length + value.length)
        joint.set(reste, 0)
        joint.set(value, reste.length)
        morceau = joint
        reste = null
      }
      if (morceau.length % 2 === 1) {
        reste = morceau.slice(morceau.length - 1)
        morceau = morceau.slice(0, morceau.length - 1)
      }
      if (morceau.length > 0) yield morceau
    }
  }
}
