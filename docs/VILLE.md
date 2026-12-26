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

## The city

Twenty-two places and the phone. Each place has a host, activities, and maps to one of the four
onboarding contexts (`reponses_accueil.contexte`); one place per context is its door
(`lieux.porte`: the park, the market, the office, the university), open from the start for whoever
gave that context. Since 2026-11-24 a new person starts with home, the café and the phone plus
their door, and every other place opens with their wins, one at a time (the « Opens » column below
is the first wave's, replaced by `20261124130000`). The first
twelve and the phone opened on 2026-11-02; the station, the restaurant, the library, the school,
the doctor's, the bank, the museum, the stadium, the TV studio and the auditorium joined on
2026-11-05, when Roch found the city too small.

| Place (`lieux.cle`) | Host            | Context   | Opens   | Activities (mechanic)                                                                                                                                                                                     |
| ------------------- | --------------- | --------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tribunal`          | Maître Rétor    | public    | open    | Plaider (plaider); Juger (juger); Le témoin (repondre); Du tac au tac (reflexe); Lis le jury (lire_salle)                                                                                                 |
| `cafe`              | Inès            | quotidien | open    | La conversation (dialoguer); Raconte (raconter); Du tac au tac (reflexe); Le mot juste (choisir)                                                                                                          |
| `chez_toi`          | the mirror      | quotidien | open    | L'échauffement (echauffer); Parle-moi de toi (improviser); Sans notes (memoire); Le mot juste (choisir)                                                                                                   |
| `parc`              | the passers-by  | public    | open    | La caisse en bois (tenir); Du tac au tac (reflexe)                                                                                                                                                        |
| `telephone`         | whoever calls   | quotidien | open    | L'appel (dialoguer); Le rappel du recruteur (repondre); Le ton juste (ecouter_ton); Va à l'essentiel (couper)                                                                                             |
| `marche`            | Mamadou         | quotidien | 1 win   | La criée (tenir); Marchander (dialoguer); Le bon argument (choisir); Le ton juste (ecouter_ton); Va à l'essentiel (couper)                                                                                |
| `salle_des_fetes`   | Inès            | quotidien | 2 wins  | Le toast (raconter); Le discours du témoin (raconter); Le plan du discours (ordonner); Sans notes (memoire); Place les pauses (pauses)                                                                    |
| `theatre`           | Léa             | public    | 3 wins  | Le sujet surprise (improviser); Les mots imposés (raconter); La fable (dire); Les béquilles (reperer); Le ton juste (ecouter_ton); Lis la salle (lire_salle)                                              |
| `radio`             | Sam             | public    | 3 wins  | Le flash (dire); La chronique (improviser); L'interview (dialoguer); L'invité de la matinale (repondre); Le montage (reperer); Place les pauses (pauses); Le ton juste (ecouter_ton)                      |
| `bureau`            | Karim           | travail   | 4 wins  | L'entretien d'embauche (repondre); La réunion du lundi (plaider); Demander une augmentation (plaider); Le recadrage (dialoguer); Dire non (dialoguer); Va à l'essentiel (couper); Du tac au tac (reflexe) |
| `fac`               | Pr. Okafor      | etudes    | 4 wins  | L'exposé (improviser); Explique-le simplement (improviser); La soutenance (repondre); Le plan (ordonner); Le bon exemple (choisir); Sans notes (memoire); Trie les idées (tri)                            |
| `incubateur`        | Aïssatou Diallo | travail   | 6 wins  | L'accroche (choisir); Le pitch d'ascenseur (improviser); Le pitch (plaider); Les questions qui fâchent (repondre); Le Demo Day (plaider); Range ton pitch (tri); Lis les investisseurs (lire_salle)       |
| `mairie`            | M. le maire     | public    | 8 wins  | Le conseil de quartier (plaider); Le meeting (tenir); La conférence de presse (repondre); Le débat (debattre); Le programme (choisir); Va à l'essentiel (couper); Le ton juste (ecouter_ton)              |
| `gare`              | Mme Aubry       | quotidien | open    | L'annonce (dire); Le voyageur pressé (dialoguer); Va à l'essentiel (couper); Le ton juste (ecouter_ton)                                                                                                   |
| `restaurant`        | M. Rossi        | quotidien | 2 wins  | La réclamation (dialoguer); Le dîner d'affaires (repondre); Du tac au tac (reflexe); Lis la table (lire_salle)                                                                                            |
| `bibliotheque`      | M. Morin        | etudes    | 2 wins  | L'heure du conte (raconter); Le coup de cœur (improviser); Sans notes (memoire); Place les pauses (pauses); L'essentiel d'un livre (tri)                                                                  |
| `ecole`             | Mme Roussel     | etudes    | 3 wins  | Explique aux enfants (improviser); La réunion parents-profs (dialoguer); Le mot juste (choisir); Le ton juste (ecouter_ton)                                                                               |
| `cabinet`           | Dr Kaplan       | quotidien | 3 wins  | Explique simplement (improviser); Les symptômes (repondre); Va à l'essentiel (couper); Le mot juste (choisir)                                                                                             |
| `banque`            | Mme Carvalho    | travail   | 5 wins  | Le prêt (plaider); Les frais (dialoguer); Trie ton dossier (tri); Le mot juste (choisir)                                                                                                                  |
| `musee`             | M. Lenoir       | public    | 5 wins  | La visite guidée (raconter); L'œuvre en une minute (improviser); Sans notes (memoire); Trie les détails (tri)                                                                                             |
| `stade`             | Fanta Diaby     | public    | 6 wins  | La mi-temps (tenir); Le mot du capitaine (raconter); Le ton juste (ecouter_ton); Trie les mots (tri)                                                                                                      |
| `studio_tv`         | Clara Delmas    | public    | 7 wins  | Le plateau (repondre); Le débat télévisé (debattre); Du tac au tac (reflexe); Lis le plateau (lire_salle)                                                                                                 |
| `auditorium`        | Mme Fournier    | travail   | 10 wins | La conférence (improviser); Les questions de la salle (repondre); Lis la salle (lire_salle); Sans notes (memoire); Place les pauses (pauses)                                                              |

112 activities, 56 spoken and 56 silent: half the city is played without a word (Roch,
2026-11-05), so it is playable on a bus, at night, or by someone not ready to speak yet. Five
careers run five ranks each: lawyer (tribunal), elected official (mairie), founder (incubateur),
radio voice (radio), office (bureau). The other places are life, not careers.

## The model: mechanic, activity, scenario

- A **mechanic** is code in the app: how a step is played, what is listened to, how it is won.
  Twenty-one (fourteen at launch, seven silent ones on 2026-11-05). A new mechanic needs a build (App Store rule 2.5.2 forbids downloading new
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

### What a rank changes (2026-11-24)

Rebecca played at Facile on 2026-11-13 and won 6 of 19: a reading the prompter never followed, a
quiet voice that lost the crowd while it spoke, « Réponse trop courte » on answers that made their
point, seven seconds to read a card of 155 characters, taps one second late on every filler. The
rule since: **Facile is won on a first try by someone who gets the gist; Expert stays as
demanding as it was.** `ecouter_ton` and `lire_salle` were reworked apart the same day (below,
« Le ton juste and Lis la salle »). Everything below is a pure function of `packages/domaine/src/villeRegles.ts`, tested on
reconstructions of her plays (`villeRang.test.ts`).

Two rules every game with a count shares: a step's own `max_erreurs` and `minimum` are its Moyen
and Difficile; **Facile forgives one mistake more** and asks one right answer fewer, never under
half right; **Expert forgives one fewer** (never under zero) and asks one more (never over the
total). `erreursAuRang`, `minimumAuRang`.

| Mechanic                              | Facile                                                                                                                                                | Moyen                             | Difficile                    | Expert                                       |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ---------------------------- | -------------------------------------------- |
| `repondre`                            | start within 7 s, 2 s of voice is long enough, one answer fewer                                                                                       | 6 s, 3 s                          | 5 s, 4 s (as before)         | 4 s, 4 s, one answer more                    |
| `tenir`                               | a quiet voice holds the crowd, band from -44 dB, a pause to think free, long silence half price                                                       | band from -41 dB, smaller costs   | as before                    | as before (silence and fillers cost 1.5×)    |
| `dire`                                | 80 % of the text, 40 % off the time aimed at, a third of the pauses                                                                                   | 90 %, 30 %, half                  | 95 %, 25 %, half (as before) | 95 %, 20 %, two thirds, a faster aim         |
| `echauffer`                           | half the drills; twister at 60 % heard, last two words may be lost; held sound 70 % with 1 s breaks; steps of 1.5 dB; siren over 7 semitones          | 70 %, 85 %, 2 dB, 8               | as before                    | all drills, twister 85 %, siren 12 semitones |
| `choisir`                             | one right pick fewer, never under half                                                                                                                | the step's own                    | the step's own               | one more                                     |
| `juger`                               | a second try, the first wrong pick explained                                                                                                          | one try                           | one try                      | one try                                      |
| `ordonner`, `tri`, `couper`, `pauses` | one mistake more (`couper`: at least half the superfluous pieces found; `pauses`: half the marks)                                                     | the step's own                    | the step's own               | one fewer; `pauses` to the word              |
| `reperer`                             | a tap 0.6 s before to 2 s after the filler counts, three quarters of the fillers in extra taps                                                        | -0.4 to +1.6 s                    | -0.2 to +1.2 s (as before)   | -0.2 to +1 s, a third in extra taps          |
| `memoire`                             | two wrong taps                                                                                                                                        | one                               | none                         | none                                         |
| `reflexe`                             | each card gets 2.5 s and a second per 15 characters of its text, at least the step's seconds; the difficulty then shortens it (`REGLAGES_RANG.duree`) |                                   |                              |                                              |
| `ecouter_ton`                         | two versions: the right one and the one whose register is furthest from it (`versionsJouees`)                                                         | three                             | all                          | all                                          |
| `lire_salle`                          | an icon over every face that is not neutral, from the start (`signesVisibles`)                                                                        | the icons after a first wrong tap | none                         | none                                         |

`couper` also says, at Facile and Moyen, how many pieces there are to cut. A `reflexe` card keeps
its reason on screen after a wrong answer or a timeout until the person moves on, and its right
answer sits first or second at random for each play (it strictly alternated). The options of
`choisir` and `juger` show in an order drawn for each play (`ordreAuHasard`): the bank wrote the
right one first in 88 rounds of 128. So do the versions of `ecouter_ton` (right first in 20 rounds of 86) and the moves of `lire_salle` after the room is read (right first in 59 of 64), with the same
helper and a seed per play. Expert `reflexe` is easier than before on long cards, by
decision: four seconds for 155 characters could not be read, at any level.

### « Le ton juste » and « Lis la salle » (2026-11-24)

Rebecca, 2026-11-13: « les voix se ressemblaient beaucoup, j'ai beaucoup perdu » (0 of 2), and
« très intéressant mais pas assez intuitif… on ne voit pas suffisamment les visages ».

**Le ton juste: the versions of a round are measured apart.** Every version carries a `registre`,
the shape of the voice its take must reach: `vif` (the pitch moves a lot: shouted, excited,
mocking, a question that rises), `pose` (calm and slow), `plat` (level: monotone, tired, dry and
rushed, hesitant, whispered). A register is a shape, never a feeling; the feeling stays in `ton`.
The server says the line with the actor's direction and the register's, measures the take with the
pitch tracker that measures a person's takes (Praat through `prosodie/extraire.py`, on the same
Fly image), and says it again when it misses, three takes at most within 16 s, the closest one
kept (`apps/serveur/src/ville/registres.ts`). Targets, calibrated on 68 real takes: `plat` under
6 semitones of pitch range (P5 to P95), `vif` from 11, `pose` 6 to 11 and at most 3.4 syllables a
second, pauses included. The voice store key became `jeu3|voice|register|ton|text`, so every take
made before is made again. A phone that does not send the register gets it from the scenarios.

Measured on twelve rounds (36 versions), before and after: the versions written « monotone »
averaged 10.6 semitones before, as melodic as the lively ones (12.9), and 5.7 after; the spread
between the versions of a round went from 5.1 to 7.8 semitones; 28 takes of 36 reached their
register, the 8 others came within 1 to 4 semitones of it. All 258 versions of the bank have a
register (migration `20261124120000_ton_juste_registres`), and 25 directions were reworded: four
pointed at another round (« le même ton que pour la victoire du basket »), which the voice never
hears. Ten rounds keep two `vif` versions (an energetic right answer against an overdone one):
their words, not their register, set them apart, and Facile plays the right one against the
furthest register. Rebecca's creator sets the register on every version and is sent back a draft
whose round has one register only.

**Since 2026-12-26, on Eleven v4 (ADR-014).** The voice takes no sentence of direction: the
French `ton` becomes one to three English audio tags, once per direction, the register adds its
own tag and stability, and a calm take has its commas and full stops held as pauses
(`apps/serveur/src/elevenlabs/jeu.ts`). The tags alone reached 4 or 5 registers of 12 (flat takes
at 7 to 19 semitones, calm ones at 3.8 to 5 syllables a second), so a take that misses is first
reshaped by Praat (`prosodie/modeler.py`: the melody scaled toward the register's middle, the
duration stretched, the voice unchanged), measured again, and only then said again. The store key
became `el4jeu|voice id|register|ton|text`; `apps/serveur/scripts/voix-ville.ts` voices every
stored line of the bank ahead of time.

**The one who speaks, face to the person (2026-12-26).** The step kept the scene's opening view,
drawn for the scene and not for the voice: at the market it framed the person's own back, Yvon
cut at the edge, and a speaker at a desk or a microphone came out small or in profile. Each round
now frames its speaker as a room to read is framed, from the front (where they face), the
person's own character hidden, face and chest in the band above the sheet, the speaker saying
the line into the camera (`cadrerSur` with `yeux`). Rendered on one scene of each of the 15
setups of the bank's 40 rounds; a voice from off stage keeps the scene's view.

**Lis la salle: a room you can read on a phone.** The camera is the person's eyes: it looks from
the person's own character towards the room (their figure leaves the picture), 20° above the
listeners, rising only as far as it takes for no face to hide behind another head (heads tested
as spheres, so 72 heights and headings are tried in under 10 ms in Chrome), and frames the
listeners from the top of the head to the chest in the band above the sheet, framed again when the
sheet changes height. Every listener turns to the camera, their posture on top. A piece of decor in
front of a face (the TV set's railing, the front of the jury box) is hidden while the room is read.
Listeners (`auditeur` in the protocol) are drawn with every feeling 1.5 times wider: thicker brows
and mouth, brows further up or down, the bored eyelid lower. The eyelid itself had never been
drawn (its cap faced into the head) and a blink then cleared a bored face; both are fixed, so
blinks show on every character. `tete_baissee` holds a phone with a lit screen. The icons above
faces are sprites with no word in them: a moon (dropped out), a question mark (doubt), a lightning
bolt (anger), a star (won over). Text bubbles were turned down on purpose: they would turn reading
bodies into reading words.

**Every decor keeps the face of the person framed above the sheet.** The projection used to put a
view's aim in the middle of the band left free; under a sheet of 55 to 70 % of the screen the aim
of the café's `face` view put Inès's face at the sheet's top edge, cut at the eyes. Now the faces
of the people a view frames (the framed cast, or else the people inside the band the view was
drawn for, the person's own character left out when someone else is there) are kept inside the
band with a margin, the picture moved up or down and seen wider if the band is too thin.

Measurement fixes that came with it: the prompter of `dire` and of a tongue twister never goes back
on what was read, and finds its place again when the first words were not recognised (two words in
a row further on); a « bonjour » of the loudness drill is measured on its own loudest moment.

## The twenty-one mechanics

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
| `repondre`   | answers questions one at a time                     | time to start, expected elements (phrase judge), length, silences | the asker nods, frowns, writes      | enough answers carry their expected element, each started in time (by rank)    |
| `tenir`      | holds a crowd on a subject                          | continuity, silences, loudness, pitch movement, filler words      | passers-by stop, gather, leave      | the crowd at the end reaches the goal                                          |
| `dialoguer`  | reaches a goal in a conversation with a character   | the turn's transcript (phrase judge), turn length                 | the character's face and answers    | the goal is reached within the turns                                           |
| `dire`       | delivers a written text                             | words in order (prompter), pauses at the marks, rate, loudness    | the prompter, the on-air light      | the text is read to the end with its pauses, in the time                       |
| `improviser` | speaks on a drawn subject after a short preparation | silences, connectors, banned words, duration                      | the audience leans in or looks away | the time is held with the structure asked                                      |
| `raconter`   | tells a story that uses drawn cards                 | cards used (phrase judge), silences, the pause before the end     | the cards light up, the room laughs | every card is used and the ending is landed                                    |
| `debattre`   | debates a character turn by turn                    | each turn answers the last point (phrase judge), turn time        | the room's balance between the two  | the analysis gives the debate to the person                                    |
| `echauffer`  | warms up the voice                                  | words recognised, held sound, loudness steps, pitch range         | the mirror                          | each drill reaches its mark                                                    |

### Silent (half the activities)

| Mechanic      | The person                                                         | Won when                                                           |
| ------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `choisir`     | picks the right options (pieces, an opening)                       | the picks are right                                                |
| `juger`       | hears two pleas, finds what does not hold                          | the weak argument is found                                         |
| `ordonner`    | puts the parts of a speech in order                                | under the error limit                                              |
| `reperer`     | listens to a recording and taps each filler word                   | enough are caught in time                                          |
| `observer`    | looks at a scene before being asked about it                       | (a preparation, not judged)                                        |
| `couper`      | taps what a passage can do without (« Va à l'essentiel »)          | mistakes under the limit, half the superfluous pieces at least     |
| `reflexe`     | answers a situation card in a few seconds (« Du tac au tac »)      | enough right answers in time                                       |
| `ecouter_ton` | hears one sentence said in several tones, picks the one that fits  | enough rounds picked right                                         |
| `lire_salle`  | reads an audience in 3D (faces, postures) and taps who is lost     | targets found with at most one wrong tap, and the right move after |
| `pauses`      | places the breaths of a text, word by word                         | the marks found within a word, few extra                           |
| `memoire`     | reads a plan for a few seconds, rebuilds it among decoys           | under the error limit                                              |
| `tri`         | files ideas into two or three boxes (fact or opinion, say or keep) | under the error limit                                              |

`observer` prepares a spoken step (« Le témoin ») and is never played alone. `juger` ends, in its
full form, with the decision said aloud (a `repondre` step of one question).

### One judgement, two uses

The reactions on screen and the verdict come from the same reading. Each finished phrase (the
recogniser's final segment, or 0.8 s of silence) goes to `/ville/phrase` with the step's targets,
and so does the phrase still being said, every four new words (at most one reading in flight,
one every 0.9 s): a piece cited moves the audience while the person is still talking. The
answer comes back in 1.3 to 2.4 s (measured 2026-11-05), and the verdict is computed on the phone from the same answers plus the live signals.
So the screen can never show one thing and the verdict say another (Roch's point 3 of 2026-11-01).
Without network the step plays on the voice alone, says so, and the verdict waits for the phrases
to be read when the network returns; nothing is guessed from keywords.

The written retour is a third use of the same reading, and it never changes the verdict
(2026-11-12). When a spoken scene ends, the phone shows the verdict, the points and the lines at
once, writes the play to the ledger, and sends `/ville/retour` what was said: per spoken step,
the phrases as recognised with their times, the targets reached, the silences past the limit and
the filler words with their times, the words per minute, the turns of a conversation or a debate
with the character model's reason, and the lines the result shows. The server reads the scene's
content itself (situation, consignes, pieces, questions and their expected elements, cards, the
advice written for it), tells gpt-4.1 the verdict as shown, and the model writes one sentence on
the scene, up to two moments that worked and up to two to take again, each on the person's own
words with the moment they said them, and the one thing to work on next time. The checks are the
face-à-face debrief's: a quote that is not in the phrases word for word (after normalising) is
dropped with its moment, and its time and step are read from the phrase that holds it, never from
the model; every sentence the model wrote goes through the shapes STRINGS.md bans, is rewritten
once, and what still carries one is dropped. The first answer has 14 s, a rewrite runs only inside
a 22 s budget, the phone waits 25 s; sixty retours a day per person (`PLAFONDS.retourJour`).

### The result, kept (2026-11-12)

Roch wanted the feedback after every spoken performance to be real, qualitative and kept. The
sheet at the end of a scene reads, top to bottom: the verdict, the points and the streak; a
character's decision in their words (the judge's sentence); the lines (each step's, the two
longest silences past the limit with their time, and the filler words heard in one line,
« Mots béquilles : 3 « du coup », 1 « en fait » »); then « Ton retour » once it is written: its
sentence, « Ce qui a marché » and « À reprendre » with each quote under its time (« 0:42 »), and
« Pour la prochaine fois » with the levier, which takes the place of the advice written for the
scene (one thing to change on a screen, never two). While the retour is written a quiet
placeholder holds its place (« Préparation de ton retour »); when it fails or there is no
network, the written advice shows as before, and no section is drawn empty. A scene played
without a word, or a warm-up alone, asks for no retour.

Everything the sheet showed is kept on the play's row (`parties.resultat`, DATA-MODEL.md): the
lines, the advice, the decision, the character model's reason, and the phrases said per step as
text with their times. The retour is added to the same row when it arrives (`completer_partie`,
once, by its owner), even after the person has left the sheet. A past play reopens at
`/ville/partie/[id]`, where the journal of the Progrès tab links: the place and the activity, the
date and the difficulty, the same blocks as the sheet, and « Rejouer la scène » while the scene
is still open to the person. A row written before 2026-11-12 shows its verdict, difficulty and
measures (speaking time, words per minute, long silences, filler words).

### Being heard (Roch, 2026-11-05)

« When I talk, it feels like I'm not talking. » Nothing on screen moved until a phrase was over and
read, three to seven seconds later. What answers the voice now, from fastest to slowest:

- the microphone ring under the sheet breathes with the voice level, from the first syllable;
- the words recognised so far run under it as a two-line caption (Apple's volatile results);
- the listener on stage turns to the person when they start and nods every 4.5 s of speech;
- a piece cited is lit while the phrase is still being said (the partial readings above);
- in a conversation, the character's reply shows as text the moment it is written, its voice
  follows (`/ville/dire`), and the person's turn ends after 1.2 s of silence.

The simulator's recogniser does not run, so this is verified on a phone only.

## Le quartier: the other players (2026-11-27)

Roch, 2026-11-27: the city must hold the people who play in it, each with a home that feels real,
not a list of invitations. Decided the same day (docs/OPEN-INPUTS.md, « Le quartier »).

- **Who lives there.** Every account with a character (`profils.personnage`) and at least one
  finished play in `parties`, not suspended, with `profils.visible_en_ville` true (the default),
  and no block between them and the viewer, either way, nor an account whose deletion is under
  way. A guest counts like everyone (the anonymous session of the first launch, kept by « Plus
  tard » on the account screen, plays the whole city): a guest who plays has a house, sees the
  others, is challenged and answers in the app, blocks and reports; only opening a duel needs an
  account, as in the Arena, and « Défier » says « Avec un compte » under it (migration
  `20261127110000_quartier_ouvert_aux_invites`). Nobody is invented: an empty neighbourhood stays
  empty.
- **Their home.** Each player gets a permanent address the day they make their character
  (`profils.adresse`, a number given once, in order): the street is `rues[(adresse - 1) % 12]`
  (twelve names, `RUES_QUARTIER` in `packages/domaine/src/quartier.ts`, checked by
  `npm run strings`), the number `2 + 2 × floor((adresse - 1) / 12)`. The address is the same for
  everyone who sees it, the admin included: the names first lived in the phone's `fr.ts`, and the
  admin's « Signalements » could not have written the same house the same way.
- **Their name.** The first name when the person turned on « Publier sous mon prénom et ma photo »
  (`publier_sous_prenom`, the Arena's rule), otherwise the address alone. The photo never shows in
  the city: the character is the face.
- **Where.** The outer ring of the map, the calm houses: up to 24 player houses, two per block,
  on the lots of the outer ring « Toute la ville » shows first, nearest home first. A house is a `pavillon` in the player's colours
  with the name (or the number) on a sign, and the player's character stands at the door. Which 24:
  the people the viewer has a duel with first, then those who played most recently
  (`voisins_ville()`).
- **A visit.** A tap on a house (or its marker) walks the person's character there and opens the
  house's sheet: the name, the address, the best career title, the scenes won, the three strongest
  skills, the last three scenes won; « Défier » (the flag `duels` on) opens a new duel with that
  person as the opponent; « Signaler » and « Bloquer » under the sheet's menu. While the person's
  own house is not in the neighbourhood (`ma_maison()`: no scene finished yet, or the house hidden
  in Réglages), « Défier » is off and the line under it says what is missing; a hidden house's
  line opens Réglages.
- **A direct duel.** `defier_joueur(joueur, sujet)` creates the duel with its opponent known: no
  link to send, the opponent gets a push « {prénom} te défie » (« Quelqu'un de la ville te défie »
  when the challenger keeps their first name private; the subject stays out of the push, it is a
  stranger's text) and finds the duel in the Arena, where they answer in the app like an invited
  person. The challenger must have a house too, so the person challenged can always walk to it:
  while the duel is open it is the first house of their city, with « Signaler » and « Bloquer ».
  On both sides the duel names the other under the Arena's rule (`duels.origine = 'quartier'`). A person has at most five challenges from houses waiting for an answer
  (`defis_quartier_en_attente_max` in the admin's Configuration); the next one waits until someone
  answers or a deadline passes, and the app says so.
- **Hiding.** « Apparaître dans la ville » in Réglages (on by default) takes the person's house out
  of every city at the next refresh. Blocking someone takes each out of the other's city, ends a
  duel still open between them (nobody is told), and stops new ones, by a house or by a link.
  Réglages lists the people blocked (`mes_blocages()`) to lift a block. A report goes to the admin's « Signalements », where Rebecca or Roch closes
  it or suspends the account.
- **The switch.** The flag `quartier` (on at creation) shows or hides the whole neighbourhood; with
  `ville` off nothing of it exists.

### On the map (`packages/ville`, 2026-11-27)

The host sends the houses in `carte.voisins` and again, whenever the list changes, in the
`voisins` command (`protocole.ts`). The phone gives `rang` by ascending address within the list
`voisins_ville()` answers, never by that list's order, which changes whenever someone plays: a
house keeps its lot while its owner stays in the list (`voisinsPourCarte`,
`apps/mobile/src/services/ville/quartier.ts`). It opens a house's sheet on the tap (`lieu`), not on
the arrival. What the page does with them:

- **The lots.** `lotsDuQuartier(ajoutes)` (`monde/carte.js`) takes the outer ring's blocks no
  place uses (a place created in the admin keeps its block), orders them by how far their middle
  stands outside what « Toute la ville » shows on every phone (`horsDeVue`: 18 m across the
  screen, 36 m up or down, a metre across counting ten since no phone shows more of the sides),
  then by the distance from home's door to the block's middle, cuts each in two lots side by side
  facing +z, the one nearer home first, and stops at 24 lots. With every block free, the houses
  fill [4,1], [4,2], [1,4], [2,4], [-1,-4], [-4,-1], [-2,-4], [-4,-2], then [4,3], [3,4],
  [-3,-4] and [-4,-3]: the first sixteen houses show in « Toute la ville » on any phone, the last
  eight on a tall one. The first order (nearest home alone) put the first houses on the east of
  the ring, off the right edge of « Toute la ville »: found on the simulator on 2026-11-27. The neighbours are sorted by `rang` (the host's
  order for equal ranks) and the i-th takes the i-th lot (`placerVoisins`), so rank 0 lives
  nearest home. A block of the ring without a player keeps its calm houses; a block with one
  player gives the other half to two trees. The calm blocks are still drawn from the seeded draws
  in the same order, so the rest of the city never changes with the neighbourhood.
- **A house** (`monde/voisins.js`): a pavillon 12 % larger than the calm ones, its walls, roof,
  door, shutters, flowers and garden thing (a table under a parasol, a vegetable patch, a bicycle
  or a bench) drawn from the player's key alone (FNV-1a, then a seeded sequence), from a palette
  warmer than the calm houses'. Doors face away from the twin house; a front garden with its path,
  a gate between two white posts, a low hedge, a mailbox in the door's colour, a lamp by the door,
  the name on an enamel plate over the door (one small texture per block, drawn only up close),
  and the player's character on the step, turned a little towards whoever comes.
- **A place like the others.** Each house is a place under its key: its own tap box (its lot, not
  the block), a door the person walks to (through the gate, then a step aside on the path so both
  characters show, turned towards the player), `lieu` on a tap and `arrive` at the door. The walks
  to and from a house use the streets with a stop in front of each house; every other walk keeps
  the streets it had. The houses are not counted in the framing of « Toute la ville ». The limit
  of the view holds the middle of the band the host leaves free, not the point the camera aims at,
  and goes 1.5 m past the outer boulevard (it stopped 7 m inside it): with a house's sheet open the
  two points stand far apart, and a limit on the aim kept the house under its own sheet (seen on
  the simulator on 2026-11-27).
- **The names.** In the neighbourhood (the map up to 26 m wide, where faces are drawn) each house
  has a light marker, a blue house and the name, over the player's head. The two names of a block
  fly away from each other (left for the left lot, right for the right one), so neither covers the
  other player, and a name that would leave the screen slides back in while it still covers its
  tip. Wider than 26 m, the names go and a small house remains on each: 24 names would bury the
  22 places, and the house still says someone lives there and still opens its sheet. The house the
  person's character walks to or stands at keeps its name at every width: its sheet is open, and
  the map says whose house it is.
- **A new list.** The same list again changes nothing. Otherwise the houses are places at once
  (taps, markers, walks), and the blocks whose people changed are built again one per image, the
  old houses kept until the new ones stand. Someone standing at a house that leaves or moves steps
  back out to the street; a walk to a house that moves follows it, a walk to one that leaves ends
  in the street. A city sent again without `voisins` keeps the houses it shows.
- **The cost.** The players at their doors never move, so each is drawn in plain materials and
  merged with its house: a block of two houses and two people is about eight draws. Measured in
  headless Chrome on the Mac (`MESURE=1 outils/rendre.mjs`, three runs each, medians), before
  (main) and with 24 neighbours: « Toute la ville » 736 draws and 2.0 ms an image before, 765 and
  2.2 ms after (563 000 triangles, 632 000); home in the neighbourhood view, 591 draws and 1.7 ms
  before, 613 and 1.9 ms after; the auditorium, beside the ring, 216 draws and 1.4 ms before, 253
  and 1.5 ms after. The map is built in 0.39 s with 24 houses instead of 0.33 s, behind the host's
  veil. Sending 24 houses to a map on screen took 66 to 101 ms in one image when built at once;
  one block per image, the longest image is 16 ms and the command itself 1 ms. Building merged
  characters also showed that `fusionner` lost the vertex colours of a figure already made light
  (its clothes came out black); it now keeps them.

## The 3D city

`packages/ville` holds the whole world as code: the kit (rounded boxes, cylinders, materials), the
characters (`personnage(o)`, with walk, talk, expressions, gestures), the twenty-two buildings,
the low houses of the outer ring and a settings-built shop (`lieuKit`), the interiors, and the
runtime that draws them. three.js r0.180.

- **On the phone it runs in a web view** (react-native-webview, WKWebView), loaded from one HTML
  page bundled by esbuild. Measured on Roch's iPhone 15 on 2026-11-01: the city built for the phone
  draws 57 images per second (p95 21 ms); drawn through expo-gl it peaked at 30 with 1 GB of
  memory. Built for the phone means: one rounded segment per box corner and ten-sided circles,
  building shadows drawn only when the view reaches a part of the town they do not cover
  (`shadowMap.autoUpdate = false`), a round shadow under each walker, pixel ratio 2, static
  meshes merged by block and by material family, their colours on the vertices.
- **The map grew on 2026-11-05** from 7 × 7 to 9 × 9 blocks: ten more places on the second and
  third rings, a fourth ring of low houses and gardens, fields past the outer boulevard, nineteen
  hosts and fifteen walkers. Each character on the map is merged group by group (what blinks,
  talks or frowns, and the arms, stay apart) and leaves out its small parts when the whole town is
  on screen. In headless Chrome on a Mac, the same measure before and after: 572 draws instead of
  902 in the neighbourhood view and 736 instead of 1485 for the whole town, 1.8 ms an image
  instead of 1.9 to 2.2, 272 000 triangles instead of 254 000. The phone is still to be measured.
- **Opening the tab never shows a blank (2026-11-12).** Roch saw « Chargement », then white,
  then the city in one cut. Now the tab mounts with the others and its page is created 2.5 s after
  launch, so the city is built before the tab is first opened; a scene built while the tab is
  hidden is drawn once, then sleeps. Until the page says `visible` (its first images drawn, the
  shaders compiled), the screen shows the sky of the hour (`CIEL` in the protocol, the same colour
  the city stands on) with three breathing dots after 0.7 s, never a word; the page itself paints
  the host's ground from its first instant (`window.__fond`, set before the page loads), so a dark
  scene never flashes light. A page that reloads (the system reclaimed it) keeps the veil until it
  is drawn again. Measured on the simulator: city drawn 0.7 s after the tap with the warm-up,
  5 s without.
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
  in a career). The door of the person's onboarding context is open from the start; before
  2026-11-24 every place of that context was, which opened nine to twelve places at once.
  `configuration.ville_tout_ouvert` opens the whole city while the build is tested. The rules
  are Rebecca's (they are her path rules); the defaults are mine and marked provisional.
- **The skills**: each activity trains one to three of nine skills (`COMPETENCES_VILLE`). A skill's
  points are the distinct scenes won with it, each worth the best difficulty won on it; its level
  is read from the points (`niveauCompetence`: level 2 at 4 points, level 10 at 200). The result
  sheet says what a play gave each skill, Progrès shows all nine, the home screen the strongest
  three.
- **The scene of the day**: a scene not yet won in an open place; a playable one first (a silent
  one once the day's spoken scenes are played), then a game the person has never tried, in the
  order of the places and of their games, then a draw that holds all day.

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

Reviewed on 2026-11-14, so that nothing in the group is manual-only and nothing is said twice:

- « Scènes » lists the scenes under their place, then their activity, each said once; a scene
  opens (`?scene=`) the way the creator shows a draft, beside its decor, and is corrected by voice
  (the same `scene` operation, its activity kept) or by hand (« Modifier les textes », applied to
  the draft), and written only by « Enregistrer ». Saving a provisional scene validates it, so one
  that needs nothing reads « Valider la scène ». « À relire » is said once, in the count
  (« 529 scènes à relire »); a badge only tells scenes apart when their states differ.
- The creator no longer shows the second reading's corrections: Rebecca never saw the text before
  them, and « Corrigé à la relecture » under seven blocks of one draft was the machine narrating its
  work. Its alerts and questions stay. Changing the activity alone now rewrites the draft (the
  operation accepts no words when the activity changed); « Recommencer » asks first.
- « Lieux » and « Personnages » take her words too: the operations `lieu` and `personnage`
  (`apps/serveur/src/ville/fiches.ts`, gpt-4.1) return the record with her change made and the
  rest as it was, into the dialog's fields, and quote what they could not use; nothing is written
  before « Enregistrer ». A voice is heard before it is chosen (« Écouter », operation `ecoute`, a
  line in that voice). The voice itself is never set by words, since a description of a timbre is
  not one of the provider's voices.

« Jeux » (`/ville/jeux`, 2026-11-24): Rebecca could not create a game. An activity existed only
through the content migrations, and the creator only picked an existing one. The page lists the
games under their place (folded, as on « Scènes »; a place with no game says so and offers « Créer
un jeu ici »), each with its type (the mechanic's name), its line, its skills, its scenes and « Hors
ligne » when off. « Nouveau jeu » and « Modifier » open one dialog: place, type (the 21 mechanics,
spoken then silent; locked once the game has a scene, public or private, since every scene is
written for its mechanic), title (40 characters) and line (80, two lines of the phone card),
skills (the closed list, one at least), position (after the place's last game by default), « En
ligne ». The operation `activite` (`fiches.ts`) drafts a whole game from her words (« un jeu au
marché où on négocie le prix d'un tapis ») or changes the one in the dialog, answering in the
city's own keys only (places, mechanics, skills as enums), and keeps the type of a game that has
scenes. A new game is hers (`provisoire = false`), its key taken from the title and never shown,
and online by default: the phone shows a place's activities only once they have a scene to play
(`activitesDuLieu` in `FicheLieu.tsx`), so a game reaches nobody before its first scene.
« Créer sa première scène » opens the creator with the game chosen (`/ville/creer?activite=`),
and the creator's context now includes the chosen game even while it is offline. The word for an
activity in the admin is « jeu » everywhere (the scenes' filters and the creator's select said
« activité »).

## Failure states

Every one is a screen, written from the person's side:

| State                     | What happens                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| First minute              | The character editor; the microphone, already granted at onboarding, is asked again only if it was refused |
| Lost                      | The moments that cost, with time and cause; the written retour; one thing to change; « Rejouer »           |
| Microphone refused        | Spoken steps show the way to Settings; silent ones stay open                                               |
| No network                | The step plays on the voice; the verdict waits and says so; it arrives when the network does               |
| Noisy room                | Measured in the second before the start; offered a silent activity or to go on                             |
| A call, the app sent away | The step stops, nothing is counted, « Reprendre » starts it again                                          |
| Nothing heard             | Not counted, with the microphone check                                                                     |
| The 3D page fails to load | The place list without the map, same actions                                                               |

## Outside the city (2026-11-14)

With the flag on, no screen a person can reach speaks of défis any more; with it off, every screen
reads as before. The first discovery screen presents the city (« Une ville où tu prends la
parole ») in place of « Un défi par jour »; the evening reminder points to the scene of the day and
both notifications say what keeps the streak, a scene played aloud; a take that failed to send
says it is kept on the phone and leaves the streak to the card under it; the Arène without a
subject points to the scene of the day when there is one, and says nothing more otherwise; the
points page shows `points_par_partie_ville` (now in the configuration contract) instead of the
défi's rate, and the vote's rate only while the week's subject is open; the tier in « Mon
compte » no longer lists défis per day; the retour of a first take has no button to the map of
défis; Moi's invitation is the take of departure instead of « ma prise du jour ».

## Order of work

Done when Roch and Rebecca have played the whole city on a phone (Roch, 2026-11-01: « do what is
necessary for the final goal to be fulfilled exactly »). Internal TestFlight builds along the way.

1. `packages/ville`: the world, built for the phone, the page and its protocol.
2. Data: migration, schemas, provisional content.
3. Server: `/ville/phrase`, `/ville/replique`, `/ville/rendez-vous`, the voices of the lines.
4. App: the tab, the map, the places, the mechanics, results, failure states.
5. Admin: Créer, Scènes, Jeux, Lieux, Personnages.
6. Content: every activity's scenarios, reviewed on the rendered screen.
