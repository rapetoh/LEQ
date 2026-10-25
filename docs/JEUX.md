# Jeux

The games section that replaces « Défis » (Rebecca, 2026-10-24: the défis move to her community,
the app becomes « Jeux »). This file is the design reference; the code follows it and the changes
to it are dated.

## Why, in Rebecca's words

From the meeting of 2026-10-24, the speaker label of the transcript aside:

- « Je veux jouer à des jeux vidéo sur l'éloquence. » « Je joue, mais j'apprends : je me rends
  compte en jouant que j'apprends. » Like crosswords in the metro.
- Gaming means **characters, controlled by a human** (Subway Surfers: you are the one who jumps),
  and **an effort in eloquence to win**: « je ne vais pas juste taper sur mon écran ».
- « Si je perds, l'algorithme me dira pourquoi j'ai perdu, je recommence. » Each step teaches a
  skill.
- Her reference: Anaïs Levine's game, a sandbox, a little girl, you speak and the water rises to
  her head, you start again. « J'ai appris grâce à ça, mais à chaque fois je revenais dessus. »
- A library of 3 or 4 games; one game lasts weeks to months, then the next.
- A virtual life where the person is « un super pro en éloquence : un avocat, un juge, un
  politicien » (the Sims).
- Fun on the games and on the home screen; settings stay plain. Not « wow », gamified.
- The criterion she and Roch agreed on: nothing that is boring in the long run.

Roch's reading on the same day: the gamification was at -5/10, and her repeating it after it had
been "done" is the proof it never was. What the code showed: 3 of the 5 games were tap games with
no speaking, the 2 speaking ones were an ordinary take judged afterwards, no sound anywhere,
nothing on screen reacting to the voice while it speaks.

## The principle

**The voice is the controller, live.** Every second the person speaks, something happens on the
screen; when they stop, the game feels it. The tap games stay, as warm-ups between levels, never
as the core.

**An audience that reacts.** Each game is a career, and each level a scene in front of an
audience: viewers, a jury, a crowd, investors. The audience is the game's life bar: it grows when
the voice holds it and leaves when the voice loses it. That is the skill itself, which is why it
can be the game: speaking in public is holding an audience.

**Short, lost with a reason, retried at once.** A level lasts one or two minutes. A lost level
names the moment and the cause (« À 0:12, 3 s de blanc : 400 spectateurs partis ») and gives one
thing to change; « Rejouer » is one tap.

**Goals and counts, never a mark on the voice.** STRINGS.md rule 8 and the cahier's chapter on
the voice forbid a global score on someone's voice. Yunga, the competitor Rebecca was approached
by, gives « une note sur 100 »; LEQ does not. A level's result is the audience kept and the goals
reached (« 30 s sans blanc », « 0 « du coup » », « 1 240 spectateurs »), and the stars count the
goals, not the voice.

**Characters speak as characters.** The live chat, the jury's whispers, the producer in the ear
are dialogue in a fiction, written the way that character talks: a viewer can tease, joke and use
an emoji. The interface around them (buttons, results, errors) keeps every rule of STRINGS.md.
This is recorded in STRINGS.md as the one place where rule 5 (no joke) does not apply, and why.

## What the phone can hear, measured on 2026-10-24

Tested on French speech: synthetic hesitant speech, and real radio interviews (France Culture,
8 minutes, 28 « euh » found by Whisper as the reference).

| Signal                                       | How                                             | Delay        | Verdict                     |
| -------------------------------------------- | ----------------------------------------------- | ------------ | --------------------------- |
| Speaking or not, length of a silence         | `services/ecoute.ts`, on the phone              | 30 to 250 ms | 86 % agreement with Whisper |
| Loudness of the voice                        | same                                            | 10 ms        | exact                       |
| Pitch, and how much it moves (flat or alive) | same (YIN at 8 kHz)                             | 10 ms        | exact on known signals      |
| A beat per syllable                          | same (loudness peaks)                           | 10 ms        | for animation only          |
| Every word, « du coup », « en fait », a word | Apple SpeechAnalyzer on the phone (iOS 26+), fr | 0.1 to 0.2 s | reliable                    |
| Speaking rate                                | Apple's words ÷ the speaking time               | about 1 s    | reliable                    |
| « euh »                                      | Whisper with the disfluent prompt, per phrase   | 1 to 4 s     | reliable, per phrase only   |

What does **not** work, and why it is not used:

- Apple never writes « euh » (0 of 5 on the test clip; the model cleans it up).
- Recognising « euh » by its shape: 0 of 20 on real speech. A real « euh » lasts about 0.2 s and
  looks like any syllable; the held, flat vowel of the textbook is rare in fluent speech.
- Recognising it from the room Apple leaves in the next word's time: half found, as many false
  alarms. A game that penalises an « euh » nobody said is worse than one that is late.
- Counting syllables on the sound to judge the rate: the estimate follows the real rate but
  squashes it (twice as fast reads 1.3 times), not enough to tell someone they rush.

So: everything is judged live except « euh », which is judged per phrase, about two seconds after
the phrase ends. A game that punishes hesitations attaches the verdict to the phrase just said
(the phrase becomes a block that holds or cracks), never to an instant.

## The library

Three careers for the launch, each a game of its own, each lasting weeks of short sessions.

