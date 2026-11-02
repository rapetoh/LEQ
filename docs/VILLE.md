# La Ville

The games section, rebuilt as a city (Roch, 2026-11-01). It replaces the « Jeux » library of
[JEUX.md](JEUX.md) and the « Défis » tab: the person has a character, walks a toy town, and each
place is a real situation where speaking decides the outcome. This file is the design reference;
the code follows it and changes to it are dated. The plan Roch approved is the page « Plan de La
Ville » (https://claude.ai/artifact/RyMSyQTKYsyuFTYGRqD4x4); the screens are on the canvas « LEQ
La Ville » (https://claude.ai/artifact/2yMfCNJk57dBsBZ6KW8B2C).

## What stays from JEUX.md

The principles hold, and every mechanic below is checked against them:

- **The voice is the controller, live.** Something on screen answers every phrase; silence is felt.
- **An audience that reacts, with a visible cause.** A judge, a crowd, an investor, a friend. No
  reaction without a reason the person can see (the lesson of « En direct »: random chat is fake).
- **Short, lost with a reason, retried at once.** A loss names the moment and the cause; « Rejouer »
  is one tap.
- **Goals and counts, never a mark on the voice** (STRINGS rule 8).
- **Characters speak as characters**: their lines are fiction, in `dialogues.ts` or in the
  database, under every typography rule.

What changes: the three games become places in one city, the audience is drawn in 3D, and the
judgement of what was said is made by a model reading each finished phrase, not by keywords.

## The city at launch

Twelve places and the phone. Each place has a host, one or more activities, and maps to one of
the four onboarding contexts (`reponses_accueil.contexte`), which decides what opens first.

| Place (`lieux.cle`) | Host                | Context   | Activities (mechanic)                                                                                                                     |
| ------------------- | ------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `tribunal`          | Rétor, le président | public    | Le dossier (choisir) then Plaider (plaider); Juger (juger); Le témoin (observer then repondre)                                            |
| `mairie`            | le maire, Mme Roux  | public    | Le conseil de quartier (plaider); Le meeting (tenir); La conférence de presse (repondre); Le débat (debattre); Le programme (choisir)     |
| `radio`             | Sam                 | public    | Le flash (dire); La chronique (improviser); L'interview (dialoguer); L'invité de la matinale (repondre); Le montage (reperer)             |
| `incubateur`        | Mme Diallo          | travail   | L'accroche (choisir); Le pitch d'ascenseur (improviser); Le pitch (plaider); Les questions qui fâchent (repondre); Le Demo Day (plaider)  |
| `bureau`            | Karim               | travail   | L'entretien d'embauche (repondre); La réunion du lundi (plaider); Demander une augmentation (plaider); Le recadrage, Dire non (dialoguer) |
| `fac`               | Pr. Okafor          | etudes    | L'exposé (improviser); Explique-le simplement (improviser); La soutenance (repondre); Le plan (ordonner); Le bon exemple (choisir)        |
| `theatre`           | Léa                 | public    | Le sujet surprise (improviser); Les mots imposés (raconter); La fable (dire); Les béquilles (reperer)                                     |
| `cafe`              | Inès                | quotidien | La conversation (dialoguer); Raconte (raconter)                                                                                           |
| `marche`            | Mamadou             | quotidien | La criée (tenir); Marchander (dialoguer); Le bon argument (choisir)                                                                       |
| `salle_des_fetes`   | Inès, Karim         | quotidien | Le toast, Le discours du témoin (raconter); Le plan du discours (ordonner)                                                                |
| `parc`              | the passers-by      | public    | La caisse en bois (tenir)                                                                                                                 |
| `chez_toi`          | the mirror          | quotidien | L'échauffement (echauffer); Parle-moi de toi (improviser)                                                                                 |
| the phone           | whoever calls       | quotidien | L'appel (dialoguer); Le rappel du recruteur (repondre)                                                                                    |

45 activities, 36 spoken and 9 silent. Five careers run five ranks each: lawyer (tribunal),
elected official (mairie), founder (incubateur), radio voice (radio), office (bureau). The other
places are life, not careers.

## The model: mechanic, activity, scenario

- A **mechanic** is code in the app: how a step is played, what is listened to, how it is won.
  Thirteen at launch. A new mechanic needs a build (App Store rule 2.5.2 forbids downloading new
  features), and nothing else does.
- An **activity** is a mechanic in a place, with its host and its name: « Plaider » at the
  tribunal. Data (`activites`).
- A **scenario** is one situation of an activity: « L'affaire du coq ». Data (`scenarios`), in
  the shape its mechanics read. A scenario is a sequence of **steps**, each played by one
  mechanic: the dossier is a `choisir` step and the plea a `plaider` step of the same scenario.
  Most scenarios have one step. This is what lets Rebecca compose new games without a build.

Every scenario is playable at four **ranks** (1 to 4). A rank changes the step's parameters (time,
number of pieces or questions, objection strength, the audience's patience), never its content,
so one written situation serves the whole career. Rank parameters live in the mechanic's code,
with per-scenario overrides.

## The thirteen mechanics

What each listens to, what the audience shows, and how it is won. Live signals are the ones
measured on 2026-10-24 (JEUX.md): silence and its length, loudness, pitch movement, Apple's words
(0.1 to 0.2 s), rate. « euh » per phrase comes from Whisper and is used after the step, not live.
**What was said** (a piece of evidence, an expected element, an answer to the point) is judged by
a model reading each finished phrase (`/ville/phrase`, below), measured at 30 out of 30 pleas on
2026-11-01 against 13 out of 30 for keyword matching.

### Spoken

| Mechanic     | The person                                          | Live signals                                                      | The audience shows                  | Won when                                                                       |
| ------------ | --------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------ |
| `plaider`    | argues a case with pieces, answers an objection     | pieces cited (phrase judge), silences, objection reply time       | the scales tilt, the judge writes   | the decisive pieces are cited, the objection is answered, the scales lean over |
| `repondre`   | answers questions one at a time                     | time to start, expected elements (phrase judge), length, silences | the asker nods, frowns, writes      | enough answers carry their expected element, none started after 5 s            |
| `tenir`      | holds a crowd on a subject                          | continuity, silences, loudness, pitch movement, filler words      | passers-by stop, gather, leave      | the crowd at the end reaches the goal                                          |
| `dialoguer`  | reaches a goal in a conversation with a character   | the turn's transcript (phrase judge), turn length                 | the character's face and answers    | the goal is reached within the turns                                           |
| `dire`       | delivers a written text                             | words in order (prompter), pauses at the marks, rate, loudness    | the prompter, the on-air light      | the text is read to the end with its pauses, in the time                       |
| `improviser` | speaks on a drawn subject after a short preparation | silences, connectors, banned words, duration                      | the audience leans in or looks away | the time is held with the structure asked                                      |
| `raconter`   | tells a story that uses drawn cards                 | cards used (phrase judge), silences, the pause before the end     | the cards light up, the room laughs | every card is used and the ending is landed                                    |
| `debattre`   | debates a character turn by turn                    | each turn answers the last point (phrase judge), turn time        | the room's balance between the two  | the analysis gives the debate to the person                                    |
| `echauffer`  | warms up the voice                                  | words recognised, held sound, loudness steps, pitch range         | the mirror                          | each drill reaches its mark                                                    |

### Silent (about one step in five)

| Mechanic   | The person                                       | Won when                    |
| ---------- | ------------------------------------------------ | --------------------------- |
| `choisir`  | picks the right options (pieces, an opening)     | the picks are right         |
| `juger`    | reads two pleas, finds what does not hold        | the weak argument is found  |
| `ordonner` | puts the parts of a speech in order              | under the error limit       |
| `reperer`  | listens to a recording and taps each filler word | enough are caught in time   |
| `observer` | looks at a scene before being asked about it     | (a preparation, not judged) |

`observer` prepares a spoken step (« Le témoin ») and is never played alone. `juger` ends, in its
full form, with the decision said aloud (a `repondre` step of one question).

### One judgement, two uses

The reactions on screen and the verdict come from the same reading. Each finished phrase (the
recogniser's final segment, or a 1.2 s silence) goes to `/ville/phrase` with the step's targets;
the answer moves the audience about a second after the phrase, which reads as the audience
reacting, and the verdict is computed on the phone from the same answers plus the live signals.
So the screen can never show one thing and the verdict say another (Roch's point 3 of 2026-11-01).
Without network the step plays on the voice alone, says so, and the verdict waits for the phrases
to be read when the network returns; nothing is guessed from keywords.

## The 3D city

`packages/ville` holds the whole world as code: the kit (rounded boxes, cylinders, materials), the
characters (`personnage(o)`, with walk, talk, expressions, gestures), the twelve buildings and a
settings-built shop (`lieuKit`), the interiors, and the runtime that draws them. three.js r0.180.

- **On the phone it runs in a web view** (react-native-webview, WKWebView), loaded from one HTML
  page bundled by esbuild. Measured on Roch's iPhone 15 on 2026-11-01: the city built for the phone
  draws 57 images per second (p95 21 ms); drawn through expo-gl it peaked at 30 with 1 GB of
  memory. Built for the phone means: one rounded segment per box corner and ten-sided circles,
  building shadows drawn once (`shadowMap.autoUpdate = false`), a round shadow under each walker,
  pixel ratio 2, static meshes merged by material.
- **In the admin the same code runs in the browser**, so what Rebecca previews is what phones draw.
- The page and the app talk through messages (`packages/ville/src/protocole.ts`): the app sends
  the scene, the actors' moves and the labels (every label a person reads comes from `fr.ts` or
  the database, never from the page), the page sends taps, arrivals and readiness.

## Data

The tables are in [DATA-MODEL.md](DATA-MODEL.md) under « La Ville ». In short: `lieux`,
`personnages`, `activites`, `scenarios` (content per mechanic, validated by `ScenarioSchema` in
`@leq/domaine`), `parties` (one per play, the ledger every progress figure is replayed from), and
the profile's character. Points go through `mouvements_points` with motif `ville`.

- **Points**: `points_par_partie_ville` (25, Rebecca's rate) for the first win of a scenario at a
  rank. Replaying an easy scenario pays nothing; the daily case pays like a first win.
- **Rank and reputation**: per career, replayed from won parties, never stored as a counter.
- **Friendship**: per character, the scenes won with them; it opens the scenes that need it.
- **The streak**: a played spoken step counts for the day, like a take (chapter 6).
- **Opening the places**: `lieux.ouverture`, a rule per place (always, after n wins, after a rank
  in a career). The place of the person's onboarding context is open from the start. The rules
  are Rebecca's (they are her path rules); the defaults are mine and marked provisional.

## Content that keeps coming

1. Ranks: every scenario at four ranks.
2. The daily case: one unplayed public scene of an open place, the same all day (`ma_ville()`).
   A nightly generator of new scenes was planned and is not built (2026-11-01, OPEN-INPUTS): 214
   scenes last months, and new ones come from Rebecca's creator.
3. « Ton vrai rendez-vous »: the person describes a real upcoming moment, the server writes a
   private scenario in the right place and mechanic. Never published to anyone else.
4. Rebecca's creator (below).
5. A weekly event, a district each season, the Arène.

## Rebecca's creator

Admin page « Créer » (`/ville/creer`), the dictation flow every authoring page has: she speaks or
writes, the assistant (`/admin-api/assistant/scene`) drafts a scenario in the schema of its
mechanics, a second model rereads it against STRINGS.md and the place's facts, she sees the place
in 3D and the phone screens, plays it with her microphone, corrects by voice, and publishes. A new
place is a scenario whose `lieu` does not exist yet: the draft carries its `lieuKit` settings and a
free lot. What no mechanic can express is said in plain words and kept as a request for a build.

Built on 2026-11-01 (admin, group « La Ville »): « Créer une scène » drafts by voice or text with
an optional activity, shows the draft read step by step beside its decor in 3D (the page of
`packages/ville` in an iframe), takes corrections by voice, and publishes (`origine` `rebecca`).
The server operation is `scene` (`apps/serveur/src/ville/creer.ts`): gpt-4.1 drafts in JSON, the
contract (`ScenarioSchema`, the cast, the places and views of `PLACES_DECORS`, the pieces an
objection names, the lengths, no dash) sends it back once, and gpt-5.5 rereads it like a défi's
game. « Scènes », « Lieux » and « Personnages » edit the texts, the opening rules and the voices;
a character's dialog shows its portrait. Not built yet: playing the draft with the microphone, the
phone screens beside it, and a new place drawn from `lieuKit`.

## Failure states

Every one is a screen, written from the person's side:

| State                     | What happens                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| First minute              | The character editor; the microphone, already granted at onboarding, is asked again only if it was refused |
| Lost                      | The moments that cost, with time and cause; one thing to change; « Rejouer »                               |
| Microphone refused        | Spoken steps show the way to Settings; silent ones stay open                                               |
| No network                | The step plays on the voice; the verdict waits and says so; it arrives when the network does               |
| Noisy room                | Measured in the second before the start; offered a silent activity or to go on                             |
| A call, the app sent away | The step stops, nothing is counted, « Reprendre » starts it again                                          |
| Nothing heard             | Not counted, with the microphone check                                                                     |
| The 3D page fails to load | The place list without the map, same actions                                                               |

## Order of work

Done when Roch and Rebecca have played the whole city on a phone (Roch, 2026-11-01: « do what is
necessary for the final goal to be fulfilled exactly »). Internal TestFlight builds along the way.

1. `packages/ville`: the world, built for the phone, the page and its protocol.
2. Data: migration, schemas, provisional content.
3. Server: `/ville/phrase`, `/ville/replique`, `/ville/rendez-vous`, the voices of the lines.
4. App: the tab, the map, the places, the thirteen mechanics, results, failure states.
5. Admin: Créer, Scènes, Lieux, Personnages.
6. Content: every activity's scenarios, reviewed on the rendered screen.
