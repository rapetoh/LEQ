// Rebecca's creator (admin, La Ville, « Créer »; docs/VILLE.md « Rebecca's creator »).
//
// She describes a scene the way she would to a colleague: « au marché, un client qui veut faire
// baisser le prix d'un vélo, il cède si on lui parle de l'entretien ». The model drafts one
// scenario in the shape its mechanics read (`ScenarioSchema`), with the city's own places,
// characters and decors; the draft is checked against the contract and sent back once with what
// is wrong; a second model rereads it against the writing rules (docs/VILLE-CONTENU.md,
// docs/STRINGS.md) and the place's facts. What only she can decide comes back as short questions;
// she answers or asks for a change, by voice or in writing, and the draft comes back whole.
// Nothing is written here: the admin inserts what she publishes, under its own row-level security.
import {
  BrouillonSceneSchema,
  CLE_TOI,
  estCleDecor,
  LONGUEURS_SCENARIO,
  longueursDepassees,
  MECANIQUES,
  PLACES_DECORS,
  pourquoiCouperAReprendre,
  ScenarioSchema,
  TIRETS,
  typographierVille,
  typographieVille,
  type BrouillonScene,
  type Mecanique,
  type Scenario,
} from '@leq/domaine'
import { z } from 'zod'

import type { Executeur } from '../db.js'
import { MODELE_RELECTURE } from '../defis/dicter.js'
import type { OperationAssistant } from '../http.js'
import {
  appelerJson,
  CONTRASTE,
  redresserApostrophes,
  REGLES_ECRITURE,
  typographier,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from '../openai/client.js'

/** The drafting model: the one every dictation of the admin uses. */
export const MODELE_SCENE = MODELE_TEXTE

// ── What the model is told ────────────────────────────────────────────────────────────────

/** The city as it stands: what a scene may use. Read from the database at each draft. */
export interface ContexteScene {
  lieux: Array<{ cle: string; nom: string; description: string; hote: string | null }>
  activites: Array<{
    cle: string
    lieu: string
    titre: string
    description: string
    mecanique: Mecanique
  }>
  personnages: Array<{ cle: string; nom: string; role: string }>
  /** One published scene of the activity, for the shape and the tone: Rebecca's own first. */
  exemple: { titre: string; contenu: unknown } | null
  /** The titles the activity already has, so a new scene is a new situation. */
  titres: string[]
}

export interface EntreeScene {
  texte: string
  /** The draft she is correcting, whole. */
  brouillon: BrouillonScene | null
  /** The activity she chose; null lets the model choose from what she said. */
  activite: string | null
}

export async function lireContexteScene(
  db: Executeur,
  activite: string | null,
): Promise<ContexteScene> {
  const [lieux, activites, personnages, scenes] = await Promise.all([
    db.query<{ cle: string; nom: string; description: string; hote: string | null }>(
      `select cle, nom, description, hote from public.lieux where actif order by ordre, cle`,
    ),
    // The game she chose is offered even while it is offline, so a game she prepares offline
    // can get its first scene before it goes live.
    db.query<{ cle: string; lieu: string; titre: string; description: string; mecanique: string }>(
      `select cle, lieu, titre, description, mecanique from public.activites
        where actif or cle = $1 order by lieu, ordre`,
      [activite],
    ),
    db.query<{ cle: string; nom: string; role: string }>(
      `select cle, nom, role from public.personnages where actif order by cle`,
    ),
    activite
      ? db.query<{ titre: string; contenu: unknown }>(
          `select s.titre, s.contenu from public.scenarios s
             join public.activites a on a.id = s.activite_id
            where a.cle = $1 and s.actif and s.proprietaire_id is null
            order by (s.origine = 'rebecca') desc, s.cree_le`,
          [activite],
        )
      : Promise.resolve({ rows: [] as Array<{ titre: string; contenu: unknown }> }),
  ])
  const exemple = scenes.rows.find((s) => ScenarioSchema.safeParse(s.contenu).success) ?? null
  return {
    lieux: lieux.rows,
    activites: activites.rows.filter((a): a is typeof a & { mecanique: Mecanique } =>
      (MECANIQUES as readonly string[]).includes(a.mecanique),
    ),
    personnages: personnages.rows,
    exemple,
    titres: scenes.rows.map((s) => s.titre),
  }
}

/** Each mechanic, what the person does and how it is written well (docs/VILLE-CONTENU.md). */
export const MECANIQUES_SCENE: Record<Mecanique, string> = {
  plaider:
    "la personne plaide une cause devant un juge en citant des pièces, et répond à une objection. Quatre à six pièces : deux décisives, une ou deux utiles, une faible qui touche sans rien prouver, et la pièce de la partie adverse quand il y en a une. L'objection reprend le meilleur argument adverse et se réfute avec une pièce décisive (`repond_avec`). `decision` : la phrase du juge, gagnée et perdue, une ligne chacune.",
  repondre:
    "la personne répond à des questions une par une. Trois à cinq questions, celles qu'un vrai interlocuteur pose, chacune avec un à trois éléments attendus décrits assez précisément pour être reconnus dits autrement. Une question peut être un piège (pour pousser à se contredire). `minimum` : en général toutes sauf une.",
  tenir:
    "la personne retient une foule sur un sujet. Un sujet dont on parle une minute sans préparation, proche du lieu (le marché vend, le parc défend une idée légère et civique). Deux ou trois mots à placer pour plus d'enjeu.",
  dialoguer:
    "la personne obtient quelque chose d'un personnage en conversation. Un `objectif` atteignable en quatre ou cinq échanges en écoutant, en questionnant, en proposant ; `coulisses` : ce que le personnage veut, craint, ce qui le fait céder (un argument précis, une concession, se sentir entendu) et ce qui le ferme (agressivité, flou, flatterie). `reussite` : un critère qu'un lecteur peut appliquer à la transcription.",
  dire: 'la personne dit un texte écrit. Un texte fait pour être dit, de 60 à 120 mots, avec « / » à chaque respiration. Un texte du domaine public (La Fontaine, Rostand, Hugo) est cité exactement ; un bulletin est inventé et le montre par son contenu (une ville, un festival fictifs).',
  improviser:
    "la personne parle sur un sujet tiré au sort après une courte préparation. Des sujets qu'on tient sans connaissances (« Pourquoi les escaliers », « Ce qu'on apprend en perdant »). Pour expliquer simplement une notion, `interdits` liste son jargon et `attendu` les deux ou trois idées qu'un enfant de dix ans doit retenir.",
  raconter:
    'la personne raconte une histoire qui utilise des cartes tirées au sort. Deux ou trois cartes de cinq options chacune, qui rendent une histoire possible dans toutes les combinaisons.',
  debattre:
    'la personne débat tour par tour contre un personnage. Une thèse qui se défend dans les deux sens dans une ville, le camp de la personne, trois tours.',
  echauffer: 'la personne échauffe sa voix : virelangues, souffle, volume, sirène.',
  choisir:
    "sans parler, la personne choisit les bonnes options (les pièces d'un dossier, une accroche). Chaque manche a exactement `nombre` options justes ; la bonne réponse l'est pour une raison que l'explication dit en une phrase ; les mauvaises sont tentantes, jamais absurdes.",
  juger:
    'sans parler, la personne lit une ou deux plaidoiries et trouve ce qui ne tient pas. Au moins une option est `faible: true` ; chaque explication dit pourquoi en une phrase.',
  ordonner:
    "sans parler, la personne remet dans l'ordre les morceaux d'un discours, donnés ici dans le bon ordre ; un seul ordre est logique.",
  reperer:
    'sans parler, la personne écoute un enregistrement et touche chaque mot béquille. `texte` est ce qui est dit, béquilles comprises ; `cibles` les béquilles à attraper.',
  observer:
    "sans parler, la personne regarde une scène avant d'être interrogée dessus (toujours suivie d'une étape « repondre »). Des détails visibles en quinze secondes, puis des questions sur eux.",
  couper:
    "sans parler, la personne touche les morceaux d'un texte qui ne servent à rien (« Va à l'essentiel »). Un à trois passages découpés en 6 à 16 segments dans l'ordre de lecture, lisibles quoi qu'on retire ; un tiers environ sont superflus : béquilles, précautions, répétitions, ouvertures qui tournent en rond, excuses qui affaiblissent. Chaque segment superflu porte un `pourquoi` : ce qui fait partir ce morceau-là, dit à la personne en une phrase précise sur ce passage, jamais une règle générale (« « Je pense » fait douter de ton miel. », « « Du lundi au vendredi » disait déjà que le week-end est fermé. ») ; un segment utile n'en a pas. `explication` nomme l'habitude du passage.",
  reflexe:
    "sans parler, la personne choisit en quelques secondes la bonne réplique à une situation (« Du tac au tac »). Six à dix cartes ; la situation se lit en deux secondes ; la bonne et la mauvaise réponse sont plausibles toutes les deux et l'écart apprend quelque chose. `minimum` : environ deux tiers.",
  ecouter_ton:
    "sans parler, la personne écoute une même phrase dite sur deux à quatre tons et choisit celui qui atteint le but (« Le ton juste »). `ton` : une consigne précise à la voix (débit, énergie, chaleur, pauses) ; des tons qu'une oreille distingue tout de suite ; une seule version juste. `registre` sur chaque version, la forme de la voix que l'enregistrement doit atteindre : `vif` quand elle monte et descend beaucoup (criée, enjouée, moqueuse, une question qui monte), `pose` quand elle est calme et lente, `plat` quand elle ne bouge presque pas (monotone, lasse, sèche et pressée, hésitante, chuchotée). Le registre suit les mots du `ton` ; dans une manche, au moins deux registres, et autant que possible la version juste dans un registre à elle.",
  lire_salle:
    'sans parler, la personne repère dans un public en 3D qui décroche, doute ou veut intervenir, puis choisit quoi faire (« Lis la salle »). Uniquement des places de public du décor ; la plupart des gens attentifs, un à trois porteurs du signal demandé ; `cibles` exactement ces places.',
  pauses:
    "sans parler, la personne place les respirations d'un texte de 40 à 90 mots (« Place les pauses »), écrit avec « / » aux quatre à huit pauses qu'un bon orateur prend.",
  memoire:
    "sans parler, la personne lit un plan quelques secondes puis le remet dans l'ordre de mémoire (« Sans notes »). Quatre à six points courts dans un ordre logique, et deux ou trois leurres qui auraient pu en faire partie.",
  tri: "sans parler, la personne range chaque idée dans sa catégorie (« Trie les idées »). Deux à quatre catégories, six à dix éléments, chacun dans une seule catégorie pour une raison qu'une personne attentive admet.",
}

/** What each decor may vary, for the model. */
const OPTIONS_DECORS: Partial<Record<string, string>> = {
  tribunal:
    "`cage` (la cage d'un animal à la barre : false sauf si la scène en parle), `jury` (true seulement à la cour d'assises : six jurés aux places jure1 à jure6)",
  mairie:
    '`presse` (true pour une conférence de presse : des journalistes à la place des habitants)',
}

const LONGUEURS_LUES: Array<[string, number]> = [
  ['titre', LONGUEURS_SCENARIO.titre],
  ['accroche', LONGUEURS_SCENARIO.accroche],
  ['situation', LONGUEURS_SCENARIO.situation],
  ['consigne', LONGUEURS_SCENARIO.consigne],
  ["titre d'une pièce", LONGUEURS_SCENARIO.piece],
  ["fait d'une pièce", LONGUEURS_SCENARIO.fait],
  ['explication (pièce, option)', LONGUEURS_SCENARIO.explication],
  ["réplique d'un personnage (objection, ouverture, décision)", LONGUEURS_SCENARIO.replique],
  ["texte d'une question", LONGUEURS_SCENARIO.question],
  ["description d'un élément attendu ou d'un détail", LONGUEURS_SCENARIO.attendu],
  ['objectif (dialoguer)', LONGUEURS_SCENARIO.objectif],
  ['coulisses, reussite (dialoguer)', LONGUEURS_SCENARIO.coulisses],
  ['conseil', LONGUEURS_SCENARIO.conseil],
  ['texte à dire', LONGUEURS_SCENARIO.texte],
  ['segment à couper', LONGUEURS_SCENARIO.segment],
  ["pourquoi d'un segment superflu (couper)", LONGUEURS_SCENARIO.pourquoi],
  ["situation d'une carte (reflexe)", LONGUEURS_SCENARIO.situation_carte],
  ["réponse d'une carte (reflexe)", LONGUEURS_SCENARIO.reponse_carte],
  ["point d'un plan, leurre (memoire)", LONGUEURS_SCENARIO.point],
  ['idée à trier (tri)', LONGUEURS_SCENARIO.element],
]

const REGLES_SCENE = `Ce qui fait une bonne scène :
1. Une situation réelle avec un enjeu : quelqu'un veut quelque chose de la personne, ou la personne veut quelque chose de quelqu'un. Elle peut se l'imaginer dans sa vie ou dans une vie qu'elle aimerait. Jamais un exercice abstrait déguisé en scène.
2. Gagnable en parlant bien, perdable pour une raison que l'écran montre (une pièce pas citée, une question sans son élément, un silence trop long, la foule qui part).
3. Vraie. Le droit, les chiffres, les institutions et les usages sont justes pour la France. Une affaire civile est jugée par un juge seul (tribunal judiciaire, chambre de proximité sous 10 000 €) ; un jury n'existe qu'à la cour d'assises. Un dépôt de garantie se rend dans le mois qui suit l'état des lieux de sortie quand le logement est conforme, deux mois sinon (loi du 6 juillet 1989, art. 22). Un bruit antérieur à l'arrivée des voisins et qui n'a pas empiré n'est pas une faute (Code civil, art. 1253, depuis 2024). Dans le doute sur une règle, écris une situation qui n'en dépend pas.
4. Des gens variés : prénoms et situations de toute la France et du monde francophone, de l'étudiant au retraité, sans cliché.
5. Courte à l'écran : la personne la lit sur un téléphone avant de parler.

Ce que la personne lit (situation, consigne, objectif, conseil, explication) s'adresse à elle en tutoiement. La consigne est une instruction, jamais une description : « Défends Mme Fontaine. Cite ce qui prouve que Fernand était là avant. », jamais « Dans cette scène, tu vas… ».
La consigne ne répète rien de ce que l'écran affiche déjà sous elle : les cartes à placer, la pause avant la dernière phrase, les mots à placer, les mots interdits, les mots à attraper, l'annonce du plan, le nombre de réponses à choisir, les boutons de tri, le temps de parole. Aucun texte ne donne de durée : le temps change avec la difficulté.
Une explication dit tout de suite pourquoi le choix est bon ou mauvais, sans concession d'abord : « Ça ne dit rien des horaires. », jamais « C'est vrai, et ça ne dit rien des horaires. ».
Les personnages parlent comme des personnages : leurs répliques (ouverture, texte d'une objection, d'une question, d'une plaidoirie) sont de la fiction ; un juge vouvoie un avocat, un ami tutoie, Rétor peut dire « Objection ! ». Ils restent dans leur voix et n'expliquent jamais le jeu. Le point d'exclamation n'est permis que dans ces répliques et dans un texte cité.
Aucun tiret cadratin ni demi-cadratin, nulle part. Jamais de vocabulaire technique : ni jeu, ni mécanique, ni étape, ni score dans ce que la personne lit.`

export function consignesScene(contexte: ContexteScene, entree: EntreeScene): string {
  const lieux = contexte.lieux
    .map((l) => `- ${l.cle} : ${l.nom}. ${l.description}${l.hote ? ` Hôte : ${l.hote}.` : ''}`)
    .join('\n')
  const activites = contexte.activites
    .map(
      (a) =>
        `- ${a.cle} (lieu ${a.lieu}) : « ${a.titre} », mécanique ${a.mecanique}. ${a.description}`,
    )
    .join('\n')
  const personnages = contexte.personnages.map((p) => `- ${p.cle} : ${p.nom}, ${p.role}`).join('\n')
  const decors = Object.entries(PLACES_DECORS)
    .filter(([cle]) => cle !== 'portrait')
    .map(
      ([cle, d]) =>
        `- ${cle} : places ${d.places.join(', ')} ; vues ${d.vues.join(', ')}${
          OPTIONS_DECORS[cle] ? ` ; options ${OPTIONS_DECORS[cle]}` : ''
        }`,
    )
    .join('\n')
  const mecaniques = MECANIQUES.map((m) => `- ${m} : ${MECANIQUES_SCENE[m]}`).join('\n')
  const longueurs = LONGUEURS_LUES.map(([champ, max]) => `- ${champ} : ${max}`).join('\n')
  const schema = JSON.stringify(
    z.toJSONSchema(ScenarioSchema, { io: 'input', unrepresentable: 'any' }),
  )
  const imposee = entree.activite
    ? contexte.activites.find((a) => a.cle === entree.activite)
    : undefined

  const parties = [
    `Rebecca est coach en prise de parole. Elle écrit les scènes de « La Ville », un entraînement à l'oral sur téléphone : la personne se promène dans une petite ville en 3D, et chaque lieu est une situation réelle où bien parler décide de l'issue. Elle te décrit la scène qu'elle veut, à voix haute ou par écrit. Ta tâche : en faire une seule scène complète, prête à jouer, avec les lieux, les personnages et les décors de la ville.`,
    `Les lieux (clé : nom, ce qu'on y fait, hôte) :\n${lieux}`,
    `Les activités (clé, lieu, titre, mécanique, description) :\n${activites}`,
    `Les personnages (clé : nom, rôle). La personne qui joue est toujours « ${CLE_TOI} » dans la distribution, à l'une des places du décor :\n${personnages}`,
    `Les décors, avec leurs places, les vues de la caméra (\`vue\` : celle du début) et leurs options. Le décor est celui du lieu de l'activité, ou celui qui convient mieux (le meeting de la mairie a son décor « meeting ») ; chaque personnage occupe une place différente :\n${decors}`,
    `Une scène est une suite d'une à quatre étapes, chacune jouée par une mécanique. La plupart des scènes ont une étape ; un dossier à préparer avant de plaider est une étape « choisir » suivie d'une étape « plaider » ; un témoin est une étape « observer » suivie d'une étape « repondre ». Au moins une étape utilise la mécanique de l'activité. Un rang de difficulté change le temps et la patience, jamais le contenu : n'écris pas de variantes. Les mécaniques :\n${mecaniques}`,
    REGLES_SCENE,
    `Longueurs maximales, en caractères :\n${longueurs}`,
    `${REGLES_ECRITURE}\nException : ce qui précède vaut pour ce que la personne lit ; une réplique de personnage garde la voix du personnage, vouvoiement et exclamation compris.`,
    `Réponds par un seul objet JSON, avec exactement ces clés :
- "titre" : le nom de la scène, quarante caractères au plus, sans point final (« L'affaire du coq »).
- "activite" : la clé de l'activité de la scène, prise dans la liste.
- "scenario" : la scène, conforme à ce schéma JSON. Chaque clé (\`cle\`, \`personnage\`, \`juge\`, \`par\`, \`avec\`, \`adversaire\`, \`voix\`, \`repond_avec\`) est une clé de la liste, en minuscules : ${schema}
- "questions" : trois au plus, courtes, en tutoiement, sur ce que seule Rebecca peut décider et qu'elle n'a pas dit (qui la personne défend, ce que le personnage cède). Tout le reste, complète-le toi-même avec ce qui sert le mieux son idée. Une liste vide si rien d'essentiel ne manque.
- "incompris" : ses phrases qui ne servent pas à cette scène, avec ses mots exacts.`,
  ]
  if (imposee)
    parties.push(
      `Elle a choisi l'activité « ${imposee.titre} » (${imposee.cle}, lieu ${imposee.lieu}, mécanique ${imposee.mecanique}) : la scène est de cette activité.`,
    )
  if (contexte.exemple)
    parties.push(
      `Une scène existante de cette activité, pour la forme et le ton (n'en reprends ni la situation ni les personnages secondaires) :\n${JSON.stringify(
        { titre: contexte.exemple.titre, scenario: contexte.exemple.contenu },
      )}`,
    )
  if (contexte.titres.length > 0)
    parties.push(
      // Told only « not to redo » them, the model swapped her second-hand bike for mangoes because
      // « Le vélo d'Yvon » existed, and said nothing (2026-12-15). What she names stays.
      `Les scènes que cette activité a déjà : ${contexte.titres.map((t) => `« ${t} »`).join(', ')}. Ne refais aucune d'elles. Ce qu'elle a nommé (l'objet, la personne, l'enjeu) reste dans la scène, même s'il rappelle l'une d'elles : change plutôt ce qui l'en distingue.`,
    )
  if (entree.brouillon)
    parties.push(
      `Tu corriges une scène déjà écrite. La voici :\n${JSON.stringify(entree.brouillon)}\nSes nouveaux mots répondent à tes questions ou demandent un changement. Renvoie la scène entière mise à jour : garde tel quel tout ce qu'elle ne demande pas de changer.${
        imposee && imposee.cle !== entree.brouillon.activite
          ? " Elle a changé d'activité : réécris la scène pour la nouvelle, en gardant sa situation autant que possible."
          : ''
      }`,
    )
  return parties.join('\n\n')
}

/** The message that sends a draft back with what is wrong, once. */
export function demandeCorrection(problemes: readonly string[]): string {
  return `Ta réponse ne respecte pas le contrat. Corrige ces points et renvoie l'objet JSON entier, avec tout le reste inchangé :\n${problemes
    .slice(0, 30)
    .map((p) => `- ${p}`)
    .join('\n')}`
}

// ── Reading the model's answer ────────────────────────────────────────────────────────────

/** Keys whose value is a key, a code or a choice, never French a person reads. */
const CLES_TECHNIQUES = new Set([
  'version',
  'cle',
  'personnage',
  'place',
  'mecanique',
  'vue',
  'par',
  'juge',
  'avec',
  'adversaire',
  'voix',
  'camp',
  'poids',
  'repond_avec',
  'categorie',
  'expression',
  'geste',
  'registre',
])

/** A step's keys that are places, not words, in that mechanic only (« reperer » taps words). */
function estTechnique(cle: string, mecanique: string | undefined): boolean {
  return CLES_TECHNIQUES.has(cle) || (cle === 'cibles' && mecanique === 'lire_salle')
}

/** Read by a model, never shown: the writing rules of the screen do not bind them. */
const CACHES = new Set(['coulisses', 'reussite', 'ton'])

/** A character's own line, or a quoted text: fiction, where « ! » belongs (docs/STRINGS.md). */
function estReplique(chemin: readonly string[], cle: string, mecanique: string | undefined) {
  if (cle === 'ouverture') return true
  if (cle === 'phrase' && mecanique === 'ecouter_ton') return true
  if (cle !== 'texte') return false
  if (mecanique === 'dire' || mecanique === 'reperer' || mecanique === 'pauses') return true
  return ['objection', 'plaidoiries', 'questions'].some((c) => chemin.includes(c))
}

const CONTRASTE_COURT = /,\s(?:pas|jamais|non pas)\s/u
const CONTRASTE_DEUX_POINTS = /:\s(?:pas|jamais)\s/u
const ANNONCE = /(?:^|[.?]\s+)Voici\b/u

/** The writing problems a machine can see: dashes, banned constructions, lengths. */
export function problemesEcriture(titre: string, scenario: Scenario): string[] {
  const problemes: string[] = []
  const parcourir = (valeur: unknown, chemin: string[], mecanique: string | undefined) => {
    if (typeof valeur === 'string') {
      const cle = [...chemin].reverse().find((c) => !/^\d+$/.test(c)) ?? ''
      if (estTechnique(cle, mecanique)) return
      const ou = chemin.join('.')
      if (TIRETS.test(valeur)) problemes.push(`${ou} : tiret cadratin ou demi-cadratin interdit`)
      // Read by a model, never shown: the hidden briefs and the judge's targets.
      if (CACHES.has(cle) || cle === 'description') return
      if (
        CONTRASTE.test(valeur) ||
        CONTRASTE_COURT.test(valeur) ||
        CONTRASTE_DEUX_POINTS.test(valeur)
      )
        problemes.push(`${ou} : phrase qui affirme puis nie son contraire, à réécrire`)
      if (ANNONCE.test(valeur)) problemes.push(`${ou} : « Voici » annonce au lieu de dire`)
      if (valeur.includes('!') && !estReplique(chemin, cle, mecanique))
        problemes.push(`${ou} : point d'exclamation hors d'une réplique`)
      return
    }
    if (Array.isArray(valeur)) {
      valeur.forEach((v, i) => parcourir(v, [...chemin, String(i)], mecanique))
      return
    }
    if (valeur && typeof valeur === 'object') {
      const o = valeur as Record<string, unknown>
      const m = typeof o.mecanique === 'string' ? o.mecanique : mecanique
      for (const [k, v] of Object.entries(o)) parcourir(v, [...chemin, k], m)
    }
  }
  parcourir({ titre, ...scenario }, [], undefined)
  for (const d of longueursDepassees(titre, scenario))
    problemes.push(`${d.chemin} : ${d.longueur} caractères, ${d.max} au plus, à raccourcir`)
  for (const x of pourquoiCouperAReprendre(scenario))
    problemes.push(
      x.manque
        ? `${x.chemin} : manquant, dis pourquoi ce morceau superflu peut partir`
        : `${x.chemin} : à retirer, un morceau utile ne dit pas pourquoi le couper`,
    )
  return problemes
}

/** What makes a scene unplayable although it parses: an unknown cast, decor, place or piece. */
export function problemesContrat(
  activite: string,
  scenario: Scenario,
  contexte: ContexteScene,
): string[] {
  const problemes: string[] = []
  const act = contexte.activites.find((a) => a.cle === activite)
  if (!act) return [`activite : « ${activite} » n'est pas une activité de la liste`]
  const personnages = new Set(contexte.personnages.map((p) => p.cle))

  const verifierMise = (ou: string, mise: Scenario['decor']) => {
    if (!estCleDecor(mise.cle)) {
      problemes.push(`${ou}.cle : décor inconnu « ${mise.cle} »`)
      return
    }
    const decor = PLACES_DECORS[mise.cle]
    const places = new Set<string>()
    mise.distribution.forEach((d, i) => {
      if (d.personnage !== CLE_TOI && !personnages.has(d.personnage))
        problemes.push(
          `${ou}.distribution.${i}.personnage : personnage inconnu « ${d.personnage} »`,
        )
      if (!(decor.places as readonly string[]).includes(d.place))
        problemes.push(
          `${ou}.distribution.${i}.place : « ${d.place} » n'est pas une place du décor ${mise.cle}`,
        )
      if (places.has(d.place))
        problemes.push(`${ou}.distribution.${i}.place : deux personnages à la place « ${d.place} »`)
      places.add(d.place)
    })
    if (mise.vue && !(decor.vues as readonly string[]).includes(mise.vue))
      problemes.push(`${ou}.vue : « ${mise.vue} » n'est pas une vue du décor ${mise.cle}`)
  }
  verifierMise('decor', scenario.decor)

  if (!scenario.etapes.some((e) => e.mecanique === act.mecanique))
    problemes.push(`etapes : aucune étape n'utilise la mécanique de l'activité (${act.mecanique})`)

  // Whoever judges, asks or answers is on stage: the audience reacts where the person sees it.
  const enScene = new Set(scenario.decor.distribution.map((d) => d.personnage))
  const personnage = (ou: string, cle: string, present = true) => {
    if (!personnages.has(cle)) problemes.push(`${ou} : personnage inconnu « ${cle} »`)
    else if (present && !enScene.has(cle))
      problemes.push(`${ou} : « ${cle} » n'est pas dans la distribution du décor`)
  }
  const unique = (ou: string, cles: string[]) => {
    if (new Set(cles).size !== cles.length) problemes.push(`${ou} : deux clés identiques`)
  }
  scenario.etapes.forEach((e, i) => {
    const p = `etapes.${i}`
    switch (e.mecanique) {
      case 'plaider':
        personnage(`${p}.juge`, e.juge)
        unique(
          `${p}.pieces`,
          e.pieces.map((x) => x.cle),
        )
        if (!e.pieces.some((x) => x.poids === 'decisive'))
          problemes.push(`${p}.pieces : aucune pièce décisive`)
        if (e.objection) {
          personnage(`${p}.objection.par`, e.objection.par)
          for (const c of e.objection.repond_avec)
            if (!e.pieces.some((x) => x.cle === c))
              problemes.push(`${p}.objection.repond_avec : la pièce « ${c} » n'existe pas`)
        }
        break
      case 'repondre':
        personnage(`${p}.par`, e.par)
        if (e.minimum > e.questions.length)
          problemes.push(`${p}.minimum : plus grand que le nombre de questions`)
        e.questions.forEach((q, j) =>
          unique(
            `${p}.questions.${j}.attendu`,
            q.attendu.map((a) => a.cle),
          ),
        )
        break
      case 'dialoguer':
        personnage(`${p}.avec`, e.avec)
        break
      case 'debattre':
        personnage(`${p}.adversaire`, e.adversaire)
        break
      case 'reperer': {
        personnage(`${p}.voix`, e.voix, false)
        const texte = e.texte.toLocaleLowerCase('fr-FR')
        const presentes = e.cibles.reduce(
          (n, c) => n + texte.split(c.toLocaleLowerCase('fr-FR')).length - 1,
          0,
        )
        if (presentes < e.minimum)
          problemes.push(
            `${p}.minimum : ${e.minimum} béquilles à attraper, le texte n'en contient que ${presentes}`,
          )
        break
      }
      case 'juger':
        e.plaidoiries.forEach((x, j) => personnage(`${p}.plaidoiries.${j}.par`, x.par, false))
        if (!e.options.some((o) => o.faible)) problemes.push(`${p}.options : aucune option faible`)
        break
      case 'choisir': {
        e.manches.forEach((m, j) => {
          const justes = m.options.filter((o) => o.juste).length
          if (justes !== m.nombre)
            problemes.push(
              `${p}.manches.${j} : ${justes} options justes pour ${m.nombre} à choisir, il en faut autant`,
            )
        })
        const total = e.manches.reduce((s, m) => s + m.nombre, 0)
        if (e.minimum > total) problemes.push(`${p}.minimum : plus grand que les choix à faire`)
        break
      }
      case 'observer':
        if (e.decor) verifierMise(`${p}.decor`, e.decor)
        if (scenario.etapes[i + 1]?.mecanique !== 'repondre')
          problemes.push(`${p} : une étape observer est suivie d'une étape repondre`)
        break
      case 'improviser':
        unique(
          `${p}.attendu`,
          e.attendu.map((a) => a.cle),
        )
        break
      case 'couper':
        e.passages.forEach((passage, j) => {
          const superflus = passage.segments.filter((x) => x.superflu).length
          if (superflus === 0 || superflus === passage.segments.length)
            problemes.push(`${p}.passages.${j} : des segments superflus et des segments utiles`)
        })
        break
      case 'reflexe':
        if (e.minimum > e.cartes.length)
          problemes.push(`${p}.minimum : plus grand que le nombre de cartes`)
        break
      case 'ecouter_ton':
        if (e.minimum > e.manches.length)
          problemes.push(`${p}.minimum : plus grand que le nombre de manches`)
        e.manches.forEach((m, j) => {
          personnage(`${p}.manches.${j}.par`, m.par, false)
          if (m.versions.filter((x) => x.juste).length !== 1)
            problemes.push(`${p}.manches.${j}.versions : exactement une version juste`)
          // Each take is measured against its register: versions that share one can sound alike.
          m.versions.forEach((v, k) => {
            if (!v.registre)
              problemes.push(`${p}.manches.${j}.versions.${k}.registre : vif, pose ou plat`)
          })
          const registres = new Set(m.versions.map((v) => v.registre).filter(Boolean))
          if (registres.size === 1 && m.versions.every((v) => v.registre))
            problemes.push(`${p}.manches.${j}.versions : au moins deux registres différents`)
        })
        break
      case 'lire_salle': {
        if (e.minimum > e.manches.length)
          problemes.push(`${p}.minimum : plus grand que le nombre de manches`)
        const decor = estCleDecor(scenario.decor.cle) ? PLACES_DECORS[scenario.decor.cle] : null
        e.manches.forEach((m, j) => {
          const places = m.public.map((x) => x.place)
          unique(`${p}.manches.${j}.public`, places)
          m.public.forEach((x, k) => {
            if (decor && !(decor.places as readonly string[]).includes(x.place))
              problemes.push(
                `${p}.manches.${j}.public.${k}.place : « ${x.place} » n'est pas une place du décor ${scenario.decor.cle}`,
              )
            if (x.personnage)
              personnage(`${p}.manches.${j}.public.${k}.personnage`, x.personnage, false)
          })
          for (const cible of m.cibles)
            if (!places.includes(cible))
              problemes.push(`${p}.manches.${j}.cibles : « ${cible} » n'est pas dans le public`)
          if (m.ensuite && !m.ensuite.options.some((o) => o.juste))
            problemes.push(`${p}.manches.${j}.ensuite.options : aucune option juste`)
        })
        break
      }
      case 'pauses':
        if (!e.texte.includes('/')) problemes.push(`${p}.texte : aucune pause marquée par « / »`)
        break
      case 'tri': {
        const cles = e.categories.map((x) => x.cle)
        unique(`${p}.categories`, cles)
        e.elements.forEach((el, j) => {
          if (!cles.includes(el.categorie))
            problemes.push(
              `${p}.elements.${j}.categorie : « ${el.categorie} » n'est pas une catégorie`,
            )
        })
        break
      }
      default:
        break
    }
  })
  return problemes
}

export interface Lecture {
  titre: string
  activite: string
  scenario: Scenario | null
  questions: string[]
  incompris: string[]
  /** What makes the scene unplayable: it cannot be shown to Rebecca as it is. */
  bloquants: string[]
  /** What would read badly: a dash, a banned construction, a field too long. */
  ecriture: string[]
}

const texteDe = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/**
 * The model's answer as a draft: the city's typography put in, the activity she chose kept, the
 * contract checked. A scene that does not parse comes back with its problems and no scenario.
 */
export function lireScene(
  reponse: string,
  contexte: ContexteScene,
  imposee: string | null,
): Lecture {
  let brut: Record<string, unknown>
  try {
    const lu: unknown = JSON.parse(reponse)
    brut = typeof lu === 'object' && lu !== null ? (lu as Record<string, unknown>) : {}
  } catch {
    brut = {}
  }
  const titre = typographieVille(texteDe(brut.titre)).replace(/\.$/, '')
  const activite = imposee ?? texteDe(brut.activite)
  const questions = (Array.isArray(brut.questions) ? brut.questions : [])
    .map((q) => typographier(texteDe(q)))
    .filter((q) => q !== '')
    .slice(0, 3)
  const incompris = (Array.isArray(brut.incompris) ? brut.incompris : [])
    .map((x) => redresserApostrophes(texteDe(x)))
    .filter((x) => x !== '')

  const bloquants: string[] = []
  if (titre === '') bloquants.push('titre : vide')
  // The version is the contract's, not the model's to choose.
  const contenu =
    typeof brut.scenario === 'object' && brut.scenario !== null
      ? { ...(brut.scenario as Record<string, unknown>), version: 1 }
      : brut.scenario
  const lu = ScenarioSchema.safeParse(typographierVille(contenu))
  if (!lu.success) {
    for (const i of lu.error.issues.slice(0, 20))
      bloquants.push(`scenario.${i.path.join('.')} : ${i.message}`)
    return { titre, activite, scenario: null, questions, incompris, bloquants, ecriture: [] }
  }
  const scenario = lu.data
  bloquants.push(...problemesContrat(activite, scenario, contexte))
  return {
    titre,
    activite,
    scenario,
    questions,
    incompris,
    bloquants,
    ecriture: problemesEcriture(titre, scenario),
  }
}

// ── The second reading ────────────────────────────────────────────────────────────────────

export interface CorrectionScene {
  /** The field's dotted path in the draft (`accroche`, `etapes.1.pieces.0.fait`, `titre`). */
  chemin: string
  raison: string
}

export function consignesRelectureScene(): string {
  const longueurs = LONGUEURS_LUES.map(([champ, max]) => `- ${champ} : ${max}`).join('\n')
  return `Tu relis une scène de « La Ville », un entraînement à l'oral sur téléphone, avant que Rebecca, coach en prise de parole, la publie. Des personnes qui apprennent à bien parler la liront : elle doit être irréprochable.

Vérifie :
- l'écriture, selon les règles ci-dessous ;
- la vérité : le droit, les chiffres, les institutions et les usages sont justes pour la France ;
- la cohérence : la situation, les pièces, les questions et les répliques racontent la même histoire, avec les personnages en scène et le lieu donnés ; une pièce décisive prouve vraiment ; une bonne réponse l'est pour la raison que son explication donne ; une mauvaise est tentante, jamais absurde ;
- les longueurs maximales, en caractères :
${longueurs}

${REGLES_SCENE}

Ne renvoie que ce qui est faux, corrigé :
- dans « corrections », un objet par texte à corriger : « chemin », le chemin du champ dans le JSON, segments séparés par des points et listes comptées à partir de 0 (« accroche », « etapes.0.consigne », « etapes.1.pieces.2.fait », « titre ») ; « texte », le texte corrigé entier ; « raison », ce qui n'allait pas, en quelques mots (« trop long », « date fausse », « tiret ») ;
- dans « alertes », une phrase courte par point que tu n'as pas pu corriger sans changer l'idée de la scène.
Un texte juste ne figure pas dans « corrections ». Ne touche jamais une clé, un nombre, un booléen ni un choix : seulement des textes. Garde l'idée, le ton et la voix de chaque texte corrigé ; un personnage garde sa façon de parler.

${REGLES_ECRITURE}
Exception : ce qui précède vaut pour ce que la personne lit ; une réplique de personnage garde la voix du personnage, vouvoiement et exclamation compris. Seuls les tirets restent interdits.`
}

export const SCHEMA_RELECTURE_SCENE = {
  type: 'object',
  additionalProperties: false,
  required: ['corrections', 'alertes'],
  properties: {
    corrections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['chemin', 'texte', 'raison'],
        properties: {
          chemin: { type: 'string' },
          texte: { type: 'string' },
          raison: { type: 'string' },
        },
      },
    },
    alertes: { type: 'array', items: { type: 'string' } },
  },
} as const

