// The written retour after a spoken scene of La Ville (docs/VILLE.md, « One judgement, two uses »).
//
// The verdict is computed on the phone from the same readings the audience showed; this file
// never touches it. It writes what comes after: one sentence on the scene, what worked and what
// to take again, each on the person's own words with the moment they said them, and the one
// thing to work on. The model is the face-à-face debrief's, and so are the checks: a
// quote has to be in what the person said, word for word, or the moment is dropped; every
// sentence the model writes goes through the shapes docs/STRINGS.md bans, is rewritten once, and
// what still carries one is dropped. The scene's content (the pieces, the questions, the advice
// written for it) is read from the database by the route, never taken from the phone.
import {
  REGLAGES_RANG,
  type EtapeScene,
  type Mecanique,
  type Rang,
  type RetourPartie,
  type Scenario,
  retourAffichable,
} from '@leq/domaine'

import { nettoyerCitation, normaliser } from '../debat/debrief.js'
import {
  appelerJson,
  contientFormuleInterdite,
  contientVocabulaireInterne,
  redresserApostrophes,
  REGLES_ECRITURE,
  REGLES_RETOUR,
  typographier,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from '../openai/client.js'
import { typographierReplique } from './modele.js'

const MODELE_RETOUR = process.env.VILLE_MODELE_RETOUR ?? MODELE_TEXTE

/** At most this many moments of each kind reach the screen. */
export const MOMENTS_MAX = 2

// ── What the phone sends, once validated ──────────────────────────────────────────────────

export interface PhraseDite {
  t: number
  texte: string
  /** « Répondre »: the question being answered (0-based). */
  question?: number | undefined
}

export interface EtapeDite {
  /** The step's index in the scenario. */
  index: number
  mecanique: Mecanique
  gagnee: boolean | null
  phrases: PhraseDite[]
  /** A conversation or a debate, both sides, in order. */
  tours?: { qui: 'personne' | 'personnage'; texte: string }[] | undefined
  /** The targets reached: pieces, elements (« Répondre »: `question:cle`), cards. */
  cites: string[]
  /** What was drawn on the phone: the subject (« Improviser »), the cards (« Raconter »). */
  tirage: string[]
  /** The reason the character model gave at the end of a conversation or a debate. */
  raison?: string | undefined
  parole_s: number
  mots_par_minute: number | null
  /** Silences longer than the difficulty allows. */
  silences: { t: number; duree: number }[]
  bequilles: { t: number; mot: string }[]
}

export interface EntreeRetour {
  titre: string
  scenario: Scenario
  rang: Rang
  issue: 'gagnee' | 'perdue'
  /** The result lines the person read, as the phone computed them. */
  lignes: { texte: string; ok: boolean | null; detail?: string | undefined }[]
  etapes: EtapeDite[]
  /** Characters' names by key, for the people on stage. */
  noms: ReadonlyMap<string, string>
}

// ── The transcript the model reads ────────────────────────────────────────────────────────

/** A phrase of the person, numbered across the whole scene, as the model quotes it. */
export interface PhraseNumerotee {
  numero: number
  etape: number
  t: number
  texte: string
}

export function numeroter(etapes: readonly EtapeDite[]): PhraseNumerotee[] {
  const sortie: PhraseNumerotee[] = []
  for (const e of etapes) {
    for (const p of e.phrases) {
      sortie.push({ numero: sortie.length + 1, etape: e.index, t: p.t, texte: p.texte })
    }
  }
  return sortie
}

/** « 0:42 », « 1:05 »: the moment as the screen shows it. */
export function horloge(s: number): string {
  const total = Math.max(0, Math.floor(s))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function decimal(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace('.', ',')
}

const NIVEAUX: Record<Rang, string> = { 1: 'Facile', 2: 'Moyen', 3: 'Difficile', 4: 'Expert' }

const POIDS: Record<string, string> = {
  decisive: 'décisive',
  utile: 'utile',
  faible: 'faible : elle touche sans rien prouver',
  adverse: 'pièce de la partie adverse',
}

function nom(entree: EntreeRetour, cle: string): string {
  return entree.noms.get(cle) ?? cle
}

/** What the step asked and what counted in it, read from the scenario. */
function decrireEtape(entree: EntreeRetour, etape: EtapeScene, dite: EtapeDite): string[] {
  const l: string[] = []
  const cites = new Set(dite.cites)
  switch (etape.mecanique) {
    case 'plaider': {
      l.push(`La personne plaide devant ${nom(entree, etape.juge)}. Les pièces de son dossier :`)
      for (const p of etape.pieces)
        l.push(
          `- « ${p.titre} » (${POIDS[p.poids] ?? p.poids}) : ${p.fait} ${cites.has(p.cle) ? 'Citée.' : 'Pas citée.'} Pourquoi elle compte : ${p.explication}`,
        )
      if (etape.objection) {
        const avec = etape.pieces
          .filter((p) => etape.objection!.repond_avec.includes(p.cle))
          .map((p) => `« ${p.titre} »`)
          .join(', ')
        const levee = Math.round(etape.objection.apres_s * REGLAGES_RANG[entree.rang].objection)
        l.push(
          `Objection de ${nom(entree, etape.objection.par)}, levée vers ${horloge(levee)} : « ${etape.objection.texte} » Elle se repousse avec : ${avec}.`,
        )
      }
      l.push(
        `Ce que ${nom(entree, etape.juge)} a dit à la fin : « ${dite.gagnee === true ? etape.decision.gagnee : etape.decision.perdue} »`,
      )
      break
    }
    case 'repondre': {
      l.push(`${nom(entree, etape.par)} pose les questions, une à une.`)
      etape.questions.forEach((q, i) => {
        const attendu = q.attendu
          .map((a) => `${a.description}${cites.has(`${i}:${a.cle}`) ? ' (dit)' : ''}`)
          .join(' ; ')
        l.push(`Question ${i + 1} : « ${q.texte} » Une bonne réponse porte : ${attendu}.`)
      })
      break
    }
    case 'tenir':
      l.push(`Elle tient une foule sur ce sujet : ${etape.sujet}.`)
      if (etape.mots_imposes.length > 0)
        l.push(`Mots à placer : ${etape.mots_imposes.map((m) => `« ${m} »`).join(', ')}.`)
      break
    case 'dialoguer':
      l.push(
        `Elle parle avec ${nom(entree, etape.avec)}. Son objectif : ${etape.objectif} Il est atteint quand : ${etape.reussite}`,
      )
      break
    case 'dire':
      l.push(
        `Elle lit ce texte à voix haute (une barre / marque une pause attendue) : « ${etape.texte} »`,
      )
      break
    case 'improviser': {
      const sujet = dite.tirage.find((s) => etape.sujets.includes(s))
      if (sujet) l.push(`Sujet tiré : « ${sujet} ».`)
      if (etape.structure)
        l.push("Il fallait annoncer un plan et le suivre : d'abord, ensuite, pour finir.")
      if (etape.interdits.length > 0)
        l.push(`Mots interdits : ${etape.interdits.map((m) => `« ${m} »`).join(', ')}.`)
      if (etape.attendu.length > 0)
        l.push(
          `Ce qu'il fallait faire passer : ${etape.attendu
            .map((a) => `${a.description}${cites.has(a.cle) ? ' (dit)' : ' (pas dit)'}`)
            .join(' ; ')}.`,
        )
      break
    }
    case 'raconter': {
      const cartes = etape.cartes.map((c, i) => {
        const option = dite.tirage[i]
        return option && c.options.includes(option)
          ? `${c.genre} : « ${option} »${cites.has(`carte_${i}`) ? ' (placée)' : ' (oubliée)'}`
          : null
      })
      const tirees = cartes.filter((c): c is string => c !== null)
      if (tirees.length > 0)
        l.push(`Elle raconte une histoire avec ces cartes : ${tirees.join(' ; ')}.`)
      if (etape.pause_finale) l.push("Il fallait une pause d'une seconde avant la dernière phrase.")
      break
    }
    case 'debattre':
      l.push(
        `Elle débat avec ${nom(entree, etape.adversaire)} sur la thèse « ${etape.these} ». Elle est ${etape.camp}.`,
      )
      break
    case 'echauffer':
      l.push('Elle échauffe sa voix.')
      break
    default:
      break
  }
  return l
}

function mesures(dite: EtapeDite): string[] {
  const l: string[] = []
  const debit = dite.mots_par_minute !== null ? `, ${dite.mots_par_minute} mots par minute` : ''
  l.push(`Mesures : ${decimal(dite.parole_s)} s de parole${debit}.`)
  if (dite.silences.length > 0)
    l.push(
      `Silences trop longs : ${dite.silences.map((s) => `à ${horloge(s.t)} (${decimal(s.duree)} s)`).join(', ')}.`,
    )
  if (dite.bequilles.length > 0)
    l.push(
      `Mots béquilles : ${dite.bequilles.map((b) => `« ${b.mot} » à ${horloge(b.t)}`).join(', ')}.`,
    )
  return l
}

/** Everything specific to this play: the scene, the result, then each spoken step. */
export function transcriptionRetour(entree: EntreeRetour, phrases: readonly PhraseNumerotee[]) {
  const s = entree.scenario
  const blocs: string[] = []
  blocs.push(
    [
      `Scène : « ${entree.titre} ». ${s.situation}`,
      `Difficulté : ${NIVEAUX[entree.rang]}.`,
      `Résultat affiché : ${entree.issue === 'gagnee' ? 'gagnée' : 'perdue'}.`,
      ...(entree.lignes.length > 0
        ? [
            'Lignes affichées sous le résultat :',
            ...entree.lignes.map(
              (x) =>
                `- ${x.ok === true ? '[réussi] ' : x.ok === false ? '[manqué] ' : ''}${x.texte}${x.detail ? ` (${x.detail})` : ''}`,
            ),
          ]
        : []),
    ].join('\n'),
  )
  const conseils = conseilsDe(s, entree.etapes)
  if (conseils.length > 0)
    blocs.push(`Conseil écrit pour cette scène : ${conseils.map((c) => `« ${c} »`).join(' ')}`)

  for (const dite of entree.etapes) {
    const etape = s.etapes[dite.index]
    if (!etape) continue
    const l: string[] = [`Étape ${dite.index + 1} : ${etape.consigne}`]
    l.push(...decrireEtape(entree, etape, dite))
    if (dite.tours && dite.tours.length > 0) {
      const autre =
        etape.mecanique === 'dialoguer'
          ? nom(entree, etape.avec)
          : etape.mecanique === 'debattre'
            ? nom(entree, etape.adversaire)
            : 'Le personnage'
      l.push("L'échange, dans l'ordre :")
      for (const t of dite.tours)
        l.push(`${t.qui === 'personne' ? 'La personne' : autre} : ${t.texte}`)
    }
    if (dite.raison) l.push(`Raison donnée à la fin de l'échange : ${dite.raison}`)
    l.push(...mesures(dite))
    const siennes = phrases.filter((p) => p.etape === dite.index)
    if (siennes.length > 0) {
      l.push("Phrases de la personne, numérotées, avec leur moment depuis le début de l'étape :")
      for (const p of siennes) {
        const q = dite.phrases.find((x) => x.t === p.t && x.texte === p.texte)?.question
        l.push(
          `[${p.numero}] ${horloge(p.t)}${q !== undefined && etape.mecanique === 'repondre' ? ` (question ${q + 1})` : ''} : ${p.texte}`,
        )
      }
    }
    blocs.push(l.join('\n'))
  }
  return blocs.join('\n\n')
}

/** The advice written for the scene, for the steps that were spoken. */
export function conseilsDe(scenario: Scenario, etapes: readonly EtapeDite[]): string[] {
  const sortie: string[] = []
  for (const dite of etapes) {
    const e = scenario.etapes[dite.index]
    if (!e) continue
    if (e.mecanique === 'repondre') {
      for (const q of e.questions) if (!sortie.includes(q.conseil)) sortie.push(q.conseil)
      continue
    }
    if ('conseil' in e && typeof e.conseil === 'string' && !sortie.includes(e.conseil))
      sortie.push(e.conseil)
  }
  return sortie.slice(0, 4)
}

// ── The instructions ──────────────────────────────────────────────────────────────────────

export const CONSIGNE_RETOUR = `Tu relis une scène d'entraînement à l'oral que la personne vient de jouer, et tu écris le retour qu'elle lit juste après, sous son résultat.

Le résultat est déjà rendu et affiché avec ses lignes. Tu l'expliques et tu ne le discutes jamais : rien de ce que tu écris ne le contredit. Une scène perdue ne devient pas une réussite dans ton retour, et une scène gagnée ne devient pas un échec.

Ce que la personne a dit vient d'une reconnaissance vocale : la ponctuation manque et des mots peuvent être mal reconnus. Tu ne relèves jamais une faute qui peut venir de là. Tu n'as pas entendu sa voix : pas un mot sur son timbre, son accent ou son intonation. Les mesures données (silences trop longs, mots béquilles, débit) sont exactes et tu peux t'en servir.

Tout ce que tu affirmes doit être vrai au regard de tout ce qu'elle a dit. Avant d'écrire qu'elle n'a pas dit une chose, relis toutes ses phrases. Tu parles de cette scène-ci : tu nommes ce qui compte dans la scène (une pièce du dossier, une question, une carte, l'objectif) et le personnage par son nom.

Tu écris :
1. bilan : une phrase sur toute la scène, qui dit un fait précis et vrai sur ce que la personne a fait et qui explique le résultat.
2. forces : zéro, un ou deux moments où elle a fait ce que la scène demandait. Une force se trouve dans ses phrases ; s'il n'y en a pas, la liste est vide.
3. a_reprendre : un ou deux moments qu'elle gagnerait à refaire autrement.
Pour chaque moment :
- titre : quatre à huit mots, une phrase complète avec un verbe, adressée à la personne, par exemple « Tu as cité la facture au bon moment » ou « Tu as répondu à côté de la question ».
- phrase : le numéro de la phrase d'où vient la citation, celui qui est entre crochets.
- citation : des mots de cette phrase recopiés exactement, sans rien changer, douze mots au plus, sans guillemets.
- explication : une phrase qui dit pourquoi ce moment a compté dans cette scène, ou ce qu'elle aurait pu dire à la place. Le moment est affiché à côté de la citation : ne le répète pas.
4. levier : la seule chose à travailler à la prochaine partie, tirée de cette scène.
- titre : trois à six mots, qui commencent par un verbe à l'infinitif, par exemple « Citer la preuve dès le début ».
- conseil : une ou deux phrases concrètes, que la personne peut appliquer dès la prochaine partie. Quand la scène a un conseil écrit, ton levier va dans son sens et le rend précis avec ce qu'elle a dit.

Tu ne parles jamais d'application, de jeu, d'exercice, de transcription, de reconnaissance vocale, d'analyse, de note ni de score.

${REGLES_ECRITURE}
${REGLES_RETOUR}`

export const CORRECTION_RETOUR =
  "Une ou plusieurs phrases que tu as écrites contiennent une construction interdite : une phrase qui nie le contraire de ce qu'elle affirme (« X, pas Y », « ce n'est pas X, c'est Y »), un « Voici », une entrée en conversation, un tiret, un point d'exclamation, une phrase où tu parles de toi, de la transcription ou de l'application. Réécris ces phrases-là sans cela, en phrases plates, et renvoie tout le retour. Ne touche pas aux citations ni aux numéros de phrase."

const MOMENT = {
  type: 'object',
  additionalProperties: false,
  required: ['titre', 'phrase', 'citation', 'explication'],
  properties: {
    titre: { type: 'string' },
    phrase: { type: 'integer' },
    citation: { type: 'string' },
    explication: { type: 'string' },
  },
}

export const SCHEMA_RETOUR = {
  name: 'retour',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['bilan', 'forces', 'a_reprendre', 'levier'],
    properties: {
      bilan: { type: 'string' },
      forces: { type: 'array', maxItems: MOMENTS_MAX, items: MOMENT },
      a_reprendre: { type: 'array', minItems: 1, maxItems: MOMENTS_MAX, items: MOMENT },
      levier: {
        type: 'object',
        additionalProperties: false,
        required: ['titre', 'conseil'],
        properties: { titre: { type: 'string' }, conseil: { type: 'string' } },
      },
    },
  },
}

// ── What ships ────────────────────────────────────────────────────────────────────────────

interface MomentBrut {
  titre?: unknown
  phrase?: unknown
  citation?: unknown
  explication?: unknown
}

/** What the model answers, before any check. */
export interface RetourBrut {
  bilan?: unknown
  forces?: MomentBrut[]
  a_reprendre?: MomentBrut[]
  levier?: { titre?: unknown; conseil?: unknown } | null
}

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? redresserApostrophes(valeur.trim()) : ''
}

