# ADR-014: A human voice, and the OpenAI models that stop in January 2027

Status: Accepted on 2026-12-26 (Decision below); proposed on 2026-12-23
Date: 2026-12-23

## Context

Roch, 2026-12-23: every voice LEQ plays sounds robotic; it should sound as natural as ChatGPT's
voice mode. His plan: lines written in advance generated once by a neural French voice and stored;
lines produced live on a realtime voice model, Complet only. Nothing that costs money happens
without his yes, and Rebecca approves the voice before it ships.

**What plays today.** No speech is made on the phone. Every voice is OpenAI's `gpt-4o-mini-tts`,
called by the server (ADR-011):

- the written lines of La Ville (objections, questions, verdicts, the room, « Le ton juste »):
  `apps/serveur/src/ville/voix.ts` synthesises a line the first time someone needs it and keeps it
  in the public bucket `ville-voix` under a hash of the voice and the words, so the next person
  pays nothing. The 134 characters share the provider's presets;
- the lines La Ville writes live (`/ville/replique`, `/ville/dire`): synthesised for each line and
  sent back to the phone, never stored (corrected on 2026-12-23: this line first said they were
  stored like the written ones);
- Rétor in the face-à-face: `apps/serveur/src/openai/voix.ts`, streamed as PCM, presets onyx and sage.

The voices are presets the provider describes as optimised for English, which is the robotic,
foreign sound Roch hears. No document priced another voice: `docs/EXTERNAL-SERVICES.md` lists
ElevenLabs, Azure, Google and Cartesia as candidates never tried, and the measured face-à-face
(STATUS, 2026-09-13) puts the voice at three quarters of a session's $0.086.

**The deadlines found on the way** (OpenAI deprecations page, read 2026-12-23):

| Model                     | What LEQ uses it for                                             | Shutdown        | Replacement                                      |
| ------------------------- | ---------------------------------------------------------------- | --------------- | ------------------------------------------------ |
| `gpt-4o-mini-tts`         | every voice                                                      | **6 Jan 2027**  | `gpt-realtime-2.1-mini`, Realtime API only       |
| `gpt-4.1`, `gpt-4.1-mini` | the judge of phrases, the characters, Rétor, retours, dictations | **14 Jan 2027** | `gpt-6-luna` ($0.10 in, $0.50 out per 1M tokens) |
| `gpt-realtime`            | not used                                                         | 20 Jan 2027     | `gpt-realtime-2.1`                               |
| `whisper-1`               | a recorded take, with word timings                               | 26 Feb 2027     | `gpt-transcribe` or `gpt-live-transcribe`        |
| `gpt-4o-mini-transcribe`  | hearing the person in the face-à-face                            | 26 Feb 2027     | `gpt-live-transcribe` ($0.017 a minute)          |
| `gpt-5.5`                 | the admin's proofreading                                         | none listed     |                                                  |

Lines already stored in `ville-voix` keep playing after 6 January; every new line (a scene
Rebecca writes or edits, a live reply, Rétor) gets no voice. Nothing on the speech endpoint
replaces `gpt-4o-mini-tts`. `gpt-transcribe` does not return word timings (the guide says
`timestamp_granularities` is `whisper-1` only), and the retour measures pace, silences and
crutch words from them.

**Prices read on 2026-12-23.**

- ElevenLabs API, per 1,000 characters: Flash and Turbo v2.5 $0.04, v3 Conversational $0.04,
  Multilingual v2, v3 and v4 $0.08. A commercial licence starts at Starter ($6 a month, 30k credits;
  v3 and v4 take one credit a character, Flash half). Creator is $22 a month for 121k credits.
  What the licence allows for audio kept after a plan is cancelled is not stated on the pricing
  pages and must be read in the terms before paying.
- OpenAI Realtime, per 1M audio tokens: `gpt-realtime-2.1` $32 in, $64 out; `gpt-realtime-2.1-mini`
  $10 in, $20 out. Ten voices (alloy, ash, ballad, coral, echo, sage, shimmer, verse, marin,
  cedar; marin and cedar recommended). No page states French quality: it has to be heard.

