// The writing rules of docs/STRINGS.md a machine can check, shared by the checker of the string
// modules (scripts/verifier-strings.mjs) and the checker of La Ville's content
// (supabase/contenu/ville/generer.mjs).

/** Verbatim strings allowed to break a rule, each with the reason it is allowed. */
export const EXCEPTIONS = new Map([
  [
    'Modifié, pas encore enregistré.',
    'a state label, not a rhetorical pair: the field is modified and not yet saved',
  ],
])

export const REGLES = [
  {
    nom: 'the application describing itself instead of speaking',
    motif: /\b(?:Voici ce que|Chaque ligne est|Ce que l'application montre|Ici, tu)\b/u,
    aide: 'LEQ never captions its own screens. Say the thing, do not announce it. "Contacte la personne, puis marque l\'échange honoré", not "Chaque ligne est une personne qui a dépensé ses points".',
  },
  {
    nom: 'the app explaining its own plan or quota rule instead of saying what happens',
    motif:
      /\b(?:La|Ta|Ton) (?:formule|offre|abonnement) \p{L}+ (?:donne|permet|autorise|offre|inclut)\b/u,
    aide: 'Say what happens to the person now: "Le suivant se débloque demain." The plan and its rhythm belong in a status line ("Formule Gratuit · un défi par jour"), never restated as prose on the same screen.',
  },
  {
    nom: 'internal vocabulary leaking into the interface',
    motif: /\b(?:le seed|la migration|dans la base|le serveur|chapitre \d|docs\/|DATA-MODEL)\b/iu,
    aide: 'Nobody reading this screen knows what a seed, a server or a chapter of the cahier is. Say what the person sees or does.',
  },
  {
    nom: 'a supplier we pay, or our own word for the analysis, shown to a person',
    // App Store Connect and Play Console stay: Rebecca signs in to those herself.
    motif: /\b(?:RevenueCat|Supabase|OpenAI|Anthropic|PostHog|Sentry|Fly\.io|le modèle)\b/u,
    aide: 'Rebecca and the person never chose our suppliers and do not know them by name. The application calls its own judgement "l\'analyse"; say that, or name the store the person actually uses.',
  },
  {
    nom: 'contrastive pair ("X, pas Y" / "X, jamais Y")',
    motif: /,\s(?:pas|jamais|non pas)\s/u,
    aide: 'State the fact and stop. "Seuls tes résultats sont conservés", not "on garde tes résultats, jamais l\'audio".',
  },
  {
    nom: 'negated opposite after a colon (": pas ..." / ": jamais ...")',
    motif: /:\s(?:pas|jamais)\s/u,
    aide: 'Same tell with a colon. Say what is true, drop the negated half.',
  },
  {
    nom: 'slogan or filler phrase',
    motif:
      /\b(?:juste ça|rien d'autre|pour de vrai|pas de problème|personne d'autre|et c'est tout|et c'est fait|et vois-le)\b/iu,
    aide: 'These are rhythm, not information. Cut the phrase.',
  },
  {
    nom: 'slogan by apposition ("Un compte, un geste", "Ton adresse, un code, et…")',
    motif: /^(?:Un|Une|Ton|Ta|Tes) [\p{L}'’-]+, (?:un|une|et) [\p{L}'’-]+[,.:]/u,
    aide: 'A sentence with a verb, addressed to the person. "Avec un compte, ton profil est conservé", not "Un compte, un geste : …".',
  },
  {
    nom: 'title by apposition ("Ta voix, en chiffres", "Ton profil, en mouvement")',
    motif: /^(?:Ta|Ton|Tes) [\p{L}'’-]+, en [\p{L}]+\.?$/u,
    aide: 'Name the thing: "Tes mesures". A comma and a complement is a caption, not a title.',
  },
  {
    nom: 'chat-bot opener ("Et toi, …")',
    motif: /^Et toi,/u,
    aide: 'The app asks for the thing: "Ton prénom". It does not make conversation.',
  },
  {
    nom: 'exclamation mark',
    motif: /!/u,
    aide: 'STRINGS.md rule 5: warmth comes from saying true things simply, never from punctuation.',
  },
  {
    nom: 'em dash or en dash',
    motif: /[–—]/u,
    aide: 'Use a comma, a period or a colon. Hyphens stay in compound words.',
  },
  {
    nom: 'curly apostrophe',
    motif: /’/u,
    aide: 'The straight apostrophe is used throughout, consistently.',
  },
  {
    nom: 'plain space before ":" (French typography)',
    motif: / :/u,
    aide: 'Use a no-break space (U+00A0) before ":".',
  },
  {
    nom: 'plain space before "?", "!" or ";" (French typography)',
    motif: / [?;]/u,
    aide: 'Use a narrow no-break space (U+202F) before "?", "!" and ";".',
  },
  {
    nom: 'plain space inside guillemets',
    motif: /« | »/u,
    aide: 'Use a narrow no-break space (U+202F) inside « ».',
  },
]