/** Every sentence of the answer the model wrote itself, quotes left out. */
function phrasesEcrites(brut: RetourBrut): string[] {
  const phrases = [texte(brut.bilan)]
  for (const m of [...(brut.forces ?? []), ...(brut.a_reprendre ?? [])])
    phrases.push(texte(m.titre), texte(m.explication))
  phrases.push(texte(brut.levier?.titre), texte(brut.levier?.conseil))
  return phrases.filter((p) => p !== '')
}

/** True when one of the model's own sentences carries a shape or a word that must be rewritten. */
export function aReecrireRetour(brut: RetourBrut): boolean {
  return phrasesEcrites(brut).some(
    (p) => contientFormuleInterdite(p) || contientVocabulaireInterne(p),
  )
}

function contientMorceaux(texteDit: string, citation: string): boolean {
  // A cut quote (« je dis… que ») is fine as long as every piece was said.
  const morceaux = citation
    .split(/\.\.\.|…|\[\s*\.\.\.\s*\]/u)
    .map(normaliser)
    .filter((m) => m !== '')
  if (morceaux.length === 0) return false
  const dit = normaliser(texteDit)
  return morceaux.every((m) => dit.includes(m))
}

/**
 * The phrase a quote comes from: the one the model named when the words are in it, or the one
 * that really holds them, or, for words that ran over a cut between two phrases, the first of
 * the two or three that hold them together. Null when nobody said them.
 */