/** What the reader is given: the facts of the place, what the checks saw, the draft. */
export function entreeRelecture(
  brouillon: BrouillonScene,
  points: readonly string[],
  contexte: ContexteScene,
): string {
  const activite = contexte.activites.find((a) => a.cle === brouillon.activite)
  const lieu = contexte.lieux.find((l) => l.cle === activite?.lieu)
  const noms = new Map(contexte.personnages.map((p) => [p.cle, p]))
  const enScene = brouillon.scenario.decor.distribution
    .filter((d) => d.personnage !== CLE_TOI)
    .map((d) => {
      const p = noms.get(d.personnage)
      return p ? `${p.nom} (${p.role})` : d.personnage
    })
  return [
    lieu ? `Le lieu : ${lieu.nom}. ${lieu.description}` : null,
    activite ? `L'activité : « ${activite.titre} ». ${activite.description}` : null,
    enScene.length > 0 ? `En scène avec la personne : ${enScene.join(', ')}.` : null,
    points.length > 0
      ? `Relevé automatiquement, à corriger :\n${points.map((p) => `- ${p}`).join('\n')}`
      : null,
    `La scène :\n${JSON.stringify({ titre: brouillon.titre, ...brouillon.scenario })}`,
  ]
    .filter((x): x is string => x !== null)
    .join('\n\n')
}

