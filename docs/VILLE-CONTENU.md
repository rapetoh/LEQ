# Writing La Ville's scenarios

How a scenario is written, whoever writes it: me for the provisional bank, the server for the
daily case and « Ton vrai rendez-vous », Rebecca's assistant for a draft she corrects. The shape
is `ScenarioSchema` in `packages/domaine/src/ville.ts`; the screens that show each field are in
[VILLE.md](VILLE.md). Source files live in `supabase/contenu/ville/`, one JSON file per place,
and `node supabase/contenu/ville/generer.mjs` validates them and writes the data migration.

## What makes a scenario good

1. **A real situation with stakes.** Someone wants something from the person, or the person
   wants something from someone. The person can picture it from their own life or a life they
   would like. No abstract exercise dressed as a scene.
2. **Winnable by speaking well, losable for a reason the person sees.** Every way to lose is a
   cause the screen showed (a piece not cited, a question left without its point, a silence too
   long, the crowd leaving). The result names it with its time.
3. **True.** Law, numbers, institutions and customs are right for France. A civil case is heard
   by a single judge (tribunal judiciaire, chambre de proximité under 10 000 €); a jury exists
   only at the cour d'assises, six jurors at first instance. A rent deposit is returned within
   one month of the move-out when the place is as it was, two months otherwise (loi du 6 juillet
   1989, art. 22). A noise that predates the neighbours' arrival and has not worsened is not a
   fault (Code civil art. 1253, 2024). When unsure of a rule, write a situation that does not
   depend on it.
4. **Varied people.** First names and situations from the whole of France and the francophone
   world, ages from students to retirees, without clichés.
5. **Short on the screen.** The person reads it on a phone before speaking.

## Field lengths (characters)

| Field                                     | Max | Read where                                                                                                 |
| ----------------------------------------- | --- | ---------------------------------------------------------------------------------------------------------- |
| `titre`                                   | 40  | the list of scenarios, the result                                                                          |
| `accroche`                                | 90  | the scenario's card                                                                                        |
| `situation`                               | 280 | before playing, under the decor                                                                            |
| `consigne`                                | 110 | above the microphone while playing                                                                         |
| piece `titre`                             | 28  | the dossier's cards                                                                                        |
| piece `fait`                              | 90  | the dossier's cards                                                                                        |
| piece `explication`, option `explication` | 140 | the result                                                                                                 |
| objection `texte`, a character's line     | 160 | a speech bubble                                                                                            |
| question `texte`                          | 120 | a speech bubble                                                                                            |
| an expected element's `description`       | 100 | never shown: read by the judge of phrases                                                                  |
| `objectif` (dialoguer)                    | 80  | above the conversation                                                                                     |
| `coulisses`, `reussite` (dialoguer)       | 600 | never shown: read by the character model                                                                   |
| `conseil`                                 | 120 | the result, when the written retour has no levier (2026-11-12: the levier now says it, from what was said) |
| `dire.texte`                              | 900 | the prompter, one line at a time; a written text stays near 700, a quoted one (a fable) may run to 900     |
| a `couper` segment's `pourquoi`           | 120 | the reveal of « Va à l'essentiel » and the result, under the piece it explains                             |

## The writing rules

Everything the person reads follows [STRINGS.md](STRINGS.md): tutoiement for the interface (the
`situation`, `consigne`, `objectif`, `conseil`, `explication` address the person as « tu »), no
dash of any kind, French typography (the generator inserts the no-break spaces), no sentence that
states a fact and then negates its opposite, no slogan, no exclamation mark outside a character's
line, no internal vocabulary.

**Characters speak as characters.** Their lines (`ouverture`, an objection's `texte`, a
question's `texte`, a plea's `texte`) are fiction: a judge says « vous » to a lawyer, a friend says
« tu », Rétor can say « Objection ! ». They stay in their voice and never explain the game.