export function retrouverPhrase(
  citation: string,
  phrases: readonly PhraseNumerotee[],
  proposee: number | null,
): PhraseNumerotee | null {
  const nommee = phrases.find((p) => p.numero === proposee)
  if (nommee && contientMorceaux(nommee.texte, citation)) return nommee
  const seule = phrases.find((p) => contientMorceaux(p.texte, citation))
  if (seule) return seule
  for (const largeur of [2, 3]) {
    for (let i = 0; i + largeur <= phrases.length; i += 1) {
      const fenetre = phrases.slice(i, i + largeur)
      if (fenetre.some((p) => p.etape !== fenetre[0]!.etape)) continue
      if (contientMorceaux(fenetre.map((p) => p.texte).join(' '), citation)) return fenetre[0]!
    }
  }
  return null
}

/**
 * A sentence the model wrote, set in the app's typography, or '' when it carries a banned shape,
 * a word of ours or a « Je ».
 */
function propre(valeur: unknown): string {
  const t = typographier(texte(valeur))
  return t !== '' && !contientFormuleInterdite(t) && !contientVocabulaireInterne(t) ? t : ''
}

/**
 * Builds the retour that ships. A moment whose quote nobody said, or whose title or explanation
 * still carries a banned shape, is dropped; its time and step come from the phrase that holds the
 * quote, never from the model. The levier is dropped the same way: the phone then shows the
 * advice written for the scene, so an imperfect one is not worth keeping.
 */