/** The value at a dotted path, and a copy of the object with a new one there. */
function remplacer(
  racine: Record<string, unknown>,
  chemin: string,
  valeur: string,
): { avant: unknown; apres: Record<string, unknown> } | null {
  const segments = chemin.split('.').filter((s) => s !== '')
  if (segments.length === 0) return null
  const apres = structuredClone(racine)
  let courant: unknown = apres
  for (const s of segments.slice(0, -1)) {
    if (Array.isArray(courant) && /^\d+$/.test(s)) courant = courant[Number(s)]
    else if (courant && typeof courant === 'object' && !Array.isArray(courant))
      courant = (courant as Record<string, unknown>)[s]
    else return null
  }
  const fin = segments[segments.length - 1]!
  if (Array.isArray(courant) && /^\d+$/.test(fin)) {
    const avant: unknown = courant[Number(fin)]
    courant[Number(fin)] = valeur
    return { avant, apres }
  }
  if (courant && typeof courant === 'object' && !Array.isArray(courant)) {
    const o = courant as Record<string, unknown>
    if (!(fin in o)) return null
    const avant = o[fin]
    o[fin] = valeur
    return { avant, apres }
  }
  return null
}

export interface RelecteurScene {
  /** The reader's answer, as the JSON text it wrote. */
  relire(systeme: string, utilisateur: string): Promise<string>
}

