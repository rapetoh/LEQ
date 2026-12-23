# ADR-015: Rétor speaks live, on a speech-to-speech model

Status: Accepted (2026-12-23). The voices wait for Rebecca's ear before the store build.
Date: 2026-12-23

## Context

Roch, 2026-12-23: the face-à-face reads like a text chat with audio attached, -5 out of 10. It
must become a voice-first live view at the level of the best voice modes, where the person can
cut Rétor off mid-reply, mute, pause and end. The route for the live voice was left to us, with
the best experience as the criterion and no new spend, account or agreement.

What the written path did (ADR-011): the person's turn was transcribed, `gpt-4.1-mini` wrote
Rétor's answer, `gpt-4o-mini-tts` said it. Measured on 2026-09-13: 2.5 to 3.2 s from the end of
speech to his **text**, his voice later still, in presets made for English. Cutting him off was a
button only, because the microphone was muted while he spoke. And `gpt-4o-mini-tts` shuts down
on 6 January 2027, `gpt-4.1-mini` on 14 January (ADR-014).

## Decision

Rétor is one speech-to-speech session per debate on OpenAI's Realtime API,
`gpt-realtime-2.1-mini` (`apps/serveur/src/openai/direct.ts`), on the key LEQ already pays for.

- **The server still holds the floor.** The model's own turn detection is off; the conductor
  commits the person's audio and asks for an answer when it passes the floor, by the button or by
  the hands-free silence. The 2026-09-19 lesson stands.
- **He hears the voice, the screen reads the transcript.** The person's audio goes to the model
  as it is spoken, so his answer starts as soon as the floor passes, while the transcriber still
  writes their turn for the screen and the debrief. The turn is written before his, as before.
- **Cut in by voice or by touch.** The phone keeps listening while he speaks, with Apple's echo
  cancellation on (the audio library's input is put through voice processing in the debate's
  `voiceChat` session). A voice that rises over his echo stops him on the phone at once; the
  server cancels the answer and truncates it where the phone stopped playing, so the model does
  not remember saying what nobody heard, and the written turn keeps only the words heard, ending
  on « … ».
- **Protocol 3.** Only an app that says version 3 gets the live voice; older builds keep the
  written path. When the live session fails before a word is said, that turn is answered on the
  written path and the session is opened again with the whole debate.
- **Every plan.** Gratuit has four face-à-face a month (Rebecca's setting in `formules`); one
  Rétor for everyone.

Measured on 2026-12-23 with a French turn: first audio 0.6 to 0.7 s after the floor passed on
`gpt-realtime-2.1-mini`, 1.5 s on `gpt-realtime-2.1`. Cutting at 3 s was acknowledged at once.

**Reasoning effort is `low`.** Measured the same day on a real debate with the default effort,
the model spent 150 to 230 reasoning tokens before speaking: 1.2 to 1.7 s to the first audio, and
1.8 s on the simulator's first turn. At `low` it spends 30 to 75 and speaks after 0.66 to 0.94 s,
with answers as pointed (read side by side on the same turns). A warm-up response at session
start saved almost nothing and is not used. Locally, a scripted second turn was heard 0.77 s after
the floor passed.

## Cost

Prices of 2026-12-23, per 1M tokens: audio in $10 (cached $0.30), audio out $20, text in $0.60,
text out $2.40. Audio is 10 tokens a second in, 20 out. One answer measured at about $0.006. A
ten-minute Complet session (about twenty answers, the context read again each time, mostly
cached) is estimated at $0.25 with the transcription; three minutes of Gratuit at about $0.07.
The written path cost $0.11 for five minutes. `debats.consommation.direct` records the real
tokens per session so this can be read, not guessed.

## Rejected

- **`gpt-realtime-2.1`**: twice as slow to the first word, three times the price.
- **ElevenLabs streamed on the written path** (ADR-014, B): a new account and plan (Roch's yes),
  and still 2 s or more before his first word because the text has to exist first.
- **Text into the realtime model**: 40 % cheaper on input, but it waits for the transcript, which
  costs the half second that makes a reply feel live.

## Consequences

- **Rétor has one voice, `cedar`** (decided 2026-12-23, my design call at Roch's request). Rétor
  is one man everywhere: his portrait, « il » on every line of the screen, « Maître Rétor » in
  La Ville. Since 2026-09-20 the preparation screen let the person pick « Une femme », which made
  a woman's voice come out of his face. Build 74 removes that choice and opens every debate in
  `homme`. `femme` stays mapped to `marin` only for debates opened by an older build; the column
  and its check are kept so those debates still resume.
- Live La Ville replies still use `gpt-4o-mini-tts` and need their own route before 6 January
  (ADR-014).
- The transcriber of the person's words (`gpt-4o-mini-transcribe`) moves before 26 February.