**The consigne is an instruction, not a description.** « Défends Mme Fontaine. Cite ce qui
prouve que Fernand était là avant. » Never « Dans cette scène, tu vas… ».

## The cast and where people stand

Characters are referred to by key (`supabase/contenu/ville/personnages.json`). A decor names its
places; the person is always `toi` in the distribution.

| Decor             | Places                                                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `tribunal`        | president, greffiere, adverse, partie_adverse, barre, barre_face, client, client_debout, public; jure1..6 with `options.jury` |
| `cafe`            | table, serveuse, voisine, trottoir                                                                                            |
| `chez_toi`        | miroir, bureau, canape                                                                                                        |
| `parc`            | orateur (and a crowd)                                                                                                         |
| `marche`          | vendeur, client (and a crowd)                                                                                                 |
| `meeting`         | orateur (and a crowd)                                                                                                         |
| `bureau`          | presentateur, manager, collegue1..3, candidat, recruteur                                                                      |
| `incubateur`      | orateur, investisseur1..3, public1..6                                                                                         |
| `radio`           | animateur, invite, realisateur                                                                                                |
| `theatre`         | scene, metteuse, spectateur1..14                                                                                              |
| `mairie`          | orateur, maire, elu1, elu2, opposante, habitant1..8 (journaliste1..6 with `options.presse`)                                   |
| `fac`             | orateur, jury1..3, etudiant1..12                                                                                              |
| `salle_des_fetes` | orateur, honneur1, honneur2, invite1..10                                                                                      |
| `telephone`       | appelant                                                                                                                      |
| `gare`            | micro, guichet, client, voyageur1..8                                                                                          |
| `bibliotheque`    | lecteur, bibliothecaire, enfant1..8, adulte1..4                                                                               |
| `studio_tv`       | invite, presentatrice, chroniqueur, public1..8                                                                                |
| `banque`          | client, conseiller, directrice                                                                                                |
| `ecole`           | tableau, maitresse, parent, eleve1..12                                                                                        |
| `restaurant`      | convive, face, voisin_gauche, voisin_droite, serveur, patron, client1..6                                                      |
| `vestiaire`       | coach, capitaine, joueur1..10 (and a crowd: the players gathering)                                                            |
| `auditorium`      | orateur, moderatrice, public1..16                                                                                             |
| `cabinet`         | medecin, patient, accompagnant                                                                                                |
| `musee`           | guide, gardien, visiteur1..8                                                                                                  |

## Each mechanic, written well

- **plaider**: four to six pieces. Two decisive, one or two useful, one weak that tempts (it moves
  people but proves nothing), and the other side's piece when there is one. The objection names
  the other side's best point and is answered by a decisive piece. `decision` is the judge's
  sentence either way, one line.
- **repondre**: three to five questions, the kind a real asker asks, each with one to three
  expected elements described precisely enough for a judge to recognise them in other words.
  One question may be a trap (asked to make the person contradict themselves). `minimum` is
  usually all but one.
- **tenir**: a subject one can talk about for a minute with no preparation, close to the place
  (the market sells, the park argues for something light and civic). Two or three words to place
  at higher stakes.
- **dialoguer**: an `objectif` the person can reach in four or five exchanges by listening,
  asking, proposing; `coulisses` say what the character wants, fears, and what makes them give way
  (a precise argument, a concession, being heard), and what makes them close up (aggression,
  vagueness, flattery). `reussite` is a test a reader could apply to the transcript.
- **dire**: a text written to be said aloud, 60 to 120 words, with « / » at each breath. Public
  domain texts (La Fontaine, Rostand, Hugo) are quoted exactly; a news bulletin is invented and
  says so by its content (a fictional town, a fictional festival).