/**
 * The draft read a second time, for what the contract lets through: a sentence that is not the
 * app's French, a fact that is wrong, a field too long. Only the texts found wrong are replaced,
 * each one only if the scene still parses and the new text has no dash; keys, numbers and choices
 * are never touched. Each change comes back with its reason so the draft marks it; what could not
 * be fixed comes back as an alert. A failed reading leaves the draft as it was.
 */
export async function relireScene(
  brouillon: BrouillonScene,
  points: readonly string[],
  contexte: ContexteScene,
  relecteur: RelecteurScene,
): Promise<{ brouillon: BrouillonScene; alertes: string[]; corrections: CorrectionScene[] }> {
  let relu: Record<string, unknown>
  try {
    const lu: unknown = JSON.parse(
      await relecteur.relire(
        consignesRelectureScene(),
        entreeRelecture(brouillon, points, contexte),
      ),
    )
    relu = typeof lu === 'object' && lu !== null ? (lu as Record<string, unknown>) : {}
  } catch (erreur) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        msg: 'relecture de la scène impossible',
        detail: erreur instanceof Error ? erreur.message.slice(0, 300) : String(erreur),
      }),
    )
    return { brouillon, alertes: [], corrections: [] }
  }

  let courant: Record<string, unknown> = { titre: brouillon.titre, ...brouillon.scenario }
  const corrections: CorrectionScene[] = []
  for (const c of Array.isArray(relu.corrections) ? relu.corrections : []) {
    if (typeof c !== 'object' || c === null) continue
    const { chemin, texte, raison } = c as Record<string, unknown>
    if (typeof chemin !== 'string' || typeof texte !== 'string') continue
    const segments = chemin.split('.')
    const cle = [...segments].reverse().find((s) => !/^\d+$/.test(s)) ?? ''
    const etapes = courant.etapes as Array<{ mecanique?: string }> | undefined
    const mecanique =
      segments[0] === 'etapes' ? etapes?.[Number(segments[1])]?.mecanique : undefined
    if (estTechnique(cle, mecanique) || segments.includes('decor')) continue
    const nouveau = typographieVille(texte.trim())
    if (nouveau === '' || TIRETS.test(nouveau)) continue
    const essai = remplacer(courant, chemin, nouveau)
    if (!essai || typeof essai.avant !== 'string' || essai.avant === nouveau) continue
    const { titre, ...reste } = essai.apres
    if (typeof titre !== 'string' || titre.trim() === '') continue
    if (!ScenarioSchema.safeParse(reste).success) continue
    courant = essai.apres
    corrections.push({ chemin, raison: typographier(typeof raison === 'string' ? raison : '') })
  }

  const { titre, ...reste } = courant
  const alertes = (Array.isArray(relu.alertes) ? relu.alertes : [])
    .map((a) => (typeof a === 'string' ? typographier(a) : ''))
    .filter((a) => a !== '')
  return {
    brouillon: {
      titre: String(titre),
      activite: brouillon.activite,
      scenario: ScenarioSchema.parse(reste),
    },
    alertes,
    corrections,
  }
}

