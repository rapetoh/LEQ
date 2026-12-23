# Strings

Every string a person can read in LEQ is French, and it is written to one standard: the kind of plain French real consumer apps ship. The handoff note calls this the one rule about writing that will not be revisited. The mockup was rewritten to that standard; the code holds it.

## Where strings live

- One typed module per application: `apps/mobile/src/i18n/fr.ts`, `apps/admin/src/fr.ts`, later `apps/web/src/fr.ts`. No string literal shown to a person anywhere else in the application code.
- The module exports a single frozen object nested by feature (`fr.accueil.bienvenue.titre`, `fr.envoi.echec.corps`). Keys are French, camelCase, no accents.
- Mobile: strings with values carry `{{nom}}` placeholders and are read through `t('accueil.micro.note', { systeme })`; the key type is derived from the object, so a typo fails the typecheck, and a missing key renders the key itself so the gap is visible on screen. Admin: strings with values are functions (`fr.configuration.toasts.succes(cle)`). Both keep word order and plural rules inside `fr.ts`, never in a component.
- Server-generated text (feedback wording, debrief, Rétor's lines) is content, not UI strings; it comes from the pipeline and is reviewed through the tone examples Rebecca provides. Content authored by Rebecca (challenge briefs, conseil du jour, theses, subjects) lives in the database and is written by her in the admin.
- There is no second language and no i18n library. `fr.ts` is a plain module so that strings are typed, greppable and reviewable in a diff. `npm run strings` (in `npm run check`, so in CI) reads every module in this list and fails on the banned constructions and on broken French typography.
- Numbers, dates and durations are formatted with `Intl` under `fr-FR` (thin space thousands separator, comma decimal, "14,99 €"), never by hand.

## Writing rules

1. Plain French. Short words, short sentences. If a sentence needs a second reading, rewrite it.
2. Tutoiement everywhere, including errors and legal texts in the app. Vouvoiement is never used.
3. Buttons are verbs: "Continuer", "Activer le micro", "Garder mon profil", "Réessayer l'envoi". First person forms from the mockup ("Je me lance", "Je suis prêt·e") are verbs too and are kept.
4. Messages are information: they say what happened, what it means for the person, and what happens next. "Ça n'a pas marché. L'erreur vient de chez nous." plus "Ta prise est enregistrée sur ton téléphone. Ton défi du jour et ta série sont conservés."
5. No cleverness, no aphorisms, no slogans, no exclamation marks to sound warm. Warmth comes from saying true things simply. The constructions this rule is really about are listed under "How the text must not sound" below, because they are rhythmic and a reviewer reading for meaning walks straight past them.
6. The failure is always on our side and the text says so; the streak and the challenge are never punished by the technique, and the text says that too.
7. Never a numeric promise about deletion delays (cahier, chapter 2). "Analysée puis supprimée", never "supprimée sous 24 h".
8. Never a note on someone's voice. Counts and measures, yes ("142 mots/min", "4 « du coup »"); a global score on the voice, never. A grid score, when shown, is labelled as the grid's ("Grille de Rebecca").
9. The machine never speaks as Rebecca. An automatic result says so in its label, where it is shown: "Verdict de l'analyse" on a duel, "Grille de Rebecca" on a score. It is never explained in a sentence: no footnote on how the verdict is reached or whose grid it uses (2026-12-06, Roch, about « Le duel est privé : le verdict est rendu par l'analyse, sur la grille de Rebecca. »: « Who does that? »). Rebecca's own words are quoted as such ("Rebecca te dit :"); a consigne she did not write is labelled "La consigne", never as hers.
10. Inclusive dot as in the mockup: "prêt·e", "seul·e". Not parentheses, not a slash.
11. No em dashes and no en dashes, anywhere: use a comma, a period or a colon. Hyphens stay in compound words ("face-à-face", "seule à seule" has none).
12. French typography: a no-break space (U+00A0) before ":" and a narrow no-break space (U+202F) before "?", "!" and ";"; guillemets « » with a narrow no-break space inside; a no-break space between a number and its unit or "€"; straight apostrophe as in the majority of the mockup, used consistently. `npm run strings` checks all of it.
13. Product names are fixed: LEQ, Bulle (the mascot), Rétor (the AI opponent), l'Arène, le face-à-face, Gratuit and Complet (the two offers), la série, les points, la carte des actes.
14. Domain words follow the cahier: une prise (a recording), un défi (the day's step), une étape, un acte, le retour (the feedback), un levier, une force, un passage (an Arena take), un duel, un débat.
15. One word, one meaning. A word this application already uses is never given a second meaning on a screen a person reads. "L'analyse" is the measurement of a take and the grid's judgement of it, nothing else; the automatic screening of a published take is "le contrôle automatique". The collision is invisible in a diff and obvious on the screen: "Non contrôlée" on a flagged take was first written "Non analysée", which would have told Rebecca the measures had failed, on a page where that is equally plausible. Before naming a new mechanism, grep the `fr.ts` of that application for the word.
    The second instance, found by Roch on the Arena ranking (2026-09-18): an anonymous passage was named "Voix 2" while a vote is "une voix", so one line read "Voix 2 · 2 voix". The collision is worse than ugly, it makes the number unreadable. A vote is "une voix", and a line with no name says so: "Anonyme N". Naming it after the recording ("Passage N") was the first repair and Roch turned it down, rightly: it reads as a name for something that has none, and "passage" then meant both the recording and its author's label. The same check applies inside one feature: a duel take is "ta réponse" everywhere, so a seat says "Réponse envoyée" and a list line says "à ton tour", never "a parlé" beside "a répondu".

## The voice: LEQ speaks, it never describes itself

This is the rule the rest of this section serves, and it is the one to apply to a string that has
not been written yet.

**A model's default voice is explaining, because explaining is what it does all day.** Left alone it
writes _about_ the product instead of writing the product: it captions the screen, defines the
buttons, and justifies the rules. That register is what makes an interface read as machine-written,
and it survives every other correction, because each sentence is individually true, plain and
grammatical.

The screen that made this obvious, under the title "Les échanges":

> Chaque ligne est une personne qui a dépensé ses points. Honorer : tu l'as contactée et la
> récompense est donnée. Annuler : les points lui reviennent.

Nothing there is false. It is still slop, because it is written in the voice of a manual: it opens
on a definition ("Chaque ligne est une personne qui…"), then glosses its own two buttons back at a
reader assumed never to have seen a button. It now reads:

> Contacte la personne, puis marque l'échange honoré. L'annuler lui rend ses points.

Same facts, addressed to Rebecca, about her work, in verbs she acts on.

**The test, for any string, anywhere:** would a French speaker say this out loud to the person in
front of them? If it only makes sense as a caption, a legend or a manual entry, it does not ship.

Four shapes this takes, all banned:

1. **The definitional opener.** "Chaque ligne est une personne qui…", "Un message poussé sur les
   téléphones des personnes qui…", "Ta grille, en versions." An interface does not define its own
   contents.
2. **Glossing your own controls.** "Honorer : tu l'as contactée et la récompense est donnée."
   Name the button well and say what happens.
3. **Justifying the rule instead of stating it.** "Les passages des autres restent masqués tant que
   tu n'as pas parlé, pour que ta réponse ne soit pas influencée par la leur." State the rule. The
   reason is design work, not interface text.
4. **Internal vocabulary.** "Lance la migration et le seed", "Le serveur prend le plus petit ordre",
   "La boutique du chapitre 7", "(docs/DATA-MODEL.md)". Rebecca does not know there is a server, a
   seed, or a cahier with chapters. Neither does anyone else reading a screen.

Plain does not mean cold, and this is not a licence to delete. A sentence that carries information
the person needs stays; it gets rewritten into the voice, not cut. What goes is the narration
wrapped around it.

## How the text must not sound

Below the voice sit six constructions that carry the same fingerprint at sentence level. They are
symptoms of the rule above, not a separate standard, and they are banned too. `npm run strings`
(`scripts/verifier-strings.mjs`, inside `npm run check`) checks the mechanical ones, including the
definitional openers and the internal vocabulary named above.

### 1. The contrastive pair, the main offender

The sentence states a fact, then negates its opposite so the sentence feels balanced. The negated
half carries no information; it is there for the rhythm, and that reflex is the signature.

| Written like this                                                | Write this                                         |
| ---------------------------------------------------------------- | -------------------------------------------------- |
| "On garde tes résultats, jamais l'audio."                        | "Seuls tes résultats sont conservés."              |
| "Voici ce que Bulle a mesuré. Des comptes, pas des notes."       | "Voici ce que Bulle a mesuré sur ta prise."        |
| "Ça n'a pas marché. C'est nous, pas toi."                        | "Ça n'a pas marché. L'erreur vient de chez nous."  |
| "Bulle écoute. Personne d'autre."                                | "Bulle écoute."                                    |
| "Pas de réseau, pas de problème : ta prise partira toute seule." | "Ta prise sera envoyée dès que le réseau revient." |
| "Trois appuis notés à l'écran, pas une rédaction"                | "Trois appuis à noter à l'écran"                   |

The test: delete the half after the comma. If the sentence still says everything the person needs,
the half was rhythm and it goes. A "X, pas Y" that survives is one where Y is genuinely a state the
person might be in ("Modifié, pas encore enregistré."), and those are listed as exceptions in the
script, with their reason.

The same reflex survives with « et » in place of « pas »: a concession, then the point. "C'est
vrai, et ça ne dit rien des horaires." The first half grants something nobody claimed; the
sentence is "Ça ne dit rien des horaires." The checker does not see this one, so it is read for
(2026-12-06: about forty La Ville explanations had it).

### 2. The aphorism in place of information

A line that sounds like it means something, and does not tell the person what is true or what to do.

| Written like this                        | Write this                                 |
| ---------------------------------------- | ------------------------------------------ |
| "Ton chemin se prépare."                 | "Ton parcours est en préparation."         |
| "Tes mots béquilles, qui fondent"        | "Tes mots béquilles, prise après prise"    |
| "Parle mieux, pour de vrai." (App Store) | "Parler en public, chaque jour"            |
| "La boutique se remplit avec Rebecca."   | "Les récompenses arriveront avec Rebecca." |
| "La zone qui porte"                      | "Zone confortable"                         |

### 3. The application narrating its own work

Progress and connection states are facts about a machine, written as facts. The app does not
describe itself listening, drawing or reading.

| Written like this       | Write this                   |
| ----------------------- | ---------------------------- |
| "On écoute ton rythme"  | "Analyse du rythme"          |
| "On dessine ton profil" | "Construction de ton profil" |
| "On ouvre la ligne"     | "Connexion en cours"         |
| "On relit le débat"     | "Analyse du débat"           |
| "Parle. On écoute."     | "Enregistrement en cours"    |

Bulle stays as a character where Bulle is the subject of a sentence the person reads about the
product ("Bulle écoute.", "ce que Bulle a mesuré"). Bulle is not a narrator of loading states.

### 4. Stacked reassurance

The privacy promise is made once, in the plainest sentence available, in the place it belongs. It
is not restated three ways on one screen: repetition reads as anxiety, not as trust. The reference
sentences are in `fr.reglages.voix` and in `apps/web` under `legal`, and they are the ones a lawyer
reviews.

**And it is made before the thing happens, not after.** The podium carried « Les enregistrements de
la semaine ont été supprimés. Le classement est conservé. » under the three steps. It was true, and
it was the third time a person had read it: the publishing screen says it, Réglages says it, and
both say it before the person speaks, which is when it can still change what they do. On a result
screen the same sentence is a receipt for a decision already taken, in the place where the week is
being celebrated. Gone (2026-09-19, Roch: « We don't need to know that. Like who does that in real
and big apps? »). The rule it gives: a promise belongs where it is still actionable, and a screen
that announces an outcome carries the outcome and nothing else.

### 5. Saying what the screen already says

A sentence written as if it stood alone repeats the line printed under it. A La Ville consigne said
"Raconte avec les trois cartes. Marque une pause avant ta dernière phrase." above the brief that
prints "Place chaque carte dans ton histoire" and "Une seconde de pause avant ta dernière phrase";
another said "Présente-toi en 45 secondes" above "Parle 32 s" at the hardest level. Content is
read with the screen that frames it: a consigne never restates the cards, the final pause, the
words to place, catch or avoid, the plan line, the number of answers to pick, the sort buttons or
the time; and no text promises a duration where the timer can change it. Rebecca's scene creator
carries the same rule (`REGLES_SCENE` in `apps/serveur/src/ville/creer.ts`).

### 6. Explaining the machinery

A footnote that tells the person how the product works, when they did not ask, is the voice
describing itself: "Le duel est privé : le verdict est rendu par l'analyse, sur la grille de
Rebecca." The fact the person needs goes in the label ("Verdict de l'analyse"); the explanation
goes nowhere. The same goes for placeholders: nothing a person reads says the product is
unfinished ("Consigne provisoire, en attente de Rebecca", "en cours de rédaction"). Provisional
content is labelled neutrally and replaced, never announced.

### 7. The page that introduces itself

Found by Roch on the admin grid page, after a pass that had been declared finished (2026-12-06):
under the title, « Ta grille note les prises de l'Arène, les réponses aux duels et la première
prise de chaque nouveau compte. », and on the empty draft « Tu reçois une grille complète, à
corriger avant de la publier. ». The same shape sat on most admin pages and on several app screens.
A page opens on its title and its content, never on a sentence about what the page is for or what
the system does with it. Concretely:

- No intro paragraph under a page title, unless it is an instruction for the work done there
  (« Contacte la personne, puis marque l'échange honoré. »).
- A field's help gives a format or a limit (« Un par ligne. Six au moins. », « 0 : sans limite. »),
  never what the system does with the value (« Un sujet est tiré au sort à chaque partie »).
- A switch has no line saying what switching it off does (« Désactivé, le sujet ne passe jamais
  dans l'Arène »), unless it costs someone else something (a formula's subscribers falling back
  to Gratuit).
- An empty state is one line and its buttons. It never announces what the button will produce,
  and never says twice that something « apparaîtra ici ».
- A dictation prompt says what to say, not how to say it: no « comme tu l'expliquerais à une
  collègue », no « Le reste est gardé ».
- A confirmation keeps one consequence, only if it cannot be undone or reaches other people
  (« La notification déjà reçue reste sur les téléphones. », under « Retirer « … » ? »). The
  question alone is often enough.
- A failure panel says what happened and what is lost; its button says what comes next, and the
  sentence does not say it again. « Un appel a coupé le micro. Cette partie ne compte pas. » over
  « Reprendre », never « …, tu peux la reprendre. » over the same button (2026-12-23, three
  panels of La Ville and « En direct »).
- A « how it works » list is the product describing itself: the face-à-face's « Comment ça se
  passe » in three steps is gone; Rétor's card says « Il défend une thèse. À toi de la
  contredire. » and the button does the rest.

- A field's help never repeats its label (« Récompense qui donne une place » over « La récompense
  de la boutique qui s'échange contre une place »), and a field the form hides is not explained
  (« elle n'a ni coût ni plafond »).
- « Provisoire » is our word for a stand-in we seeded, not Rebecca's. In the admin that state is
  « À relire », the word the scenes already use: a badge on the rows still to read when a list
  mixes them, a count on the home's « À finir », a switch labelled « À relire » in the form. No
  sentence tells her the content is provisional or orders her to replace it (« Ces thèses sont
  provisoires. Remplace-les par les tiennes. », found by Roch on 2026-12-07 after it had been
  approved line by line), and no help line explains the switch.

The test before keeping such a sentence: delete it and look at the page. If the title, the labels
and the buttons still say everything, it goes.

### What this is not

The target is plain, not cold. Verbs in the first person kept from the mockup ("Je me lance", "Je
suis prêt·e"), the tutoiement, the domain vocabulary (une prise, un défi, un acte, le retour) and
the act names ("Les crêtes du rythme", "Sous la brume", which are names, not copy) all stay. A
sentence that is already plain and already says something true does not get rewritten to sound more
corporate.

## Characters speak as characters (2026-10-24)

The games have characters: the viewers who write in the live chat of « En direct », later a jury,
a crowd, a producer in the ear. Their lines are dialogue in a fiction, written the way that
character talks: a viewer types « allô ? » when the air goes dead, « « du coup » x3 💀 » when the
filler words pile up, « mes oreilles 😭 » when the voice shouts. A viewer who wrote like an
interface would kill the game, and the game is what teaches.

So rule 5 (no joke, no slogan) and the tutoiement of the interface do not bind those lines; every
other rule does (no dash, French typography, no exclamation mark the checker would refuse, no
internal vocabulary). They live in `apps/mobile/src/i18n/dialogues.ts`, apart from `fr.ts`, and
`npm run strings` checks them. Everything around them (buttons, the brief, the result, errors) is
interface and stays under every rule of this file. Decided by me while building « En direct »;
Roch was told the same day.

## Vocabulary of the admin space, where English words are the French ones

A word-for-word translation of an English interface word is not French. Two that were got wrong
and are now fixed: a feature that is available is **en ligne**, not "allumé", and one that is not
is **hors ligne**, not "éteint". A switch is not "un interrupteur allumé"; notifications a person
kept are "des notifications actives".

The test is what a French developer or a French product person would say out loud in the room.
Some of those words are borrowed from English ("en ligne" comes from "live", "un bug", "un
build") and that is normal French usage. The mistake is translating the metaphor rather than
using the word.

## The brand mark is a file, never letters

LEQ has a mark: `apps/mobile/assets/marque/`, in three versions (`icone.png` for the app icon and
the browser tab, `sigle-blanc.png` on bleu nuit, `sigle-bleu-nuit.png` on light). It is copied
into `apps/admin/public/marque/` and `apps/web/public/marque/` so every surface carries the same
file.

Writing the name in a heavy font with an orange dot beside it is not the mark. It is close enough
to look intentional and wrong enough to look careless, which is worse than either. Wherever the
brand appears as an image, use the file; `fr.app.nom` stays as its alternative text. The name as
running text inside a sentence ("Ouvre LEQ", "Installer LEQ") is text and stays text.

This was got wrong on the admin sign-in, in both browser tabs and on the mobile welcome screen,
and fixed on 2026-09-12.

## Review the screen, never the string

### A rule about shape can be right in general and wrong in one position

The six door lines of A7 were sent back once for using the wrong shape, rewritten to
"Crée ton compte pour parler dans l'Arène.", and then reversed, because A7 renders its title
unconditionally and a raison replaces only the subtitle. Under "Garde ton profil." that shape
stacks two imperatives ordering the same action, where the line it displaces worked by adding a
fact instead of repeating the instruction. The three database fallbacks kept the imperative,
correctly, because they appear alone with no title above them.

So the same sentence is right in one slot and wrong in another, and no rule in this file settles
it. Before prescribing a shape for a string, look at what renders above and below it: `npm run
ecrans` lists a screen's strings in order, but the ternaries and the conditions live in the
component, and only reading it says which lines actually meet. Prescribing from the key alone is
the same fault as judging it alone, committed one step earlier.

A string is never judged alone. What the person reads is a screen: a title, a subtitle, a
status line and a footnote, and half of them come from the database rather than from `fr.ts`.
The reward card that failed review was four correct sentences: a database subtitle saying the
hour with Rebecca "ne s'achète pas", a status line saying "Ne s'achète pas" under it, and
"Récompense provisoire, en attente de Rebecca." repeated on every card of the list. Each line
passed on its own; the screen was unreadable.

So the review unit is the rendered screen, and three things are checked on it:

1. **The same fact appears once.** A status line and a subtitle do not both say it; a privacy
   promise made on the recording screen is not made again on the map.
2. **A label about the list is said once above the list**, never once per item.
3. **Database content is read with the strings around it.** The seed and the admin write the
   subtitle; `fr.ts` writes the status line; the card is the union, and the union is what is
   reviewed.

Two consequences for how a change ships:

- A change to provisional database content is a **data migration** guarded by
  `provisoire = true`, never only an edit of `supabase/seed.sql`: the seed inserts with
  `on conflict do nothing`, so the hosted rows keep the old wording and the phones show it.
- Nothing is done until it is where a person reads it. The admin and the public pages are on
  Fly (`fly deploy`); the app reaches a phone through a TestFlight build (`eas build`), and there
  is no over-the-air path, so a string change is invisible until the next build.

## Review checklist

Run it on every diff that touches a `fr.ts`.

- [ ] Every new string is in `fr.ts`, none in a component, screen or server template.
- [ ] Tutoiement, no "vous".
- [ ] Buttons are verbs; none is a noun or an adjective ("OK", "Suivant" alone is tolerated only for a pager).
- [ ] Each message says what happened and what comes next; no message is a decoration.
- [ ] Reviewed on the rendered screen, with the database content next to it, not in `fr.ts` alone.
- [ ] No fact stated twice on one screen; no per-item label repeated down a list.
- [ ] Said out loud to the person, it sounds like speech, not like a caption or a manual entry.
- [ ] No sentence that defines the screen's contents, glosses a control, or justifies a rule.
- [ ] No internal vocabulary: no seed, no migration, no server, no chapter of the cahier, no doc path.
- [ ] No aphorism, no slogan, no joke, no exclamation mark unless quoting a person.
- [ ] No contrastive pair: no sentence whose second half only negates the opposite of the first.
- [ ] No loading or connection state written as the application narrating itself.
- [ ] The privacy promise appears once per screen, not restated in three shapes.
- [ ] `npm run strings` passes (it checks the three mechanical tells and the typography).
- [ ] No number attached to a deletion promise.
- [ ] No score presented as a note on the voice.
- [ ] Automatic judgements are labelled automatic; Rebecca is never impersonated.
- [ ] Inclusive dot where a gendered adjective addresses the person.
- [ ] No em dash, no en dash (grep for the two characters before committing).
- [ ] Spacing before ":", "?", "!", ";" and inside « », no-break space before units and "€".
- [ ] Numbers and dates go through `Intl`, not string concatenation.
- [ ] Strings with variables are functions and read well with 0, 1 and many.
- [ ] Fits the mockup layout on an iPhone SE width without truncation (check the longest French form).
- [ ] Matches the mockup wording unless the string is in the correction list below.

## Mockup strings to correct

The mockup is the reference for wording. These are the only intentional departures, each with its reason. Add to this list, never correct silently.

| Screen         | Mockup string                                                                                                                          | Correction                                                                                                                                                                                                                                                                 | Reason                                                                                                                                                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C5             | "Le duel est privé : le verdict est rendu par la coach, sur la grille de Rebecca."                                                     | The verdict card is titled "Verdict de l'analyse". No sentence under the duel.                                                                                                                                                                                             | Cahier chapter 11: the verdict is automatic and the label says so. The 2026-09 correction kept the sentence and only swapped « la coach » for « l'analyse »; a line explaining how the verdict is made is a caption nobody asked for (2026-12-06) |
| A6             | "77 % des gens redoutent de parler en public. Toi, tu viens de le faire."                                                              | Removed. No replacement line.                                                                                                                                                                                                                                              | Unsourced figure; restore only with a source                                                                                                                                                                                                      |
| G3             | "Ton rituel: Le rappel du soir, Tous les soirs · 21 h 30, Modifier" (one toggle)                                                       | Section "Notifications", four rows, each with its own switch: "Rappel quotidien" ("Tous les jours · 21 h 30 · Modifier"), "Série en danger" ("En fin de journée"), "Duels et Arène" ("Réponses, verdicts et classements"), "Annonces de Rebecca" ("Deux par mois au plus") | Cahier chapter 12: four types, each switched off independently. Named the way a phone's settings name them; "Ton rituel" and "Les événements sociaux" were our words (2026-12-06)                                                                 |
| G3             | "Recevoir une copie de mes données" (row, reads as an instant export)                                                                  | Row label kept. On tap, a confirmation: "Ta demande est envoyée. Tu recevras une copie de tes données par e-mail, sous quelques jours."                                                                                                                                    | Cahier chapter 2: handled by hand while volume is low                                                                                                                                                                                             |
| H2, H4         | "25 pts sur 30", "22 / 30"                                                                                                             | If a per-challenge score is shown at all: "Grille de Rebecca · 25 sur 30". Never "note", never attached to the voice.                                                                                                                                                      | Cahier chapters 3 and 4; the decision to show it at all is open (docs/OPEN-INPUTS.md)                                                                                                                                                             |
| E1, E1b        | "Un atelier collectif en direct avec Rebecca chaque mois", "Chaque mois, un atelier collectif en direct avec Rebecca, en petit groupe" | Pending the decision on the cap: either "Une place d'atelier par mois, dans la limite des places" or the line is removed                                                                                                                                                   | Cahier chapter 7: real-cost rewards are capped in quantity                                                                                                                                                                                        |
| E1, E1b        | "Essayer Complet 7 jours"                                                                                                              | Generated from the store offering: `fr.E1.essayer(nbJours)`                                                                                                                                                                                                                | Trial length is defined in the stores, not in the app (plan, decision 10)                                                                                                                                                                         |
| D1             | "Tes cinq voix": Structure, Présence, Clarté, Rythme, Silences                                                                         | Axis names come from `criteres_grille`; the mockup names are placeholders                                                                                                                                                                                                  | Rebecca's grid does not exist yet                                                                                                                                                                                                                 |
| A6, A7, D1, G1 | "Le Conteur" (speaker archetype)                                                                                                       | Not shown until archetypes are decided; A6 shows forces and levers without a title                                                                                                                                                                                         | Archetypes are not in the cahier; input awaited (docs/OPEN-INPUTS.md)                                                                                                                                                                             |
| B3, H6         | "Rebecca te dit, mot pour mot :" above every consigne; "Le texte, choisi par Rebecca"                                                  | "Rebecca te dit :" and "Le texte choisi par Rebecca" when the défi is not `provisoire`; otherwise "La consigne" and "Le texte à lire"                                                                                                                                      | Rule 9: a consigne Rebecca did not write is never quoted as hers. Until 2026-12-06 it read "Consigne provisoire, en attente de Rebecca", which told every person at launch that the product was unfinished                                        |
| H3             | "Tu tiens ta ligne.", "Cinq défis, une voix qui ne lâche plus le fil. Les crêtes sont derrière toi."                                   | The act's own closing lines are content (Rebecca, with the act). Until then the screen shows the act's title and "{n} défis relevés."                                                                                                                                      | The mockup lines are specific to act II and written by nobody yet; "Un acte entier derrière toi." was a slogan (2026-12-06)                                                                                                                       |
| X5             | "c'est le défi le plus contre-intuitif de l'acte"                                                                                      | Kept as is for now, with the défi title interpolated                                                                                                                                                                                                                       | The sentence claims something about the défi that only Rebecca can say; to review with the exercise bank                                                                                                                                          |
| F1             | "« J'ai commencé par les défis du soir. Trois mois après, je parlais à 200 personnes. » Nadia, promotion de juin"                      | Removed                                                                                                                                                                                                                                                                    | A testimonial nobody gave; restore only with a real, consenting person                                                                                                                                                                            |
| F1, B1b        | "Tes points y comptent" / "Tes 1 240 points : 10 % déjà déduits" on Rebecca's individual trainings                                     | "Se réservent chez Rebecca, hors de l'app." without the points claim                                                                                                                                                                                                       | Cahier chapter 9 keeps the one-to-one outside the app; whether points give a discount there is Rebecca's decision (docs/OPEN-INPUTS.md)                                                                                                           |
| D2             | "Les points se gagnent en parlant, et en écoutant les autres jusqu'au bout." and "Avec Complet, l'atelier du mois est compris…"        | "Les points se gagnent en parlant. Sur toutes les formules, Gratuit compris."; the Complet line is not shown                                                                                                                                                               | Votes arrive with the Arena (Phase 7); the workshop entitlement of Complet is an open question (chapter 7 cap)                                                                                                                                    |
| B1b            | "Garder ma place · 1 200 pts" on a workshop card                                                                                       | The card shows "Une place contre tes points : 1 200 pts dans la boutique." and the booking button opens Rebecca's link; the exchange itself happens in D2                                                                                                                  | One place to spend points (the shop) and one to book (Rebecca's link): no second checkout on a card                                                                                                                                               |
| C1, C3, C8     | "voix" for a vote ("31 voix", "62 VOIX SUR 148")                                                                                       | "votes" ("31 votes", "62 votes"). A person with no name is "Anonyme N", so "une voix" is free to mean a human voice again, which is what the vote screen calls its two cards                                                                                               | Rule 15: the mockup used one word for the count and for the person; a vote is the plainer word for what is counted (2026-09-18, Roch)                                                                                                             |
| X2             | "Analyse en cours · environ 20 s"                                                                                                      | Proposed: "Analyse en cours" without the estimate, or a range measured in Phase 3                                                                                                                                                                                          | A fixed number becomes wrong the first time STT is slow; same spirit as rule 7. Proposal, awaiting objection                                                                                                                                      |
| D1b            | "Tes appuis de langage"                                                                                                                | "Tes mots béquilles"                                                                                                                                                                                                                                                       | Rule 15: every other screen (A6, B5, Moi, the duel) calls them mots béquilles; a second name for the same count on one tab (2026-11-12)                                                                                                           |
| D1b            | "Tes mesures, avant et maintenant", with a pace row                                                                                    | "Depuis ta première prise", without the pace row                                                                                                                                                                                                                           | "Avant" did not say before what; the pace is said once on the page, in its own card, with the first take's value under it (2026-11-12)                                                                                                            |

### The plain-French pass of 2026-09-12

Roch read the shipped strings and found that they sounded machine-written rather than like the
French a real consumer app ships. He was right, and the cause was measurable: 36 contrastive pairs
across the three modules, plus the aphorisms and the self-narrating loading states now listed under
"How the text must not sound". Rule 5 already forbade all of it; the strings had drifted from their
own rule.

Every string in `apps/mobile/src/i18n/fr.ts`, `apps/web/src/fr.ts`, `apps/admin/src/fr.ts`, the two
message constants in `packages/domaine`, the provisional content in `supabase/seed.sql` and the
store listing in `docs/STORE.md` was reworded to that standard in one commit. Meaning was preserved
everywhere; the table above still governs what the app is allowed to claim.

**Rebecca needs to see this.** Some of the reworded lines came from the mockup she reviewed, so the
wording she approved has changed even though the meaning has not. Nothing was corrected silently:
the constructions removed are enumerated above with a before and after for each, and the diff of
that commit is the full list.

Three changes went beyond wording and are listed as corrections in their own right:

| Where                   | Was                                               | Now                                                                        | Why                                                                                                    |
| ----------------------- | ------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| X5, `defi.rattrapage`   | "c'est le défi le plus contre-intuitif de l'acte" | "Deux essais sur « … ». Avant le troisième, voici un exercice plus court." | The claim only Rebecca can make is gone, which also closes the open item the table above flagged on X5 |
| Store subtitle          | "Parle mieux, pour de vrai."                      | "Parler en public, chaque jour"                                            | A slogan, and 34 characters against Apple's limit of 30. The replacement is 29                         |
| `sujets_arene` consigne | "Un exemple concret vaut mieux qu'une théorie."   | "Appuie ta position sur un exemple concret."                               | A consigne tells the person what to do; an aphorism does not                                           |

One provisional string was deliberately left as it is: the `texte_a_lire` of `reponds_au_texte`
("On ne convainc personne avec des arguments…") is an assertion the person is asked to read aloud
and then argue with, so it is meant to be written as a provocation. It is `provisoire` and awaits a
real text, ideally a sourced quotation, from Rebecca.

## A string that was deliberately temporary

`prise.detail` ("Détail technique : {{detail}}") printed a raw platform error under the failure
message on the recording and debate screens, to bring the cause of a face-à-face failure back from
Roch's phone. It was removed on 2026-12-06, before the launch: a person reads the failure message
and what to do next, never our diagnostics. The native paths are tested on `/diagnostic` instead.

## Strings with legal weight

No lawyer reads them for now (Roch, 2026-11-27). They are the ones to hand over when one does, and
the ones never to reword casually, because each makes a promise about data:

- A2, the three promises of the onboarding (`accueil.promesse1` to `promesse3`).
- G3, the "Confidentialité" block of Réglages (`reglages.voix.texte`): "Chaque prise est analysée puis effacée. Seuls tes résultats sont conservés. Une prise envoyée dans l'Arène ou en duel reste en ligne jusqu'à la fin du sujet ou du duel." Since 2026-09-18 « la fin du duel » includes `duree_duel_heures` after the verdict, so that each side can hear the other.
- C1 and C5, the publishing sheets of a passage and of a duel take (`retour.corpsArene`, `retour.corpsDuel`).
- The e-mail an invitee without the app receives at the end of a duel (`courrielDuelTermine` in `packages/domaine/src/notifications.ts`).
- The privacy and terms pages in `apps/web` (`legal` in `apps/web/src/fr.ts`), linked from Réglages since 2026-12-06.