**The plans as they stand in production**: Gratuit has 4 face-à-face a month of 3 minutes,
Complet 10 of 10 minutes (`formules.debats_par_mois`, Rebecca's setting). The old configuration
key `quota_face_a_face_gratuit` (0) no longer decides it. A Complet-only realtime Rétor therefore
leaves free accounts with a second, different Rétor, or with none.

## Proposal

1. **Written lines, generated once and stored** (Roch's point 1). The route already does « once
   and stored »: only the provider changes, in `synthetiser`, with the provider and voice in the
   file's hash so no OpenAI file is replayed. One French voice per character family, chosen by
   Rebecca. Generated in advance for every scene so no one waits, then on save when Rebecca writes
   or edits one. Size of the job: between 31,000 characters (the lines a character clearly says)
   and 120,000 (every text a scene may voice), so $1.30 to $5 on Flash, $2.50 to $10 on v3, once,
   plus her edits.
2. **Live lines.** Superseded for Rétor by ADR-015 (2026-12-23): he speaks on
   `gpt-realtime-2.1-mini`, for every plan, chosen for the live view Roch asked for. The two ways
   below stay as the record of the choice, and B still applies to La Ville's live replies:
   - **A. Realtime model, Complet** (Roch's point 2): Rétor on `gpt-realtime-2.1-mini`, speech to
     speech. Natural turn-taking, sub-second answers. It rebuilds the face-à-face (the server's
     floor, the counted speaking time, the 40-word answers, the transcript the debrief reads) and
     needs a separate voice for Gratuit's four sessions. Estimated $0.10 to $0.20 per 10-minute
     session on mini, $0.40 to $0.80 on the full model.
   - **B. The same neural voice, streamed** (my recommendation for January): Rétor and the live
     replies of La Ville voiced by ElevenLabs Flash streaming (about 75 ms to first sound) on the
     pipeline that exists. One voice family across the whole app, every plan, about $0.18 per
     10-minute session. A realtime Rétor can follow for Complet once its French has been heard.
3. **Before 14 January, at no new cost**: every `gpt-4.1` and `gpt-4.1-mini` call moves to
   `gpt-6-luna`, the judge re-measured on the 30 phrases of 2026-11 before it ships.
4. **Before 26 February**: a word-timed transcription for the retour, compared on French takes
   (OpenAI has none with word timings; ElevenLabs Scribe, Deepgram and AssemblyAI do, as does the
   phone's own SpeechTranscriber from iOS 26). A provider decision, so Roch's.

## Decision (2026-12-26)

**Text.** Every call written for `gpt-4.1` or `gpt-4.1-mini` names `MODELE_TEXTE` (`gpt-6-luna`,
`apps/serveur/src/openai/client.ts`). `gpt-6-luna` refuses `max_tokens` and accepts a temperature
only when it does not reason, so `appeler` sends `reasoning_effort: 'none'` and
`max_completion_tokens` for a `gpt-6` model unless the call asks otherwise. The judge of phrases,
re-measured on the 30 labelled phrases of 2026-11: `gpt-4.1-mini` 27/30 at a 907 ms median,
`gpt-6-luna` 28, 29 and 28/30 over three runs at 730 to 830 ms.

**Voices.** ElevenLabs, opened on Creator (121,000 credits a month, no overage, the key capped at
the same figure). Eleven v4 for every line kept in `ville-voix` and for « Le ton juste »; Eleven v4
Turbo (about 0.24 s to the first byte, half the credits) for what is said now: La Ville's live
replies, a voice heard in the admin, and Rétor on the written path of the builds before ADR-015.
Rétor's live voice stays `gpt-realtime-2.1-mini` (ADR-015). Without `ELEVENLABS_API_KEY` the
OpenAI path still answers, until 6 January.

The characters keep their voice names (`personnages.voix`, what Rebecca picks among in her admin),
and each name now stands for a French voice of the ElevenLabs library, chosen for a native accent
and a conversational delivery (`VOIX_FRANCAISES`, `apps/serveur/src/elevenlabs/voix.ts`):

| Name    | Voice   | Who carries it                                      |
| ------- | ------- | --------------------------------------------------- |
| onyx    | Martin  | deep and calm: the judge, the investors, the bosses |
| echo    | Marcel  | warm: the neighbour, the mayor, a colleague         |
| verse   | Victor  | young and casual: students, a waiter                |
| ash     | Anthony | frank and energetic: Rétor, the radio, the coaches  |
| fable   | Denis   | fifty and calm: a professor, the grandfathers       |
| ballad  | Nova    | deep and unhurried: the market, the older men       |
| alloy   | Max     | thirty and relaxed: the friends, the craftsmen      |
| coral   | Émilie  | warm and natural: most women of the city            |
| shimmer | Koraly  | expressive: the recruiter, directors, teachers      |
| sage    | Ingrid  | calm and grounded: the clerk, nurses, grandmothers  |
| nova    | Emma    | twenty-seven and lively: the best friend, a lawyer  |

Four women carried a man's name (Camille Nguyen, Mme Fournier, Mme Guérin on alloy, Fanta Diaby
on ballad); migration `20261226100000_voix_des_personnages.sql` moves them, on provisional rows
only. The voices are my design call, under Roch's rule that the voice is not Rebecca's item: the
line « Rebecca approves the voice before it ships » of the context above no longer stands, and
she changes a character's voice in her admin like any other field.

A stored line's file name now carries the provider and the ElevenLabs voice (`el4|…`), so no
OpenAI file is replayed: every line is made again, ahead of time by
`apps/serveur/scripts/voix-ville.ts`, then on first use for what Rebecca writes later.

**« Le ton juste » on v4.** Eleven v4 takes no sentence of instructions and has no speed setting:
it is directed by short English audio tags in square brackets. The French direction a round
carries becomes one to three tags, once per direction (`gpt-6-luna`, `elevenlabs/jeu.ts`); the
register adds its own tag and its stability, and a calm take has its commas and full stops held
as pauses. Measured on 12 takes against the register bounds (`registres.ts`): tags alone hit 4
or 5 of 12, every lively take but flat ones at 7 to 19 semitones and calm ones at 3.8 to 5
syllables a second. So a take that misses is reshaped before a new one is paid for:
`prosodie/modeler.py` scales the melody's distance to its median and stretches the duration with
Praat, the timbre unchanged (flat 7.7 to 4.4 and 9.6 to 4.6 semitones; calm 12.8 semitones at
4.67 syllables a second to 9.6 at 3.27; 110 to 170 ms). The reshaped take is measured like any
other, and a new take follows only if it still misses.

## What waits for whom

- **Done 2026-12-26**: Roch opened ElevenLabs on Creator; the restricted key is on Fly
  (`docs/EXTERNAL-SERVICES.md`); the text and voice moves above.
- **Roch**: whether to drop to Starter once every written line is voiced, on the measured live
  use. The choice between A and B was settled for Rétor by ADR-015.
- **Before 26 February**: the word-timed transcription of point 4, Roch's provider decision.