export function assemblerRetour(
  brut: RetourBrut,
  phrases: readonly PhraseNumerotee[],
): RetourPartie {
  const vues = new Set<string>()
  const moments = (liste: MomentBrut[] | undefined) => {
    const sortie: RetourPartie['forces'] = []
    for (const m of liste ?? []) {
      if (sortie.length >= MOMENTS_MAX) break
      const titre = propre(m.titre)
      const explication = propre(m.explication)
      const citation = typographierReplique(nettoyerCitation(texte(m.citation)))
      if (titre === '' || explication === '' || citation === '') continue
      const proposee = typeof m.phrase === 'number' ? m.phrase : null
      const p = retrouverPhrase(citation, phrases, proposee)
      if (!p) continue
      const cle = `${p.numero}:${normaliser(citation)}`
      if (vues.has(cle)) continue
      vues.add(cle)
      sortie.push({ titre, citation, t: Math.round(p.t * 10) / 10, etape: p.etape, explication })
    }
    return sortie
  }
  const forces = moments(brut.forces)
  const aReprendre = moments(brut.a_reprendre)
  const titreLevier = propre(brut.levier?.titre)
  const conseil = propre(brut.levier?.conseil)
  return {
    version: 1,
    bilan: propre(brut.bilan),
    forces,
    a_reprendre: aReprendre,
    levier: titreLevier !== '' && conseil !== '' ? { titre: titreLevier, conseil } : null,
  }
}