| Game          | The person is                  | Audience                  | Skills, in order of the chapters                                |
| ------------- | ------------------------------ | ------------------------- | --------------------------------------------------------------- |
| « En direct » | a host, from night shift to TV | viewers and the live chat | no dead air, volume, reading the prompter, pauses, filler words |
| « Prétoire »  | a lawyer, from intern to star  | a jury of twelve          | structure, connectors, arguments, objections                    |
| « Campagne »  | a candidate, from town to TV   | a crowd and the polls     | conviction, improvisation, answering, debating                  |

« En direct » is built first because it rests only on the signals measured above as instant and
reliable, and because it teaches the voice, which every other game needs. The boss of a chapter
can be a face-à-face against Rétor (Complet).

Names are working names; Rebecca names her games.

## « En direct »

You host a live show. The set is yours: the desk, the microphone, the red « EN DIRECT » light,
the viewer counter, the chat scrolling on the side, the producer (Bulle) in your ear.

A level is a segment of the show, given as a run sheet (le conducteur): the segment's name, the
one goal, the subject or the text, the time on air. The person takes the air, a countdown runs,
the light goes red, and they speak. The viewers and the chat react to each second; the segment
ends on the jingle.

### Chapter 1, « Nuit blanche » (the night shift): keep the air

| #   | Segment              | What is judged                                                       |
| --- | -------------------- | -------------------------------------------------------------------- |
| 1   | « Pas de blanc »     | No silence over 2 s, for 20 s, on a light subject                    |
| 2   | « Le vumètre »       | The voice in the green of the meter for 25 s                         |
| 3   | « Le prompteur »     | Read the text on the prompter before the jingle, every word heard    |
| 4   | « Respire »          | A pause of half a second to two seconds between ideas, 30 s          |
| 5   | « Sans béquille »    | « du coup », « en fait », « voilà », « genre »: each one costs, 30 s |
| 6   | « Ton premier live » | All of it, 60 s, a subject drawn at random: the chapter's boss       |

Later chapters raise the time, combine the rules, and add the melody (a flat voice loses
viewers), the rate (too fast loses them), the words to place, and « euh » per phrase.

### The audience

Starts at the chapter's audience (1 000 in chapter 1). Each event moves it, and the chat says why:

| Event                                    | Viewers                      | Chat                         |
| ---------------------------------------- | ---------------------------- | ---------------------------- |
| Speaking, inside the segment's rules     | grows slowly                 | hearts, « 🔥 » now and then  |
| Silence over the limit                   | leaves, faster as it lasts   | « allô ? », « il a coupé ? » |
| A filler word (live, from Apple's words) | drops at once                | the word, counted            |
| Voice out of the green                   | leaves slowly while it lasts | « monte le son »             |
| A good pause between ideas               | small jump                   | « 👏 »                       |

The level is won when the segment ends above the chapter's line. Stars: one for the win, one per
goal of the segment met (for instance « aucun blanc », « aucun mot béquille »).

### Sound and touch while the person speaks

The microphone is open during the segment, and anything the phone plays reaches it. So the
studio is quiet on air, as a real one is: the jingles, the countdown and the result have sound;
during the segment, the reactions are visual, and a vibration marks only the big events, with
the listening deaf for the 80 ms of the vibration.

## Content and authoring

The segments of chapter 1 (subjects, texts, chat lines) are written for the prototype and marked
provisional. Once the game is validated by playing it, they move to the database and Rebecca
authors them in the admin, by dictation like the rest of her banks.

## What happens to « Défis »

The tab becomes « Jeux ». The défis, the path and the acts are not deleted while the games are
being built: the tab changes when « En direct » is playable from start to end. What the défis
were for (the grid, the analysis of a take, the points) is reused where a game needs it.

## Order of work

1. The live engine (`services/ecoute.ts`) and the words module (`modules/leq-ecoute`). Done
   2026-10-24, tested on known signals and run on the simulator with a real voice.
2. « En direct », chapter 1, playable: the set, the audience, the chat, the six segments, the
   result with the reason, « Rejouer ». Done 2026-10-24 and walked on the simulator: « Pas de
   blanc », « Le vumètre », « Le prompteur », « Respire », « Sans béquille » (see below for what
   the simulator could not show). One host, generated for the project (gpt-image), with a second
   frame where only the mouth moves; sounds from Kenney's CC0 packs.
3. Build 54 for Roch and Rebecca to play. Not finished until they have.
4. The tab « Jeux » in place of « Défis », the home screen in the same spirit.
5. « euh » per phrase, chapters 2 and 3, the database and the admin.
6. « Prétoire », then « Campagne ».

## What the walk on the simulator taught (2026-10-24)

- **A text read to its end ends the segment.** The first prompter run counted the silence after
  the last word as dead air and lost 714 viewers for a text read in full. A bulletin ends on its
  last line; so does the segment.
- **No word, no goal about words.** The simulator's recogniser stopped starting after its first
  run (its local model is missing), and « Sans béquille » then gave « Aucun mot béquille » to a
  voice that said « du coup ». A segment that counts words and heard none now withholds the goal
  and says so on the result.
- **The typeface had no French fine space.** Manrope lacks U+202F: « 1 150 » showed as « 1150 »,
  « « du coup » » without its spaces, on every screen of the app. The fonts are now shipped with
  the glyph (STATUS.md, same day).
- **What only a phone can show:** the words through SpeechAnalyzer inside the app (seen on the
  Mac and through the older recogniser on the simulator, not yet in the app on a phone), and how
  the sounds and vibrations feel. Build 54 settles both.

## Waiting on

- **Art.** One host for now. The second host, the host's faces for a win and a loss, and the
  covers of the next games are generated on the project's OpenAI account, which ran out of credit
  on 2026-10-24; they wait for it.