// ── The models ────────────────────────────────────────────────────────────────────────────

export interface MessageChat {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface RedacteurScene {
  /** The model's answer to the conversation, as the JSON text it wrote. */
  rediger(messages: readonly MessageChat[]): Promise<string>
}

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
}

export class RedacteurSceneOpenAI implements RedacteurScene {
  constructor(
    private readonly config: ConfigOpenAI,
    private readonly modele = MODELE_SCENE,
  ) {}

  async rediger(messages: readonly MessageChat[]): Promise<string> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: this.modele,
        temperature: 0.5,
        messages,
        response_format: { type: 'json_object' },
      },
      120_000,
    )
    return lu.choices?.[0]?.message?.content ?? '{}'
  }
}

export class RelecteurSceneOpenAI implements RelecteurScene {
  constructor(
    private readonly config: ConfigOpenAI,
    private readonly modele = MODELE_RELECTURE,
  ) {}

  async relire(systeme: string, utilisateur: string): Promise<string> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: this.modele,
        messages: [
          { role: 'system', content: systeme },
          { role: 'user', content: utilisateur },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'relecture', strict: true, schema: SCHEMA_RELECTURE_SCENE },
        },
      },
      120_000,
    )
    return lu.choices?.[0]?.message?.content ?? '{}'
  }
}

