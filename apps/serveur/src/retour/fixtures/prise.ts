// A take as Whisper and the engine give it, for the tests of the written feedback: a person
// introducing themselves for « Se présenter sans se presser », with three fillers, a held pause
// between two sentences and two in the middle of one. The word times are built here, and the
// measures are the real engine's, so every time the model is shown is one it could really read.
import { mesurer, type Mesures, type Transcription } from '../../contrat.js'

export const TEXTE_PRISE =
  "Bonjour, je m'appelle Camille, j'ai trente-deux ans et je travaille dans une agence de voyages à Lyon. Euh, du coup, ce que j'aime dans mon métier, c'est, euh, c'est le moment où quelqu'un revient et me raconte son voyage. Ce qui m'amène ici, c'est que je dois présenter un projet à toute l'équipe en mars, et j'ai peur de, de parler trop vite."

/** Seconds of silence before the word at this index (the first one: before the first word). */
const SILENCES_AVANT: Record<number, number> = { 0: 1.8, 17: 1.3, 27: 1.6, 39: 0.6, 59: 1.1 }
const DUREE_MOT_S = 0.32
const ENTRE_MOTS_S = 0.05

function chronometrer(texte: string): Transcription['mots'] {
  const mots = texte
    .split(/\s+/u)
    .map((ecrit) => ecrit.replace(/[.,;:!?]+$/u, ''))
    .filter((mot) => mot !== '')
  let instant = 0
  return mots.map((mot, i) => {
    instant += SILENCES_AVANT[i] ?? (i === 0 ? 0 : ENTRE_MOTS_S)
    const debut_s = Math.round(instant * 100) / 100
    instant += DUREE_MOT_S
    return { mot, debut_s, fin_s: Math.round(instant * 100) / 100, confiance: 0.9 }
  })
}

export const TRANSCRIPTION_PRISE: Transcription = {
  texte: TEXTE_PRISE,
  mots: chronometrer(TEXTE_PRISE),
}

function mesurerPrise(): Mesures {
  const frequence_hz = 16_000
  const derniere = TRANSCRIPTION_PRISE.mots.at(-1)?.fin_s ?? 0
  const pcm = new Float32Array(Math.ceil((derniere + 0.5) * frequence_hz))
  for (let i = 0; i < pcm.length; i += 1) pcm[i] = 0.1 * Math.sin((2 * Math.PI * 180 * i) / 16_000)
  return mesurer(
    {
      pcm,
      frequence_hz,
      transcription: TRANSCRIPTION_PRISE,
      prosodie: { pas_s: 0.01, f0_hz: [], intensite_db: [] },
    },
    ['euh', 'du coup', 'en fait', 'voilà', 'donc'],
  )
}

export const MESURES_PRISE: Mesures = mesurerPrise()

/**
 * What gpt-4.1 answers on this take, as it would: two good moments, one invented quote, one
 * explanation in a banned shape, a dash and an exclamation mark the typography takes out.
 */
export const REPONSE_MODELE = {
  bilan:
    "Tu t'es présentée en trois phrases claires, du prénom jusqu'à la raison de ta venue \u2014 sans te perdre en route !",
  forces: [
    {
      titre: 'Tu as tout posé dès la première phrase',
      citation: "Bonjour, je m'appelle Camille, j'ai trente-deux ans",
      t: 1.8,
      explication:
        "En une phrase, on sait qui tu es et d'où tu parles : la personne qui écoute peut se concentrer sur la suite.",
    },
    {
      titre: 'Tu as donné un exemple concret',
      citation: 'quelqu\u2019un revient et me raconte son voyage',
      t: 12.6,
      explication: 'Une image précise rend ton métier vivant, et on retient mieux une scène.',
    },
  ],
  a_reprendre: [
    {
      titre: "Tu t'es arrêtée au milieu de ton idée",
      citation: "c'est, euh, c'est le moment où",
      t: 10.5,
      explication:
        "Ce n'est pas le silence qui gêne, c'est le « euh » qui le remplit et le « c'est » répété.",
    },
    {
      titre: 'Tu as hésité sur ta conclusion',
      citation: 'je voudrais apprendre à respirer',
      t: 22,
      explication: 'Ta dernière phrase porte ce que tu viens chercher, elle mérite un départ net.',
    },
  ],
  levier: {
    titre: 'Finir ta phrase avant de reprendre',
    conseil:
      "Quand tu sens venir un « euh », tais-toi une seconde à la place. Puis reprends au début de l'idée, sans répéter le mot d'avant.",
  },
  focus:
    'Tu as commencé posément, autour de 114 mots par minute, puis tu as accéléré vers 133 dès que tu as parlé de ton métier.',
}