- **improviser**: subjects one can hold for the time asked without knowledge (« Pourquoi les
  escaliers », « Ce qu'on apprend en perdant »). For « Explique-le simplement », `interdits` lists
  the jargon of the concept and `attendu` the two or three ideas a ten-year-old must take away.
- **raconter**: two or three cards with five options each, that make a story possible in every
  combination.
- **debattre**: a thesis that can be argued both ways in a town, the person's side, three turns.
- **choisir, juger, ordonner, reperer**: the right answer is right for a reason the explanation
  states in one sentence; the wrong ones are tempting, never absurd.
- **observer then repondre** (« Le témoin »): details that a person can see in fifteen seconds of
  a decor, then questions about them.

### The silent half (2026-11-05)

Half of the city is played without speaking (Roch, 2026-11-05). These train what a speaker does
before and around speaking: cutting, choosing a tone, reading a room, structuring, remembering.
Each is short (under two minutes), and its explanation teaches one thing in one sentence.

- **couper** (« Va à l'essentiel »): one to three passages, each cut into 6 to 16 segments in
  reading order, so the passage reads correctly whatever is removed. Superfluous segments are the
  real habits: filler (« en fait », « du coup »), hedges (« un petit peu », « je pense que peut-être »),
  repetitions of what was just said, throat-clearing openings (« Alors, euh, pour commencer, je
  voulais juste vous dire que »), apologies that weaken. About a third of the segments are
  superfluous. A useful segment is never cut by a careful reader; `explication` names the habit.
  Every superfluous segment carries a `pourquoi` (2026-11-24): why that very piece can go, said to
  the person in one sentence about this passage, never a general rule. « « Je pense » fait douter
  de ton miel. », « « Du lundi au vendredi » disait déjà que le week-end est fermé. Le redire
  allonge l'attente. » A needed segment has none. The generator refuses a bank scene that misses
  one; the scene creator sends a draft back once to add it.
- **reflexe** (« Du tac au tac »): six to ten cards. `situation` is what just happened or what was
  said, in one line the person reads in two seconds; `bonne` and `mauvaise` are both plausible,
  under 90 characters each, and the difference teaches something (keep the floor, answer the
  real question, do not apologise, turn a trap around). `minimum` is about two thirds. A card's
  time grows with what there is to read on it (`secondesCarte`), so a longer card is never
  unfair, only slower.
- **ecouter_ton** (« Le ton juste »): one to three rounds. The same `phrase` (one or two
  sentences, under 160 characters) is said by a character in two to four `ton`s that a listener
  tells apart at once: an instruction to the voice model, in French, precise about pace, energy,
  warmth and pauses (« Voix posée et chaleureuse, débit lent, une courte pause avant le chiffre »).
  The `question` names a goal (« Laquelle rassure le quai ? »); exactly one version is `juste`.
- **lire_salle** (« Lis la salle »): one to three rounds in a decor with an audience. `public`
  gives each listener a place of the decor, an `expression` (neutre, joie, doute, ennui, colere)
  and a `geste` (aucun, main_levee, detourne, tete_baissee, bras_croises). Most of the room is
  attentive (neutre or joie); one to three listeners carry the signal the `question` asks about
  (« Qui décroche ? »: ennui with tete_baissee or detourne; « Qui n'est pas convaincu ? »: doute
  with bras_croises; « Qui veut intervenir ? »: main_levee). `cibles` are exactly those places.
  `ensuite` asks what to do about it, with options like `choisir`.
- **pauses** (« Place les pauses »): a text of 40 to 90 words written to be said, with « / » at each
  breath a good speaker takes (after an opening, before a figure, before the punchline), four to
  eight marks. The person sees the text without them and taps between words.
- **memoire** (« Sans notes »): a plan of four to six points, each under 80 characters, in an order
  that makes sense to remember (a story, a logic), plus two or three `leurres` that sound like
  they could belong but were not in the plan.
- **tri** (« Trie les idées »): two to four `categories` and six to ten `elements`; each element
  belongs to one category for a reason a careful person agrees with, given in `explication` when
  it is not obvious.

## Ranks

A scenario is written once and played at four ranks; the code shortens the time, lowers the
patience and brings the objection sooner. Do not write rank variants.