// ── The call ──────────────────────────────────────────────────────────────────────────────

export interface MessageRetour {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/** One call to the model: the JSON it wrote, as text. */
export type RedacteurRetour = (messages: MessageRetour[], delaiMs: number) => Promise<string>

interface ReponseChat {
  choices?: { message?: { content?: string | null } }[]
}

export function redacteurOpenAI(config: ConfigOpenAI): RedacteurRetour {
  return async (messages, delaiMs) => {
    const lu = await appelerJson<ReponseChat>(
      config,
      '/v1/chat/completions',
      {
        model: MODELE_RETOUR,
        temperature: 0.3,
        max_tokens: 900,
        messages,
        response_format: { type: 'json_schema', json_schema: SCHEMA_RETOUR },
      },
      delaiMs,
    )
    return lu.choices?.[0]?.message?.content ?? '{}'
  }
}

export class RetourVide extends Error {
  override name = 'RetourVide'
}

/**
 * Writes the retour, within a bounded time: the first answer has `delaiMs`; the rewrite, when one
 * is needed, only runs if the whole stays under `budgetMs`, and a rewrite that fails leaves the
 * first answer to the checks. Throws when nothing survives them, so the phone keeps the advice
 * written for the scene.
 */
export async function ecrireRetour(
  redacteur: RedacteurRetour,
  entree: EntreeRetour,
  { delaiMs = 14_000, budgetMs = 22_000 }: { delaiMs?: number; budgetMs?: number } = {},
): Promise<RetourPartie> {
  const debut = Date.now()
  const phrases = numeroter(entree.etapes)
  if (phrases.length === 0) throw new RetourVide('aucune phrase')
  const messages: MessageRetour[] = [
    { role: 'system', content: CONSIGNE_RETOUR },
    { role: 'user', content: transcriptionRetour(entree, phrases) },
  ]
  const brutTexte = await redacteur(messages, delaiMs)
  let brut = JSON.parse(brutTexte) as RetourBrut
  const reste = budgetMs - (Date.now() - debut)
  if (aReecrireRetour(brut) && reste >= 6_000) {
    try {
      const relu = await redacteur(
        [
          ...messages,
          { role: 'assistant', content: brutTexte },
          { role: 'user', content: CORRECTION_RETOUR },
        ],
        Math.min(delaiMs, reste),
      )
      brut = JSON.parse(relu) as RetourBrut
    } catch {
      // The first answer stands; the checks below drop what still carries a banned shape.
    }
  }
  const retour = assemblerRetour(brut, phrases)
  if (!retourAffichable(retour)) throw new RetourVide('rien ne passe les vérifications')
  return retour
}