// ── The operation ─────────────────────────────────────────────────────────────────────────

export interface ReponseScene {
  brouillon: BrouillonScene
  questions: string[]
  incompris: string[]
  alertes: string[]
  corrections: CorrectionScene[]
}

/**
 * One draft: written, checked, sent back once with what is wrong, then read a second time. A
 * scene still unplayable after the second attempt, or still carrying a dash after the reading, is
 * refused: Rebecca sees that the draft could not be prepared, never a scene that would break.
 */
export async function creerScene(
  entree: EntreeScene,
  contexte: ContexteScene,
  redacteur: RedacteurScene,
  relecteur: RelecteurScene,
): Promise<ReponseScene> {
  const imposee =
    entree.activite && contexte.activites.some((a) => a.cle === entree.activite)
      ? entree.activite
      : null
  const messages: MessageChat[] = [
    { role: 'system', content: consignesScene(contexte, { ...entree, activite: imposee }) },
    { role: 'user', content: entree.texte },
  ]
  let reponse = await redacteur.rediger(messages)
  let lu = lireScene(reponse, contexte, imposee)
  if (lu.bloquants.length > 0 || lu.ecriture.length > 0) {
    messages.push(
      { role: 'assistant', content: reponse },
      { role: 'user', content: demandeCorrection([...lu.bloquants, ...lu.ecriture]) },
    )
    reponse = await redacteur.rediger(messages)
    lu = lireScene(reponse, contexte, imposee)
  }
  if (!lu.scenario || lu.bloquants.length > 0)
    throw new Error(`scène hors contrat : ${lu.bloquants.slice(0, 5).join(' ; ')}`)

  const relu = await relireScene(
    { titre: lu.titre, activite: lu.activite, scenario: lu.scenario },
    lu.ecriture,
    contexte,
    relecteur,
  )
  if (TIRETS.test(JSON.stringify(relu.brouillon)))
    throw new Error('scène refusée : un tiret est resté après la relecture')
  return {
    brouillon: BrouillonSceneSchema.parse(relu.brouillon),
    questions: lu.questions,
    incompris: lu.incompris,
    alertes: relu.alertes,
    corrections: relu.corrections,
  }
}

/**
 * /ville/creer: a scene from her words; `parametres.brouillon` is the draft she is correcting,
 * `parametres.activite` the activity she chose. Reads the city, writes nothing.
 */
export function operationScene(
  db: Executeur,
  redacteur: RedacteurScene,
  relecteur: RelecteurScene,
): OperationAssistant {
  return {
    // A draft moved to another activity needs no words: the new activity is the request.
    accepteVide: true,
    async executer({ texte, parametres }) {
      const lu = BrouillonSceneSchema.safeParse(parametres.brouillon)
      const brouillon = lu.success ? lu.data : null
      const choisie = typeof parametres.activite === 'string' ? parametres.activite : null
      if (texte.trim() === '' && (!brouillon || !choisie || choisie === brouillon.activite))
        throw new Error('vide')
      const activite = choisie ?? brouillon?.activite ?? null
      const contexte = await lireContexteScene(db, activite)
      return creerScene({ texte, brouillon, activite }, contexte, redacteur, relecteur)
    },
  }
}
