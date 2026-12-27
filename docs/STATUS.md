# Status

Last updated: 2026-11-27, Le quartier live: its four migrations on the hosted project, the server and the admin deployed, the app walked on the simulator against production (section « Le quartier en ligne »); build 63 uploaded (section « Build 63 »). 2026-12-06: app.liebeneloquence.com live, build 64 (section « Le domaine de Rebecca, build 64 »); the home redrawn, build 65 uploaded (section « L'accueil redessiné »). The text reread on every surface, live on the server and the hosted project, build 66 (section « Le texte relu partout, build 66 »). The onboarding redrawn, build 67 uploaded (section « La première minute redessinée »). The Arena redrawn (section « L'Arène redessinée »). La Ville's scene and result, and Progrès, redrawn (section « La Ville et Progrès redessinés »). The admin, the duel page and the app read again page by page, build 68 uploaded (section « Les pages qui se présentaient »). Update this file in the same commit as any change of state.

How to read it: one line per phase, then the checklist of the phase in progress, then what has actually been verified on a machine versus what has only been written, then what is blocked and by whom, then the next actions in order.

## State by phase

| Phase | Name                                                        | State                                                                                                |
| ----- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 0     | Foundations                                                 | Built, green, schema live and verified, server deployed on Fly and verified; device checks remain    |
| 1     | Socle: flow A end to end with a stub transcriber            | Built (slices 1 to 6), server loop verified; the device walkthrough (slice 7) waits for Roch         |
| 2     | STT bench, then debate cost spike                           | Closed by ADR-011: OpenAI for both modes, harness kept; the debate cost is still to be measured      |
| 3     | Measurement engine, grid engine, feedback, calibration tool | Engine and grid rules exist and are tested; wording and calibration tool not started                 |
| 4     | Path machinery, three formats, entitlements, RevenueCat     | Built and reviewed (seven fixes applied, migrations 0005 and 0007); RevenueCat waits for the account |
| 5     | Streak, points, shop, bridge to Rebecca                     | Slices 1 to 3 built (database, mobile, admin); simulator boot and Roch's tap-through remain          |
| 6     | Admin space, complete                                       | In progress since 2026-09-06 (checklist below); offers content and moderation queue wait             |
| 7     | Arena and duels, shipped off, public web                    | Built, verified against production; the phone's publish gesture was missing until 2026-09-13         |
| 8     | Face-à-face                                                 | Built, verified against the deployed server with the real providers (2026-09-12 and 13)              |
| 9     | Release                                                     | In progress: TestFlight builds 1 to 15, sign-in and PostHog done; Sentry, RevenueCat, stores remain  |

A phase ends when its acceptance list is green and this file says so.

## What exists today

| Workspace          | Content                                                                                                                                                                                                                                                                                                                                                                            | Checks                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `packages/domaine` | Zod schemas and types for every Phase 0 table, the configuration seed definitions, the grid rule engine (`evaluerRegle`, `evaluerCriteres`), job charges                                                                                                                                                                                                                           | typecheck, 27 tests                                                      |
| `packages/moteur`  | The measurement engine over PCM plus transcript (nine measure families of chapter 5), WAV codec, French WER, deterministic transcriber and prosody stubs, synthetic fixtures; the STT bench harness (`bench/`) with the four provider adapters declared and refusing to run without keys                                                                                           | typecheck, 33 tests                                                      |
| `apps/serveur`     | Hono service with `/sante`, the worker loop, the analysis pipeline in the order of the state diagram, the sweep, the anonymous purge and account deletion jobs, ffmpeg decoding, the Praat prosody CLI (Python) with its pytest, Dockerfile, Fly configuration with two process groups                                                                                             | typecheck, 10 tests, 4 Python tests                                      |
| `supabase/`        | Seven migrations (socle, socle_phase1, demandes_export, parcours, correctifs_parcours, serie_points, grilles_anonymes), idempotent seed with the mockup's static path and shop, pgTAP suites (socle 133, socle_phase1 22, demandes_export 7, parcours 59, serie_points 63), CLI config, French auth e-mail templates, two remote runners and a seed applier                        | pushed to the hosted project on 2026-09-06; every suite green against it |
| `apps/mobile`      | Expo SDK 57 app: tokens and Manrope, themes, Bulle placeholder, UI primitives, tab bar honouring the `arene` flag, flow A (A1 to A7) with the recorder, the local queue and the waiting states, G3 with the streak protection, the path (B1, B3, B4, B5 with H2, H1, H3, H4, H5, X5), the streak and points on G1 and B1, D1 and D1b progress, D2 shop, F1 bridge, local reminders | typecheck, lint, 46 tests                                                |
| `apps/admin`       | Vite + React space: login, role gate, layout, home, configuration editor, flags, the banks (défis act by act, exercices), the shop (récompenses with cost and monthly cap) and the exchanges to honour or cancel                                                                                                                                                                   | typecheck, lint, 27 tests                                                |
| `apps/web`         | The public surface: the duel invitation `/duel/:jeton` (read the subject, record in the browser, send, verdict), `/confidentialite` and `/conditions`. Wears the mockup's clothes (bleu nuit, Bulle in SVG, the gold recording ring), served by the public Fly process                                                                                                             | typecheck, lint, 30 tests                                                |
| `docs/`            | This folder, ten ADRs                                                                                                                                                                                                                                                                                                                                                              | prettier                                                                 |
| CI                 | `.github/workflows/check.yml`: typecheck, lint, tests, prettier, Python tests                                                                                                                                                                                                                                                                                                      | not yet run on GitHub                                                    |

`npm run check` and `npm run format:check` are green at the root on Node 25 (Vitest warns about the engine, nothing more).

## Phase 0 checklist

Ticked only when verified on a machine.

1. Repository
   - [x] `git init`, remote `rapetoh/LEQ`, README commit pulled, `Brainstorming/` committed untouched
2. Root tooling
   - [x] Workspaces, scripts `typecheck`, `lint`, `test`, `check`, `format`, `format:check`
   - [x] `tsconfig.base.json` (strict), Prettier, EditorConfig, `.gitignore`, `.nvmrc`
   - [x] `npm install` at the root succeeds (1,143 packages)
   - [x] `npm run check` green locally
3. `packages/domaine`
   - [x] Schemas for every Phase 0 table, rule v1 engine, configuration keys and defaults, flags, jobs
   - [x] Names match docs/DATA-MODEL.md (reviewed file by file)
   - [x] `typecheck` and `test` pass
4. `supabase/`
   - [x] `config.toml` (Postgres 17, anonymous sign-in, manual linking, hook)
   - [x] Migration `20260906000000_socle.sql` written and reviewed by reading; one fix applied (the column-protection trigger now lets a direct database connection change `role`, which the worker and the operator need)
   - [x] Seed written, idempotent
   - [x] Database tests run against the hosted project inside a rolled-back transaction: 133 assertions green (`node supabase/tests/executer-distant.mjs supabase/tests/socle.sql`)
   - [x] Project "LEQ" created on a dedicated account (join.leq@gmail.com, org "LEQ's Org"), ref `gnabuebxleogsuhvdgpk`, eu-west-1 (Ireland; Paris was the plan, kept as is)
   - [x] Migration and seed pushed (`db push --include-seed`, first try clean); auth settings applied with `config push` (anonymous sign-ins, manual linking, access token hook, `leq://auth` redirect); pg_cron confirmed (three `leq_*` schedules active)
5. `apps/mobile`
   - [x] Package `@leq/mobile`, `app.json` with name LEQ, scheme `leq`, bundle identifier `com.leqapp.mobile` (awaiting confirmation), French microphone text
   - [x] Tokens, Manrope, themes, Bulle placeholder
   - [x] `fr.ts` with the Phase 0 strings
   - [x] Tab bar with Aujourd'hui, Défis, Progrès, Moi, and L'Arène only when the flag is on (tested)
   - [x] A1 and A2 implemented, tabs as shells, X1
   - [x] Supabase client with anonymous sign-in at first launch
   - [x] Audio spike (a) as desk research: ADR-007 proposes `react-native-audio-api` for both paths, with a 15-item device checklist for Phase 1
   - [x] `npx expo run:ios --device "iPhone 17" --port 8082` builds, installs and boots the shell on the simulator: A1 renders as in the mockup (screenshot checked 2026-09-06). The tab bar could not be screenshotted: a deep link sent from outside the app triggers an iOS "Open in LEQ?" confirmation the simulator tool cannot answer; the tab logic is covered by the jest test and the manual tap-through is Roch's
   - [x] Native project regenerated with `prebuild --clean`: bundle identifier `com.leqapp.mobile`, French microphone text in the Info.plist
6. `apps/admin`
   - [x] Login, role gate, configuration editor, flags, tests
   - [x] Verified through the API against the hosted project: the admin token carries `app_metadata.role = admin`, the admin update returns one row, an anonymous user reads configuration but its update touches zero rows, may insert a `diagnostic` attempt (201) and not a step (403), and the trigger queues the analysis job. First admin account: join.leq@gmail.com (password in the root `.env`)
7. `apps/serveur`
   - [x] Hono, `/sante`, worker loop, the four job handlers, pipeline tests
   - [x] Dockerfile (ffmpeg, Python, Praat), `prosodie/extraire.py` with 4 passing tests on this Mac
   - [x] `fly.toml` with process groups `worker` and `temps-reel` in `cdg`
   - [x] Deployed on 2026-09-06 (Roch ran `fly auth login`): app `leq-serveur`, region cdg, one `worker` and one `temps-reel` machine, `/sante` answers, a `balayer_audio` job inserted on the hosted database was claimed and finished by the Fly worker in 59 ms (`fly logs`)
   - [x] A seeded `balayer_audio` job claimed and completed by the worker running on this Mac against the hosted database (413 ms). The same check on Fly follows the deploy
8. CI
   - [x] Workflow file present
   - [ ] First green run on GitHub (checked after the push that carries this file)
9. Docs
   - [x] STATUS, RUNBOOK, ARCHITECTURE, DATA-MODEL, SCREENS, EXTERNAL-SERVICES, OPEN-INPUTS, STRINGS, decisions/README, ADR-001 to ADR-008, a README in every workspace
   - [ ] Corpus spike (b): Common Voice FR subsets listed, consent text written, first recordings collected (bench layout and metadata format are written; no audio yet)
10. Commits

- [x] Pushed after the foundations and the CI file
- [x] Pushed after the Phase 0 build (this commit)

## Verified versus unverified

Verified on Roch's Mac on 2026-09-06 by running them:

- `npm install`, `npm run check` (typecheck, lint, tests in the five workspaces), `npm run format:check`.
- `apps/serveur/prosodie`: `pytest` in a virtualenv with `praat-parselmouth` on Python 3.9 (4 tests: a 220 Hz tone reads back within 5 Hz, silence is unvoiced, a too-short sound gives null tracks, the CLI writes JSON).
- ffmpeg 9 installed through Homebrew.

Written and reviewed by reading, never run:

- The Dockerfile image itself: the worker ran from this Mac, not from the container.
- `fly.toml`: no Fly login yet.
- The mobile shell beyond A1 on the simulator (tabs, A2, X1): covered by jest-expo tests only; Roch taps through on his phone or the simulator.
- The admin interface itself in a browser against the project: the RLS round trip was verified through the API, not by clicking through the pages.
- The end-to-end pipeline against a real bucket and database: the order of writes and the failure paths are covered by tests with injected fakes.
- The ADR-007 audio decision: desk research with sources; every claim about device behaviour is in the Phase 1 checklist.

Decisions taken during integration (not in the plan):

- The server's transcriber stub delegates to the engine's deterministic fake transcript instead of returning an empty one, so the feedback screens can be exercised end to end before the STT bench.
- Word timestamps are rounded to the millisecond before every threshold comparison in the engine (a gap of exactly 0.3 s was reading as 0.30000000000000004).
- `expo-audio` stays in the mobile app for the microphone permission only, behind `src/services/micro.ts`; ADR-007 forbids using it for capture and it leaves the project when the Phase 1 recorder lands.
- Node 25 is accepted locally (Vitest warns), CI runs Node 22.
- Expo's experimental typed routes are off (`app.json`, `experiments.typedRoutes: false`): npm keeps `expo-router` nested under `apps/mobile/node_modules` (a fresh install and a dedupe both leave it there, without a stated conflict), and the typed-routes generator inside `@expo/cli` requires `expo-router/_ctx-shared` from the root, where it is not found. Route strings stay plain strings; nothing else changes. Revisit when Expo fixes the resolution or when npm hoists the package.
- Native font embedding through the expo-font plugin was dropped: it resolved font files relative to the app folder, which fails in a workspace; the root layout loads Manrope at runtime.
- The Money App's bundler often occupies port 8081 on this Mac; LEQ runs its bundler on 8082 (`--port 8082`), documented in the runbook.

## Blocked

- Fly.io: resolved on 2026-09-06 (deployed and verified). Redeploy with `--ha=false` so Fly does not add a standby worker (docs/RUNBOOK.md).
- Device checks of ADR-007: run on Roch's iPhone and the simulator first (his testing setup); the Android half waits for an EAS development build on a borrowed or later device, before release.

## Phase 1 checklist (socle)

Written before the work started, as the rule says. Slices are built in this order; each ends with its checks green, `npm run check` green, docs updated, a commit pushed. Boxes are ticked when verified on a machine.

1. Contract and database (migration `0002_socle_phase1`)
   - [ ] `reponses_accueil` (the three onboarding answers, fixed option codes), `jetons_push` (Expo push tokens per device), `profils.prenom` set at A7, `demander_suppression_compte()` RPC that queues the `supprimer_compte` job for the caller, `tentatives` added to the Realtime publication
   - [ ] `@leq/domaine` schemas and option lists; pgTAP additions green against the hosted project
2. Recording stack on the phone (ADR-007)
   - [x] `react-native-audio-api` 0.13.3 installed with its config plugin (microphone text, background mode, Android foreground service of type microphone); the development build compiles and installs on the iPhone 17 simulator with React Native 0.86.3 (ADR-007 item 1)
   - [x] Recording service written (`src/services/enregistrement.ts`): session `record` in `measurement` mode, `.m4a` 22.05 kHz mono 32 kbps in the cache directory, level meter from the raw buffers, an interruption ends the take. Not yet exercised on a device: the simulator flow needs taps (slice 7)
   - [ ] Fallback documented and exercised only if the build fails (ADR-007, expo-audio recorder plus a session module)
3. Local queue and upload
   - [x] Queue written: pure state machine (`fileMachine.ts`), orchestrator with injected dependencies (`file.ts`), real wiring (`prises.ts`: AsyncStorage index, cache files, expo-network, triggers on foreground and network return), upload and insert idempotent by attempt id (`tentatives.ts`), Android backup disabled in `app.json`, expiry from `expiration_file_locale_jours`
   - [x] 11 unit tests: transitions, backoff, expiry, cleanup, interrupted take dropped, offline wait, failure and retry
4. Screens of flow A and the X states
   - [x] Screens written: A3 (`accueil/questions`), A4 with the X4 banner (`accueil/prise`), A5, X2 and X3 as states of one screen (`accueil/analyse`), A6 (`accueil/profil`), A7 (`accueil/compte`, e-mail code path live, Apple and Google buttons present but disabled until credentials). Typecheck, lint and tests green; not yet walked through on a device
   - [x] `useSuiviPrise` follows a take from the queue to the server statuses (Realtime on `tentatives`, polling every 15 s)
5. Server side of the loop
   - [x] `duree_s` written from the decoded audio
   - [x] Push "Ton retour est prêt" sent by the worker through Expo's push API after `retour_disponible`, one attempt, `DeviceNotRegistered` switches the token off (3 tests). Phone side: permission asked at "Quitter, on te préviendra", token registered in `jetons_push` (EAS project `@rxpetoh/leq`, id in `app.json`), a tap opens the take's screen. Not verified on a device (push needs a physical phone)
   - [x] Account deletion written end to end: G3 confirms, calls `demander_suppression_compte()`, cancels the queued takes, signs out, wipes the phone's storage and gets a fresh anonymous session; the worker's `supprimer_compte` job removes objects then the auth user (RPC and job verified by pgTAP; the phone path not yet tapped through)
6. Settings G3, minimal
   - [x] G3 written (`src/app/reglages.tsx`): the voice statement, "Publier sous mon prénom", the export request (table `demandes_export`, migration 0003, 7 pgTAP assertions, anonymous accounts refused), "Supprimer mon compte" with confirmation, the four notification switches and the reminder time (display only until Phase 5), night mode and reduced motion. Reached from the Moi tab
7. End to end on the simulator, then on Roch's iPhone
   - [x] Server side, on a synthetic 66 s M4A pushed exactly as the phone does (`apps/serveur/scripts/simuler-prise.mjs`): anonymous upload 200, insert 201, job claimed, transcription (stub), ffmpeg, Praat (pitch read at the synthesised 160 Hz), measures, analysis and evaluation written, audio object deleted, `retour_disponible` in 3.9 s, `duree_s` 66.00
   - [x] The Phase 1 build (audio, notifications, network, crypto modules) boots on the simulator and renders A1 with no runtime warning
   - [ ] Same loop driven from the app on the simulator (A1 to A6): needs taps, Roch or a later automation
   - [ ] Offline: airplane mode during A4, the take waits, sends when the network returns, the streak day is the recording day (checked in the row)
   - [ ] Failure injection in the worker: X3 shows, no `resultat`, nothing consumed
   - [ ] Deletion leaves no row and no object for the test user
   - [ ] ADR-007 checklist items 1 to 9 on Roch's iPhone (needs him)

Phase 1 acceptance: every box above, plus the privacy text sent for lawyer review (docs/OPEN-INPUTS.md).

## Phase 4 checklist (path machinery)

Built while the device walkthrough of Phase 1 waits for Roch. The generator itself is not written: its rules do not exist yet (cahier chapter 4). A static path, seeded from the validated mockup and marked provisional, exercises everything.

1. Contract and database (migration `0004_parcours`)
   - [x] Banks, per-person path, `abonnements`, the four functions (`obtenir_parcours`, `etape_du_jour`, `marquer_rattrapage_vu`, `appliquer_resultat`): migration 0004 applied on the hosted project
   - [x] Seed from the mockup applied (3 acts, 13 défis, 5 exercices, all `provisoire`); acte III empty until Rebecca's content. Note: `db push --include-seed` reported the seed applied without inserting it; `supabase/scripts/appliquer-seed.mjs` applies it directly
   - [x] pgTAP `tests/parcours.sql`: 43 assertions green on the hosted project (path creation for a user and an anonymous user, RLS, failure and remediation, validation and unlock, daily limit in gratuit lifted by complet, tries limit, abandoned attempt not counted, act closing); socle suite made robust to real jobs on the database
2. Server
   - [x] The pipeline calls `appliquer_resultat()` inside the transaction that writes the evaluation and logs the result; without a published grid the step stays open (13 server tests green)
3. Mobile
   - [x] B1 shows the real step of the day (title, act, position, points, formula and rhythm) in its five states (`etatAujourdhui`, tested); "Je me lance" opens B3, or X5 first when the remediation is proposed (5 render tests)
   - [x] B3 brief for the three formats (standard; texte with the reading time and the text; long with the three steps and the plan), locked and validated steps refused with a sentence, the daily limit redirects to H5; B4 is the diagnostic recorder made shared (`components/EcranPrise.tsx`, type `etape`, `duree_etape_min_s` new configuration key, text shown before the timer, preparation countdown with the plan); the waiting screen is shared too (`components/EcranAnalyse.tsx`, `suite` = profile or feedback); B5 shows the measures, the grid list and the result (H2 on the same screen); H3 opens when the take closed the act (`fermeLActe`, tested)
   - [x] H1 map of acts (mist, open act with its nodes, folded acts), H4 folded act with past results (score "Grille de Rebecca · n sur max", measures, relative date through Intl), H5 and H5b daily limit, X5 remediation with the exercise screen (timed practice, not recorded, not analysed: question for Rebecca in docs/OPEN-INPUTS.md). A tapped push opens the right waiting screen by attempt type
   - [ ] Walked through on the simulator (needs taps: Roch, or a later automation)
4. Admin
   - [x] Défis page (`/defis`): the bank act by act, create (`/defis/nouveau`) and edit (`/defis/:id`) in the three formats with the pure validation of `modele/defis.ts` (tested), reorder with arrows through `echanger_ordre_defis()` (migration 0005, atomic, admin only, 7 pgTAP assertions), mark validated (provisoire off) and deactivate with confirmation, rename or add an act. Exercices page (`/exercices`): list, create, edit, validate, deactivate. Home cards and navigation updated (12 admin tests added, 22 in all)
5. Verification
   - [x] pgTAP green on the hosted project (parcours 50), server tests (13), mobile tests for the rhythm, the result and the B1 card (37), admin tests (22), `npm run check` and `npm run format:check` green
   - [x] Simulator boot with the Phase 4 app: `npx expo run:ios --device "iPhone 17" --port 8082` builds (0 errors), installs, bundles 2,266 modules with no runtime warning, A1 renders (screenshot checked 2026-09-06). The path screens themselves need taps: Roch's walkthrough, or a later automation
6. Review (two independent readers, 2026-09-06)
   - [x] Fixed: the feedback query embedded `etapes` through two foreign keys and PostgREST refused it (every B5 failed); anonymous people could not insert a step attempt (RLS, migration 0005); a deactivated défi vanished from existing paths (RLS, 0005); `etapes.ordre` was the bank position, not a rank (0005); the recorder left the partial file on the phone on cancel; a double tap on "Commencer" could start two recordings; formula names were hardcoded; curly apostrophes; the admin's format switch left stale fields that blocked the save without a visible error; the reorder arrows re-enabled before the list refreshed; the header actions remounted the form and dropped edits; the pgTAP reorder test depended on the live bank order; `defis.ordre` had no positivity check; anonymous people could not read a published grid (0007)

## Phase 5 checklist (streak, points, shop, bridge to Rebecca)

Written before the work started. Cahier chapters 6 and 7, ADR-009. Slices in order; each ends with its checks green, docs updated, a commit pushed.

1. Contract and database (migration `0006_serie_points`)
   - [x] `mouvements_points`, `recuperations_serie`, `recompenses`, `echanges_recompenses`; `calculer_serie` / `ma_serie`, `activer_recuperation_serie`, `mes_points`, `mes_recompenses`, `echanger_recompense`, `traiter_echange`, `resume_progres`; `appliquer_resultat` credits the défi's points; seed of the mockup's four rewards (provisoire); configuration key `heure_alerte_serie`; ADR-009 written
   - [x] pgTAP `tests/serie_points.sql`: 63 assertions green on the hosted project (replay, record, recovery and its two refusals, ledger idempotence, exchange, insufficient points, monthly cap, anonymous refused, admin honours and cancels with refund, progress aggregates); `@leq/domaine` schemas (`progres.ts`)
2. Mobile
   - [x] G1 shows the real streak, points and weeks won; B1 shows the streak chip and the points tile; "Mes récompenses" opens D2
   - [x] D1 and D1b from `resume_progres()`: week strip, the month in three numbers, crutch words per week (pure helpers tested), pace bar with the zone that carries, before and now; the five voices and the month's heading wait for the grid; X1 stays until the first analysed take
   - [x] D2 shop from `mes_recompenses()`: balance, rewards with cost and remaining quantity, exchange with confirmation, the five refusals in plain French, history; the hour with Rebecca shown as a distinction
   - [x] G3 "Protéger ma série": state and activation through `activer_recuperation_serie()`, refusals in plain French
   - [x] F1 bridge to Rebecca (`/rebecca`): the pitch, the one-to-one line, the workshop card as a placeholder until Phase 6 (testimonial and points claims of the mockup not shown: docs/STRINGS.md)
   - [x] Local notifications (`services/rappels.ts`, pure plan tested): the daily reminder at `heure_rappel` and the streak alert at `heure_alerte_serie` when nothing was recorded today, both honouring the G3 switches, recomputed on foreground and after a take
3. Admin
   - [x] Récompenses page: list, create, edit, type, cost, monthly cap, validate, deactivate (validation tested); Échanges: filter by status, honour, cancel with confirmation and refund
4. Verification
   - [x] pgTAP (all suites), server (13), mobile (46) and admin (27) tests green; `npm run check` and `npm run format:check` green
   - [x] Simulator boot with the Phase 5 app: builds (0 errors), installs, bundles 2,274 modules with no runtime warning, A1 renders (screenshot checked 2026-09-06)
   - [ ] Roch: tap through D1, D2, G3 protection and a reminder on his phone

## Phase 6 checklist (admin space, complete)

Written before the work started. Cahier chapters 8, 11 (suspension), 12 (announcements). Offers content waits for Rebecca and RevenueCat; the moderation queue waits for the public takes of Phase 7.

1. Contract and database (migration `0008_admin_phase6`)
   - [x] `ateliers` (Rebecca's workshops: title, place or online, region, date, places, link, optional reward for the place, published flag), `annonces` (an announcement sent once, optional workshop, optional region list, `envoyee_le`, sent and failed counts), `suspensions` (append-only log); `publier_annonce()` enforces the monthly cap (`plafond_annonces_par_mois`) in the database, not in the SPA, and queues the `envoyer_annonce` job; `suspendre_compte()` and `reactiver_compte()` (admin only); `est_suspendu()`; a suspended person can no longer insert attempts or exchange points; configuration key `mots_bequilles` (json list) so Rebecca edits the filler words
   - [x] pgTAP `tests/admin_phase6.sql`: 34 assertions green on the hosted project (workshops visible only when published, cap of two announcements a month, empty region list means everyone, one job per announcement, suspension with a reason and its log, a suspended person records and spends nothing, reactivation); every earlier suite green again after the policy change; `@leq/domaine` schemas (`annonces.ts`, job `envoyer_annonce`, key `mots_bequilles`)
2. Server
   - [x] Job `envoyer_annonce` (`jobs/envoyerAnnonce.ts`): one push per active token of the people who keep `notif_annonces` on, whose region is in the list (everyone when the list is null), not suspended; batches of 100; tokens marked as for the feedback push; counts written back; idempotent; 4 tests with a fake sender (17 server tests)
   - [x] The pipeline reads the filler word list from `configuration.mots_bequilles` at each analysis, falling back to the contract's v1 list
3. Admin
   - [x] Grille (`/grille`): versions as tabs, a draft edited criterion by criterion (key, name, definition, score max, elements with a measure path from the contract or a per-word crutch count, bands, weights; pure validation tested), publish with confirmation (one-way), a new version copied from the selected one, published versions read-only
   - [x] Annonces (`/annonces`): compose (title, body, linked workshop, regions as toggles), the month's counter against the cap, send through `publier_annonce()`, history with the delivery counts; Ateliers (`/ateliers`): create, edit, publish and unpublish, region, places, booking link, the reward that gives a place
   - [x] Utilisateurs (`/utilisateurs`): profiles with search and filters, suspend with a reason, reactivate, the open reason shown on the row
   - [x] Demandes de données (`/exports`): the inbox, mark treated, reopen (31 admin tests in all)
4. Mobile
   - [x] B1 "Avec Rebecca, ce mois-ci": the next published workshop (`components/CarteAtelier.tsx`), "Tout voir" opens B1b (`/aujourdhui/rebecca`) with workshops, the one-to-one line and announcements; F1 shows the workshop card with the points line when a reward gives a place; a tapped announcement (X6, data `annonce_id`) opens B1b
   - [x] G3: the region picker (fixed list of the contract)
   - [x] A suspended account is sent to `/suspendu` from every screen but the settings (`components/GardeSuspension.tsx`), with the two gestures that stay open in G3
5. Verification
   - [x] pgTAP (all suites), server (17), mobile (49) and admin (31) tests green; `npm run check` and `npm run format:check` green
6. Review (two independent readers, 2026-09-06, Phases 5 and 6 together)
   - [x] Fixed (migration 0009): "today" followed Europe/Paris for anyone whose profile had no zone (now the zone of the last take, and the phone writes its zone to the profile at session start); `appliquer_resultat` counted a second failure when the pipeline was replayed; the recovery vanished when the person recorded today before activating it; the announcement job could re-send on a retry (it now claims before sending); re-opening a cancelled exchange deleted the refund (now a compensating movement under the points lock); the export inbox embed was ambiguous (two foreign keys to profils); a distinction kept hidden cost fields; the G3 sentence when the month's recovery is already used; "En ligne" hardcoded. 77 pgTAP assertions on serie_points, 18 server tests
   - [x] Simulator boot with the Phase 6 app: builds (0 errors), installs, bundles with no runtime warning, A1 renders (screenshot checked 2026-09-06)

## What is in TestFlight right now

Build 7 (commit `ed0de0f`, 2026-09-11) is the recording fix and nothing after it. Everything committed since is Phase 7, which ships behind the `arene` and `duels` flags and is therefore invisible in that build. Roch can test flow A and the daily loop on build 7 as it stands; a new build is worth making when he wants to see the Arena, or when Phase 8 starts.

## The recording bug, found and fixed (2026-09-11)

Roch could not record on his iPhone. The recorder never worked, on any device: the iOS AAC encoder refuses to open a 16 kHz file (`AudioConverterSetProperty(converter, kAudioConverterEncodeBitRate, ...)` fails, error 560226676), so `recorder.start()` returned an error and the screen showed "L'enregistrement n'a pas démarré". Found by adding `apps/mobile/src/app/diagnostic.tsx`, a development-only screen that runs the chain and tries several recorder settings; 16 kHz fails, 22.05 kHz and above succeed. The recorder now writes 22.05 kHz mono 32 kbps; the worker already resamples to 16 kHz with ffmpeg, so nothing downstream changes. Verified end to end on the simulator: 3.00 s recorded, 45 kB file, 41 level frames.

## Roch's first device walkthrough (2026-09-10, TestFlight build 3)

Reported: default icon and splash (the logo was never wired), design below the mockup (tab bar, map of acts, mascot), recording does not start on the phone, "J'ai déjà un compte" led to the home screen, no visible account state. Fixed in build 4: the logo as icon and splash, Bulle redrawn from the mockup, the floating tab bar, the map of acts with its winding path, sign-in entry from A1, account state on Moi, light theme by default. The recorder now retries with the plain audio session and shows the technical reason on screen when it fails: Roch's next screenshot of A4 tells which native call refuses on the phone (never reproduced on the simulator).

## Design pass

Roch's rule (2026-09-06): the mockup is the floor, every screen equals it or does slightly better. One reader compared every built screen with its mockup screen; the 28 gaps and their state live in docs/DESIGN-PASS.md. Nine are fixed; the rest (progress ring, the map's winding path, the flame, A2 and A3 on bleu nuit, D2 bars, icons, French no-break spaces) are the next design work, before Phase 7.

## Phase 7 checklist (Arena and duels, shipped off)

Written before the work started. Cahier chapter 11, plan Phase 7. Everything ships behind the `arene` and `duels` flags, which stay off until Rebecca turns them on.

1. Contract and database (migration `0010_arene`)
   - [x] `sujets_arene` (bank with `ordre`, `actif_le`, `ferme_le`; the active subject is derived from the dates), `prises_publiques` (an analysed attempt made public by a deliberate gesture; `contexte` arena or duel, `statut` en_moderation, publiee, retiree; `date_suppression` set at closing), `impressions` (which takes a voter has been shown, for balanced sampling), `votes` (winner, loser, one pair once), `duels` (two people, a subject, 48 h, an invitation token that works without the app), `moderations` (the decision log)
   - [x] Functions: `sujet_arene_actif()`, `publier_prise()`, `paire_a_voter()` (only once the caller has spoken, never their own takes, balanced by impressions), `voter()` (credits `points_par_vote`), `classement_arene()`, `creer_duel()`, `rejoindre_duel(jeton)`, `cloturer_duel()`; RLS hides others' takes until the caller has spoken, and keeps names out of the vote
   - [x] pgTAP `tests/arene.sql`: 55 assertions green on the hosted project (rotation, publishing as a deliberate gesture, takes hidden until you have spoken and until moderation, pair voting with impressions and points, no vote on one's own take, a pair voted once, anonymous ranking with the opted-in first names, closing a week marks the audio for deletion and keeps the ranking, duels with their token, verdict from the grid, expiry without verdict, moderation); `@leq/domaine` schemas (`arene.ts`), `tentatives.duel_id`
2. Server
   - [x] Jobs `roter_sujet_arene` (hourly check, rotates once the week is over), `fermer_duels` (every 15 minutes: closes when both have spoken, expires at the deadline) and `supprimer_audio_public` (every 30 minutes: deletes the audio of closed weeks, finished duels and withdrawn takes, keeps the rows so the ranking is never lost); pg_cron schedules pushed and verified on the hosted project; 5 tests (22 server tests)
3. Mobile
   - [x] C1 to C4: the Arena tab with its two toggles, the subject of the week with its day counter, recording a passage, the take once sent (published or waiting for moderation), the open votes, the anonymous ranking; the duels in progress and finished
   - [x] C5 to C7: creating a duel with its invitation link (copied to the clipboard, works without the app), the duel verdict said to be rendered by the analysis, the duel take, and pair voting with playback of the two takes through signed URLs (migration 0012 lets a listener read only what chapter 11 allows)
   - [x] C8 the podium (`/arene/podium/[sujetId]`): the week that closed, its subject, the three steps drawn the way a podium stands (second, first, third, an empty step left empty rather than moving someone up), the person's own place counted against the whole week, the rest of the ranking, and the sentence that the recordings are gone while the ranking stays. Reached from the Arena tab and from the notification
   - [x] The end-of-week notification: `roter_sujet_arene` now says which week it closed, and queues `envoyer_resultat_arene`, which tells the people who spoke that week and keep the social switch on (chapter 12). Claimed before the first push leaves, so a retry never notifies a week twice. A tap opens that week's podium
4. Web (`apps/web`)
   - [x] `/duel/:jeton`: the subject, the ceiling and what is left of the 48 h, then recording in the browser (MediaRecorder, phone processing off as on the app), sending, and the verdict. The invitee never hears the inviter before recording, which is the rule of chapter 11 and is covered by a test. The seat is claimed (`rejoindre_duel`) before the person speaks, so a refusal is said before the effort. The conservation sentence sits next to the send button, where chapter 2 asks for it. The verdict is labelled as rendered by the analysis
   - [x] The invitee needs no account: anonymous sign-in, widened by migration `0013_duel_invite_anonyme`. The audio object is named `.m4a` because the storage policy asks for that shape; the bytes are the browser's own container (mp4 on Safari, webm on Chrome and Firefox) and the worker decodes by probing the content
   - [x] `/confidentialite` and `/conditions`, carrying the chapter 2 statement and saying out loud that a lawyer has not read it yet
   - [x] Hosting decided (ADR-010): the built pages are served by the `temps-reel` Fly process, the only one reachable from the internet. A duel link reads `https://leq-serveur.fly.dev/duel/<jeton>` until Phase 9 buys a domain; `EXPO_PUBLIC_LIEN_DUEL` is the single place to change
   - [x] Checked in a real browser end to end with the network stubbed (no test row ever reached the production database): invitation, recording, the too-short guard, ready, sending, waiting, verdict, privacy page. No console error, no horizontal scroll, Manrope loaded, the palette and the 56 px pill buttons of the mockup measured on the page
5. Admin
   - [x] Subjects bank (`/arene/sujets`: create, edit, order, ceiling, mark as validated) and moderation queue (`/arene/moderation`: publish or withdraw with a reason); the flags already existed
6. Verification
   - [x] Every database suite green against the hosted project, inside a rolled-back transaction: arene 68, socle 134, socle_phase1 22, parcours 59, serie_points 77, admin_phase6 34, demandes_export 7. Migration `0014_podium_arene` pushed (its first push failed on `create or replace` refusing a return-type change, rolled back clean, fixed with an explicit `drop function`)
   - [x] `npm run check` and `npm run format:check` green: server 33 tests, mobile 74, admin 35, web 30, domaine 32, moteur 33
   - [ ] Simulator walkthrough of the Arena with the flags on, on a week that has actually closed. The podium's wording and its awkward cases (one speaker, a tie, someone who did not speak, nobody at all) are covered by a component test; what is not yet seen on a device is a podium with real votes, which needs Rebecca's subject bank and a week gone by

## Phase 8 checklist (the face-à-face, shipped off)

Written before the work started. Cahier chapter 10, plan Phase 8. Everything ships behind the `face_a_face` flag. The live pieces (speech to text, Claude, a voice) need keys Roch has not provided yet, so the loop is built and tested against a stub, exactly as flow A was built before the transcription provider existed.

1. Contract and database (migrations `0015_face_a_face`, `0016_correctifs_face_a_face`)
   - [x] `theses` (the bank fed from Rebecca's space), `debats` (a session, and the quota ledger: one row per session with its own outcome), `tours_debat` (the written transcript, turn by turn, no audio ever)
   - [x] `quota_debats()`, `theses_proposees()`, `ouvrir_debat()`, `debat_a_reprendre()`, `abandonner_debat()`, `enregistrer_tour()`, `cloturer_debat()`, `transcription_debat()`; RLS gives a debate to its owner and to nobody else, the admin included
   - [x] pgTAP `tests/face_a_face.sql`: 53 assertions green on the hosted project (the flag gates everything, an account is required, the free plan has no session and says so as a quota, the bank and a thesis of one's own, the thesis copied into the session, opening again is refused rather than silently answering the old session, a stale session is abandoned and costs its slot, a session we cut costs nothing, a retried turn adds only its difference, nobody reads someone else's debate)
   - [x] `@leq/domaine` schemas (`debat.ts`) with `consommeUneSession`, tested. Configuration key `quota_face_a_face_gratuit` added so the free plan's zero is a setting, not a hidden constant
   - [x] Three defects found by the suite and fixed before anything ran: a retried turn counted its seconds twice against the cap, seconds were rounded on every turn, and opening a debate silently answered the session already open
2. Server
   - [x] The protocol (`debat/protocole.ts`): typed messages both ways, and a reader that refuses anything it does not know, because a socket is an open door. The answer is sent as text before the voice that says it, and the transcription is sent while the person is still speaking, so the app always has something to show. That is the whole point of chapter 10: the hard part is the waiting
   - [x] The session rules as a pure state machine (`debat/session.ts`): no socket, no database, no provider. The cap counts what the person said and never what Rétor said; the cap ends the session and still writes the last turn; a cut on our side ends it as `interrompue_par_nous`; a finished session ignores everything that arrives late
   - [x] The three providers behind their own interfaces with stubs (`debat/fournisseurs.ts`), named separately in the configuration because the bench may not pick one company for streaming transcription, for the model and for the voice
   - [x] The conductor (`debat/conduite.ts`): writes a turn before answering it, so a machine that dies between the two loses the connection and not the debate. A voice that fails is a degraded turn, not a dead debate. Anything breaking on our side ends the session as our own cut
   - [x] `/debat` on `temps-reel` runs one session per socket; the worker does not offer the route at all. Job `debriefer_debat` writes the note from the written transcript, idempotently
   - [x] 39 server tests for this alone (72 in the workspace). Checked against the real project over a real socket: upgrade, Supabase authentication, refusal and clean close in 889 ms, writing nothing
3. Mobile
   - [x] E0: the face-à-face row on Moi opens the flow, and only exists when the flag is on
   - [x] E2 (`/face-a-face`): the bank first, one's own thesis second and quietly, the tone, the sessions left this month, and the sentence that the text is kept and the voice is not. When the bank is empty (it is, until Rebecca fills it) the screen says so and opens the other door rather than showing an empty list
   - [x] E3 (`/face-a-face/[debatId]`): the thread of the debate, the transcription while the person speaks, Rétor's answer as text the moment it exists. Half duplex per ADR-007: while Rétor speaks the microphone keeps running and nothing leaves the phone
   - [x] E3b: the interrupted state, saying plainly that the cut was ours and the session is not counted, with the two ways out
   - [x] E4 (`.../debrief`): the note, polled until the worker writes it, and one line saying it was written from the text because the voice was never kept
   - [x] The audio path (`services/debatAudio.ts` and the pure `services/pcm.ts`): 16 kHz frames up as Int16, the voice down through a buffer queue so Rétor starts speaking before the answer is fully synthesised. 14 tests on the conversions alone, because an endianness mistake there is inaudible until the transcription is nonsense
4. Admin
   - [x] The thesis bank (`/theses`): create, edit, order, tone, provisional and active, with a badge on the theses the app would offer right now. Checked in a real browser with the network stubbed: the menu entry, the three theses, the badges, no console error
5. Verification
   - [x] The measured cost and the per-turn latency of one real session, measured against production on 2026-09-13 (section « Le coût d'un face-à-face, mesuré »): $0.019 to $0.022 a minute of speech over four runs, $0.09 to $0.11 for five minutes, and a median of 2.5 to 3.2 s from the end of speech to Rétor's text, above the two seconds of chapter 9

## Phase 9 checklist (release)

1. Store material
   - [x] `docs/STORE.md`: the French listing (subtitle, promotional text, description, keywords), the App Store privacy labels and the Play Data safety answers, each line naming the table or bucket it comes from so it can be checked against the contract, and the notes for the reviewer
   - [x] Screenshots: seven, redrawn and uploaded to version 1.0 on 2026-12-24 (App Store Connect asks one size now, 1206 × 2622); art direction, claims and order in `docs/STORE.md` section 6, pictures by `apps/mobile/store/art.mjs`, set by `apps/mobile/store/composer.mjs`
2. Legal
   - [x] The honest draft of the chapter 2 statement, in `apps/web`, saying out loud that a lawyer has not read it yet
   - [ ] A lawyer reads it (**Roch**)
3. Release plumbing
   - [x] Crash reporting: Sentry, org `leq` in the EU, project `leq-mobile`, errors only (2026-12-23)
   - [ ] Provider DPAs, one per processor, after the bench picks them (**Roch**)
   - [x] Backups verified and written down (`docs/RUNBOOK.md`): the schema is the migrations in
         git, Rebecca's content is saved by `sauvegarde-contenu.mjs` and the file is replayed
         before it is handed over, and people's data is the hosting provider's retention, which
         **Roch has to confirm in the dashboard**: on the free plan there is none
   - [ ] The sentence that defines "version one is done" (**Roch** and Rebecca, chapter 18)

## Build 8 in TestFlight (2026-09-12)

The first build carrying Phase 7 and Phase 8. To make it worth walking through, three things were
switched on in the hosted project, all of them values Rebecca owns and can put back from the
admin (`node supabase/tests/activer-essai.mjs --eteindre` does it in one go):

- the `arene`, `duels` and `face_a_face` flags;
- the first Arena subject activated, so the tab does not open on an empty room;
- `quota_face_a_face_gratuit` set to 1, so the free plan can try one debate. The real value is
  Rebecca's call and the face-à-face is meant to live in Complet.

The banks of Arena subjects and debate theses are seeded provisional (`provisoire = true`, badged
in the admin), the same way the path and the shop already were. Both screens were checked on the
simulator with the flags on: no runtime error.

## What is online, and where (2026-09-12)

| Surface           | Address                                                     | Who it is for                                         |
| ----------------- | ----------------------------------------------------------- | ----------------------------------------------------- |
| The application   | TestFlight, build 8                                         | Roch, then the testers                                |
| Rebecca's space   | https://leq-serveur.fly.dev/admin                           | Rebecca and Roch, behind a sign-in and the admin role |
| The public pages  | https://leq-serveur.fly.dev/confidentialite and /conditions | Anyone, and the stores                                |
| A duel invitation | https://leq-serveur.fly.dev/duel/&lt;jeton&gt;              | Someone with no application at all                    |
| The server        | https://leq-serveur.fly.dev/sante                           | Not a surface: the worker and the debate socket       |

There is nothing else to look at. `apps/serveur` is the backend, `packages/` are libraries.

The public pages had been written, documented as hosted and never deployed: they answered 404 on
the live server until this deploy. Rebecca's space had never been deployed at all, which made it
invisible to the person it is built for.

## The space, made to be worked in (2026-09-12)

Roch's reading of it was right: a stack of form fields with no rhythm, and no way to put a
picture on anything. What changed.

**Images.** An atelier, an annonce and a récompense are invitations, and an invitation with no
image reads as a system message. Migration `0017_medias` adds a public bucket (the only public
one in LEQ: these images are what the application shows to everyone it invites, and they hold
nothing personal), an admin-only write policy, and an `image_chemin` column on the three tables.
The admin has a drop-or-pick field with a preview; the phone shows the picture on the workshop
card and on the reward tile, and shows nothing at all when there is none.

**The configuration page** had twenty-four save buttons, one per row. It now edits on the page
and saves in one gesture, with a bar that appears only when something is unsaved. The human
sentence is the label and the key is a small technical chip beside it, because the person reading
that page thinks in "how long may a duel last", not in `duree_duel_heures`. A search filters it.

**An announcement** is composed against a phone: a preview of the notification sits beside the
form, with the image. It is the one thing in the space that leaves the building and cannot be
taken back, and it was being written blind.

**The shared pieces** live in `composants/Etats.tsx`: search with a result count, filter chips,
an empty state that says what is missing and offers the way out, a skeleton that looks like the
rows that are coming. Buttons gained a danger weight, a small size and an icon size with a real
hit area, and lost the underline that made "Modifier" read as a link somebody forgot to style.

**Two suites were quietly depending on the project being empty**: seeding the banks and switching
the flags on made `socle`, `arene` and `face_a_face` fail. They set up their own state now, and
the flag assertion checks that a value does not move rather than what it happens to be.

Every page that edits a row now opens it in a dialog over a dimmed, blurred page, instead of
unfolding the form between two rows where it was easy to lose track of what was being changed:
exercices, récompenses, sujets, thèses, ateliers and les critères de la grille. Checked in a
browser on the deployed space, including that Escape closes each one.

## Review findings closed (2026-09-12)

Four adversarial review passes over the whole codebase produced about thirty-five findings. What
was closed in this last batch, and why each one mattered:

- **Un débat, une connexion.** Two sockets could hold the same debate (a phone reconnecting
  before the old socket was collected). Both wrote turn n+1 and the upsert on `(debat_id, numero)`
  let the loser replace the live turn, while its close wrote `interrompue` over a session someone
  was still speaking into. `debats.session_id` now names the holder, `prendre_session_debat()`
  claims it, and the connection left behind is refused (55006) and closes nothing. It is told
  `autre_appareil` and stops there.
- **Une coupure gratuite ne le reste pas indéfiniment.** Killing the app instead of pressing
  « Terminer » closed the session as our own cut, which costs nothing, and nothing ever reopened
  the question: a free face-à-face, every time. `fermer_debats_interrompus()` runs every ten
  minutes and counts a session nobody came back to, unless nothing was ever said in it.
- **Un job réussi n'est plus écrit en échec.** The work and the bookkeeping sat in one `try`, so a
  `terminer_job` that could not be written sent the loop into the catch and the job ran a second
  time. They are separated; a claim that cannot be closed simply expires and comes back once
  (`liberer_jobs_bloques`, already on pg_cron every five minutes).
- **Plus aucun fournisseur n'est attendu sans limite.** Rétor's answer, the final transcript of a
  turn and each chunk of voice now have a deadline. A provider that hangs ends the session as our
  own cut, which costs nothing, instead of leaving a person watching a silent screen while the
  session holds its slot.
- **Un job définitivement échoué peut être remis en file.** `creerJob` re-queues on the
  idempotency key when, and only when, the existing job is `echoue`.
- **Le tableau de bord n'a plus à lire toute la table.** `tentatives (cree_le)`, a partial index
  for the validated steps, and `profils (cree_le)`.

Then the phone:

- **La session audio passe par une seule porte.** Recording a take and holding a face-à-face both
  claim the phone's audio session, and leaving one screen for another put the teardown of the
  first after the startup of the second: the new recording began on a session that was no longer
  active and gave back a file of silence, which looks exactly like someone who did not speak.
  `services/sessionAudio.ts` serialises every transition and ignores a release once someone else
  has claimed it.
- **C6 ne propose plus d'enregistrer une prise qui existe déjà.** The duel screen read its takes
  with a query whose error was dropped, so a network failure looked like "you have not spoken
  yet". It is a real query now, with its own error state and a retry. Its two buttons said
  « Continuer » and « Voir » for listening to a recording; they say what they do.
- **Une image remplacée s'affiche.** `ImageMedia` kept a boolean failure flag that never reset
  when the path changed, so a recycled row or an image Rebecca replaced stayed blank for ever.

And one the review had not found, caught while re-running the checks: **the Arena suite was
passing over takes that would have been silent.** `publier_prise` reads `chemin_audio_public`,
the copy the worker keeps for the length of the contest, but the fixture still filled
`chemin_audio`, which is null by then. The fixture matches what the worker leaves now, and an
assertion says a published take can actually be heard. `verif-audio-public.mjs` was a diagnostic
written to demonstrate that bug before it was fixed; it printed the same alarm afterwards and is
gone, the suite covers it.

`publier_prise` now refuses a take with no audio to play, instead of writing a silent card.

**Le face-à-face dit qu'il tourne sur des bouchons.** Without the provider keys the server
transcribes by counting chunks and Rétor answers a placeholder, which on screen reads exactly like
a broken transcription. The `pret` message carries `provisoire`, E3 shows a line saying Rétor is
not connected yet, and the debriefing records how it was produced so E4 says the same instead of
showing an empty note as if it were the real one. The stub no longer invents moments: they were
its own transcript quoted back.

Verified: 91 server tests, 88 mobile tests, 482 database assertions across the eight suites,
`npm run check` and `npm run strings` green. Server deployed, migrations applied,
`verif-securite`, `verif-medias` and `verif-anon` green against the hosted project.

## Le chemin complet d'une prise, vérifié contre la production (2026-09-12)

`supabase/tests/verif-bout-en-bout.mjs` speaks a French sentence with the Mac's own voice, sends
it the way the phone does, and waits. Against the hosted project and the worker on Fly: the
private upload accepted, the job queued by the trigger, transcription, measurement in Praat,
evaluation, the audio object deleted and its column nulled. Eleven checks, about twenty seconds,
green on the deploy of 2026-09-12. The measured rate on that sentence is 113 words per minute,
which is what it sounds like.

The transcription provider still reads `stub` and the evaluation still says « grille aucune »:
those are the two inputs that are not ours to invent, and the check reports them rather than
hiding them.

## L'application tourne sur ce Mac, et un bouton était caché (2026-09-12)

EAS is for store binaries and nothing else. Xcode 26.6 with the iOS 26.5 SDK is installed and both
are released versions, so building and running the app locally needs nothing from anyone: the note
in the plan about a beta host OS forcing cloud builds was wrong, because what Apple rejects is a
beta **SDK**, not a beta macOS. `npx expo run:ios` builds and installs in under a minute, and
`simctl` plus `cliclick` drive it from a script. `docs/RUNBOOK.md` carries the exact commands and
the coordinate mapping.

The first walk through it found one: **on the empty Progrès screen, the floating tab bar sat
entirely on top of « Faire ma première prise »**, the one button on the page. Unreadable, barely
tappable. The bar floats over every tab and nothing said how much room it needs; the other tabs
happened to reserve 120 points by hand and the empty state reserved only the safe-area inset.
`HAUTEUR_BARRE_ONGLETS` and `useEspaceBarreOnglets()` now say it once, and all five tabs use it
instead of a number somebody has to remember.

## Ce qui est dans TestFlight, et la limite des builds (2026-09-12)

**Build 15 est le dernier build iOS de ce mois-ci.** The Expo account is on the free plan, whose
iOS builds are used up; it resets on 1 October 2026, and `eas billing:subscribe starter` lifts it
sooner. Build 15 carries everything of 12 September except the last commit, and that is safe:
nothing on the phone parses `tentatives.resultat` through a schema, so a take written
`non_evaluee` falls into the branch that already says « La grille de Rebecca dira si le défi est
validé ». The duel verdict `sans_verdict` **is** parsed, and build 15 is built from the commit
that added it.

Server v16 and both web surfaces are deployed and current.

## La boucle quotidienne ne tournait pas (2026-09-12)

`verif-parcours.mjs` walks the product itself: the challenge of the day, the take, the verdict on
it, the step validated, the next one opened, the points credited, the day counted. It had never
been run against the hosted project, and the first run showed why that mattered. Four step takes
had been recorded on this project, four analyses delivered, and **not one step validated or
failed**: 4 available, 48 locked, zero done.

`appliquer_resultat` returned `null` when the evaluation carried no total, and wrote nothing. No
grid is published, so that is every take. The feedback screen was honest about it (« La grille de
Rebecca dira si le défi est validé »), but the path itself simply stopped at the first challenge,
for ever.

A take nothing could score is written `non_evaluee` now, and counts as no failure. What it does to
the step is Rebecca's call, so it is the setting `validation_sans_grille`, off by default and
turned on by `activer-essai.mjs` with the other walkthrough values. With it on, against production:
challenge served, take analysed, step validated, next step opened, 25 points credited, day
counted. Twelve checks.

## Le duel par le navigateur, et le trou qu'il a révélé (2026-09-12)

`verif-duel-web.mjs` walks the only path where someone with no account writes audio into the
project: the invitation link, an anonymous session, the slot claimed before anything is recorded,
both takes uploaded and analysed, both published, the verdict, and the two voices dated for
deletion. Twenty-two checks.

It found a real one. `cloturer_duel` decided whether someone had answered by reading their grid
total. No grid is published yet, so both totals are null, both were read as silence, and at the
deadline the duel expired over two takes that were sitting right there: each person had spent a
take and was told nobody had come. Even with a grid, one evaluation that never landed would have
done the same to the other person. Presence is a question about the take now, and when both are
there and nothing can separate them the duel closes on `sans_verdict`, which the app and the
invitation page both say in words. The duels flag is on in TestFlight, so this was live.

## Les deux promesses vérifiées contre la production (2026-09-12)

**« On compare deux voix »**: `verif-arene-audible.mjs` records a take, publishes it, signs a
playback URL, downloads it and compares the bytes. Fourteen checks green, the file identical to
what was sent. It also proved something the first run got wrong: a signed-in person cannot empty
the public bucket, and rightly so, so the copy is given back the way a closed week gives it back,
marked for deletion and swept by the worker. The first run leaked one object doing it the other
way; it was reclaimed through the same sweeper.

**« Cette action est définitive »**: `verif-suppression-compte.mjs` creates a throwaway account,
records a take, publishes it in the Arena, presses G3's button and looks everywhere afterwards.
Eighteen checks green, the account gone in three seconds, nothing left in either bucket. That
sentence in G3 is a legal one as much as a product one, and until today nobody had ever watched it
happen on the real project.

## Un face-à-face entier, contre le serveur déployé (2026-09-12)

`supabase/tests/verif-face-a-face.mjs` opens a session, connects to the socket on Fly, speaks two
turns, ends it, and reads back what the database kept. Fifteen checks green: the protocol
announced, the thesis, the four turns in order, the outcome `terminee`, the connection released,
the month moved from 0 to 1, the debriefing queued and written and marked provisional. It costs
one session and gives it back by deleting the row.

Phase 8 had never been exercised anywhere but in memory: the conductor is tested against an
array, and an array is not a socket on a machine in Paris.

## The copy of someone's data actually exists now (2026-09-12)

G3 has said « Tu recevras une copie de tes données par e-mail » since Phase 1, the request has
landed in `demandes_export` since then, and the admin space has listed it since Phase 6. Nothing
produced the copy. `supabase/tests/exporter-donnees.mjs` does, in sixteen sections, and
`docs/RUNBOOK.md` says how to run it. Checked against a real account: three takes with their
measures and transcripts, thirteen path steps, a duel with its two passages, 35 KB of JSON.

It leaves out what is not the person's to receive: no audio, because there is none; the other
person's identifier and the invitation token of a duel; and which voice they preferred in the
Arena. The file says so at the top, in French.

## Réunion Rebecca du 12 septembre 2026

Read from the transcript, which is the source of truth, with Roch's summary alongside it. The
transcript and the two working notes stay out of git (`.gitignore`): they carry private speech.
What was decided is here, and in the code.

### La note change de forme (chapitre 5 réécrit)

A performance is scored out of 30, over six axes of five. **Four axes are measured** from the
audio: débit, mots béquilles, silences et respiration, énergie de la voix. **Two are judged** by
the model against Rebecca's reference, anchored by a worked example at 5 and at 2 for each:
structure du propos, conviction. Roughly 65 % measure and 35 % judgement, **both weights
configurable from the admin**, because the first real scores will move them.

Two consequences that are not optional:

- **The model listens to the whole performance, not only what the grid covers.** Someone who says
  « euh » two hundred times is told so even if no criterion mentions filler words. What falls
  outside the grid reaches the person's feedback without entering the score, and is flagged to
  Rebecca as a gap in her criteria. No one can enumerate in advance everything people do at a
  microphone, so the grid has to grow from what the app actually hears.
- **Provisional threshold: 18 out of 30.** Below it the step is retried; after two failures the
  targeted exercise. Rebecca's to move.

The grid draft is with her. Until it comes back, everything up to the measurement engine is built
and every threshold stays a setting.

### Ce que Rebecca a demandé, écran par écran

Application:

1. A short onboarding, three screens after the welcome, showing how the app works.
2. The analysis screen needs real motion. Three static bullets do not read as something happening.
3. Bulle glitches.
4. The face-à-face is buried under « mon profil d'orateur ». It belongs with l'Arène, where people
   look for it.
5. « Créer ton compte pour débattre » is red text at the bottom of a screen. It is a modal.
6. Padding and centring are off on the Arène tabs and on « avec Rebecca ce mois-ci ».
7. The duel invitation captures no identity: someone opens the link, records, and nobody knows who
   they are. Ask the invitee for a name and an e-mail before they record.

Espace d'administration:

8. **A challenge cannot be added inside an acte.** The button does not exist. This is what stops
   her filling the app today.
9. Technical keys are typed by hand. Generate them.
10. Duplicate a challenge, assign one challenge to several actes, schedule a recurring weekly
    challenge with varying content.
11. Arena subjects need scheduled dates, finished subjects sort to the bottom, the list needs
    filters.
12. A view per Arena subject: who spoke, who voted, who won.
13. A revenue and subscription dashboard: who paid, when, monthly totals.
14. The left menu goes white when scrolled.

Produit:

15. **L'Arène: six is a listening limit, not a speaking one.** Rebecca's own value in the
    transcript is « pas de hiérarchie, liberté pour tous », and she worried about sitting through
    twelve takes on one subject. So anyone may speak on the active subject, and a voter is never
    shown more than six takes in a session. Ranking stays by vote count.
16. **Long challenges.** She cares about them and described arcade territory: guardians at doors,
    word-collecting runners. Not v1. V1 is a long-form arc inside the path: a goal stated up front,
    roughly two weeks, six or seven recorded steps building to it, a final take scored against the
    whole arc. Same engine, same grid. The arcade is a separate project after launch.
17. **Tiers.** Two at launch, contents fully configurable from the admin so a third is a setting
    and not a release. Community access, if it happens, is a flag on a tier. Prices live in App
    Store Connect and Play Console and block nothing.

Design (flat, too beige, wants illustration and play) goes to Claude Design, not here, unless a
structural change is needed to support it.

## Ce que la réunion a produit, au fur et à mesure (2026-09-12)

Closed so far, from the seventeen items:

1. **La note se fabrique de deux mains.** Six axes out of thirty, four computed from what the
   machine hears and two judged by the model against Rebecca's reference. The balance is a
   setting, `publier_grille()` refuses a grid whose judged axes carry no worked examples, and what
   the model notices outside the grid reaches the person without entering the score.
2. **Un défi s'ajoute dans un acte**, and a technical key is written from the title.
3. **Le menu ne blanchit plus** quand on fait défiler l'espace d'administration.
4. **Le face-à-face vit dans l'Arène**, en troisième onglet, et un refus prend l'écran.
5. **Répondre à un duel demande qui on est** : un prénom et une adresse, avant que la place soit
   prise.
6. **L'analyse tourne** : trois points immobiles ne se lisaient pas comme quelque chose qui se
   passe.
7. **Les semaines de l'Arène se programment** : une date fait passer un sujet devant le jour venu,
   une semaine fermée descend en bas de la liste, et un filtre par état la trie. `resume_sujet_arene()`
   dit qui a parlé, combien de voix et combien de votants.
8. **Un défi se duplique** dans l'acte de son choix, avec une clé à lui. Une copie et pas une ligne
   partagée : le quiz du vendredi change de contenu chaque semaine, donc chaque copie s'édite seule.
9. **Les formules se règlent dans l'espace** (2026-09-13): a page lists the tiers as rows and edits
   what each one gives (steps a day, debates a month, speaking time, community, store product,
   active). Creating one writes its key from its name; the free tier cannot be switched off,
   since everybody starts on it. The three onboarding screens and the six-listen Arena shipped
   on 2026-09-12 and 13.
10. **Les abonnements ont leur page** (2026-09-13): who is on a paid tier today, the last twelve
    months of new subscribers, payments, refunds and amounts by currency, net when the store
    says it, and the last fifty payments one by one. The money lives in a ledger of its own,
    `paiements`, written by the RevenueCat webhook once the account exists; until then the page
    shows the subscriptions and an empty ledger, and says so.
11. **L'arc long, en v1** (2026-09-13, item 16): an act carries a goal (`modeles_actes.objectif`,
    written in the admin next to the title). Set, the person reads it before the first step, the
    folded act shows it, and the closing screen reads the way from the first validated take to
    the last: rate, fillers, score. Same engine, same grid; the steps and the final take are
    Rebecca's content, like any act. The arcade (guardians, runners) stays a separate project.
12. **Le défi qui revient** (item 10) is closed by duplication: the path has no calendar, one
    step follows another, so a Friday quiz is a copy placed every seventh step, each copy with
    its own content. A calendar-bound challenge would be a new concept, and nobody asked for it
    once the copy existed.

13. **The two design items were already closed on 2026-09-12** and the list above had not caught
    up: Bulle's jump came from one effect restarting the float and the blink whenever the mouth
    changed, split into two since (`109ad26`); « Avec Rebecca, ce mois-ci » beside « Tout voir »
    wraps on a small phone, and the row now aligns at the top instead of dragging the action
    down. Both went out in build 15.

Nothing from the seventeen items is open in the code. What remains is Rebecca's eyes on a phone
with build 16 and later, and her content.

## Les vrais fournisseurs sont branchés (2026-09-13)

One OpenAI key, Roch's, covers the four things a debate and a take need. Chosen over the plan's
Anthropic pick because he already held it and because one key gives transcription, the opponent,
the judge and the voice in one place, one DPA, one bill. The bench of chapter 13 can still
compare later; `TRANSCRIPTEUR=stub` puts any of the four back on its stub.

- **Whisper** (`whisper-1`) for a recorded take, the only model of theirs that gives every word a
  start and an end, which the measures need. Live on the worker: a take measured at 204 words per
  minute from real timings, `analyses.fournisseur_transcription = openai:whisper-1`.
- **The realtime session** (`gpt-4o-mini-transcribe`, server VAD) while the person speaks in the
  face-à-face. The GA endpoint refuses anything under 24 kHz and the phone sends 16, so every
  chunk is brought up two-to-three on the way in. Against production: it heard both sentences,
  and Rétor answered 2,3 s after the end of speech on the second turn.
- **Rétor and the debrief** on `gpt-4.1-mini`, with docs/STRINGS.md in the system prompt. The
  model still writes the contrastive pair about one turn in three, so the guard is in code: a
  curly apostrophe is straightened, a « ce n'est pas X, c'est Y » is sent back once to be
  rewritten.
- **The judge** for the two judged axes, against Rebecca's two worked examples, and the remarks
  outside the grid. On its first real call it flagged a « euh » as `mots_bequilles`, which is
  exactly what Rebecca asked the model to do.
- **The voice** (`gpt-4o-mini-tts`, 24 kHz PCM, streamed): first chunk in about a second.

`apps/serveur/scripts/verif-openai.mjs` calls all four against the real API with a spoken French
sentence; `verif-face-a-face.mjs` now speaks two real sentences into the production socket instead
of silence. Both green.

## Sign-in, PostHog and the publish gesture (2026-09-13)

Roch asked for a phone that signs in and a PostHog that counts. Both are in the code; neither has
been tried on a phone yet.

- **Three doors on A7.** The e-mail code was already there; its e-mails now leave through Gmail
  (`join.leq@gmail.com`, an app password in `SMTP_PASS`) instead of Supabase's rate-limited
  sender. Sign in with Apple and Google sign-in are native sheets
  (`apps/mobile/src/services/identite.ts`): a hashed nonce for Apple, the web client id as the
  token audience for Google, then `signInWithIdToken`. The first name the provider gives fills
  the profile; when it gives none, the screen asks. `supabase/config.toml` now declares the SMTP
  server and both providers (Apple with the bundle id, Google with `skip_nonce_check`, which the
  Google SDK's tokens need), and `config push` reports no difference with the hosted project.
  `app.json` carries `usesAppleSignIn` and the Google plugin with the iOS URL scheme; prebuild
  writes the entitlement and the scheme. The Google consent screen is still in Testing on Google's
  side, so only listed testers can pass it.
- **PostHog** (`apps/mobile/src/services/usage.ts`): a closed list of eleven events (the first
  screen passed, a sign-in and its method, a brief opened, a take recorded with its type and
  length, a feedback opened, a step validated, an Arena take published, a vote, a duel created, a
  debate opened and finished, a reward exchanged), the person identified by their Supabase id from
  the root layout, forgotten on sign-out. Nothing about the voice leaves the phone. Without the
  key every call is a no-op, so tests and fresh checkouts stay silent.
- **The gap found on the way.** No screen on the phone called `publier_prise`. An Arena or duel
  take was recorded and analysed, then stayed private forever: the Arena tab kept asking the person
  to speak, and a duel started on the phone could never close. The web invitation had the call,
  the phone did not. The feedback screen now ends an Arena take with « Publier dans l'Arène » and
  « Garder pour moi », and a duel take with « Envoyer ma réponse »; the refusals of `publier_prise`
  are shown in the words the Arena already had. `Retour` carries `duel_id` so the duel take goes
  back to its duel.
- **Verified:** `npm run check` (every workspace, 46 mobile tests, strings), prettier, a prebuild
  of the iOS project with the entitlement and the scheme in place. **Not verified:** an Apple or
  Google sign-in on a device, an e-mail arriving through Gmail, an event arriving in PostHog, the
  publish gesture against production. All four need a phone build, and the phone build needs the
  account below.
- **Build 17 is in TestFlight** (2026-09-15). Its command-line upload was refused twice: the
  Apple account signed into the Xcode 27 beta is visible to the beta's window and to nothing
  else, not even the beta's own `xcodebuild`, and the distribution certificate Apple created for
  build 16 is cloud-managed, behind that account. The archive built by the 26.6 tools was opened
  in the beta's Organizer and uploaded from there, driven by script (docs/RUNBOOK.md). An App
  Store Connect API key would make every next upload one command with no window; it is asked of
  Roch in docs/OPEN-INPUTS.md. Build 17 carries the act objective on the map and the two act
  screens; everything else on the phone is in build 16 already.
- **Build 16 is in TestFlight**, archived and uploaded from this Mac on 2026-09-13 with the
  released Xcode's build tools and Roch's Apple account, signed in through the Xcode 27 beta's
  window because macOS 27 beta refuses to open the released Xcode's own (docs/RUNBOOK.md, "Build
  the mobile app"). It carries the three doors, PostHog, the publish gesture and the Google
  client ids. The Google consent screen went to production the same evening, so Google sign-in
  is open to anyone, and the two legal URLs it required point at the public pages on Fly.

## Le coût d'un face-à-face, mesuré (2026-09-13)

One of the four inputs the plan refused to invent. The server now counts what every provider
call consumed and keeps the total on the session's row (`debats.consommation`, migration
`20260913100000`), and `apps/serveur/scripts/mesurer-debat.mjs` runs a whole session against
production with the Mac's French voice, nine turns of about a hundred words, and reads the row.

**The session of 2026-09-13.** Nine turns, 232 s of audio sent, Rétor answering nine times with
35 to 44 words, 151 s of voice back, the debrief written. What it consumed, in the providers'
units: 2 316 audio tokens transcribed; 11 996 prompt tokens through Rétor, 4 992 of them served
from cache, 523 tokens out; 2 212 characters spoken; 1 935 tokens in and 167 out for the debrief.
At the rates read on OpenAI's pricing page that day (gpt-4.1-mini $0.40 in, $0.10 cached, $1.60
out per million; gpt-4o-mini-transcribe $1.25 per million audio tokens; gpt-4o-mini-tts $0.60 per
million text tokens and $12 per million audio tokens):

| Part                 | Cost             | Note                                                                                                                                                            |
| -------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transcription        | $0.008           | from the tokens the provider billed                                                                                                                             |
| Rétor, nine answers  | $0.004           | the cache pays: the whole transcript goes in every turn                                                                                                         |
| Rétor's voice, 151 s | $0.038 to $0.073 | the speech endpoint returns no usage and the page gives no seconds-to-tokens ratio: two bounds from OpenAI's own figures, the higher one is the one to price on |
| Debrief              | $0.001           |                                                                                                                                                                 |
| **Total**            | **$0.086**       | **$0.022 a minute of speech, $0.11 for a five-minute session, with the voice at its high bound**                                                                |

The voice is three quarters of the bill. Rétor's answers average sixteen seconds of speech for
twenty-six seconds of the person's, which is the ratio the prompt's forty-word limit produces.

**What each turn waited for**, from the end of the person's speech: the final transcript at a
median 1.6 s (max 5.0 s, one turn), Rétor's text at 3.2 s (max 5.9 s), his first sound at 3.7 s,
his last at 6.5 s. Chapter 9 asks for under two seconds to the answer. The transcript alone eats
1.6 s of it (700 ms of silence detection before the provider even starts), and the voice waits
for the whole answer before it starts. The two moves that would bring it under two seconds are
streaming Rétor's text and speaking the first sentence while the second is written, and shorter
silence detection; neither is done, and the number is recorded as it stands.

**The bug the measurement found.** The row said 6.9 s of speech for 232 s sent. The speaking time
started a clock on the server at the first transcript of a turn, and this provider transcribes
once the person has stopped, so every turn counted about a second and the cap of a session never
came: a free account's three minutes were unlimited. The second run, on v23, counted the first
turn and nothing after it: the provider's voice detection announces a start once and, after a
turn committed by the button, stays in "speaking" and announces neither a stop nor a new start
(a probe on the raw events showed one `speech_started` at 0 ms over two committed turns). The
time now comes from those boundaries when the detection gives them, and from the audio received
otherwise; a conductor test pins the count. The fourth run, on v24, ended on its own at 181.7 s
of speech against a cap of 180, counted to the tenth of a second, and cost $0.056 for those
three minutes.

## La passe de design, écran par écran (started 2026-09-15)

Roch put the account screen next to the Claude Design mockup and the screen lost; he wants every
screen at the mockup's level or above, and he will not list the gaps himself. The mockup bundle
is split into fifty standalone pages and rendered to images with headless Chrome
(`scratchpad/maquette`, rebuilt from `Brainstorming/App LEQ (1).html` on demand), and each app
screen is put next to its image on the simulator.

Done so far:

- **Every button** is a rounded rectangle of radius 18 with the orange glow on the action, as the
  mockup draws all thirty-two of its tall buttons; it never draws a pill. A `nuit` variant and a
  mark slot carry the sign-in buttons.
- **A7, the account screen**: the profile in a bleu nuit card, a centered title, Apple in bleu nuit
  with its mark, Google in white with the G, e-mail as a text link.
- **G1, Moi**: the identity card at the top is the door to the account (a person who has none is
  sent to create it); under it the last analysed take's measures stand in for the speaker
  archetype Rebecca has not named yet; three white tiles with the numbers in colour; the doors
  with an icon each; Rebecca's workshops in the blue card. The dashed « En construction » card is
  gone from this screen.
- **Mon compte** (`/moi/compte`, new): the first name, editable in place; how the person signed
  in (Apple's relay address is shown as masked, not as a code); the tier and what it gives, read
  from `formules`; then, last, leaving and deleting, through one service shared with Réglages.
  A person without an account is redirected to A7.

- **B1, Aujourd'hui**: the step of the day on a gradient card with the mockup's glow, its pills,
  the act's dots and position on one line, « Je me lance » as a white bar with its arrow, the
  tier's rhythm on a bleu nuit strip with « Enchaîner »; the greeting on one line with the streak
  as a small pill; what to work on next (from the last feedback) beside the points; the week's
  subject as a white card; Rebecca's month with her mark and the next workshop. No dashed
  placeholder left: a card with nothing to show is not shown.
- **H1, the map**: one act under the mist instead of a wall of locked banners; the land painted
  with the mockup's gradient; wider node labels.
- **G3, Réglages**: small section labels, one white card per section, rows of fifteen points,
  blue switches, the privacy rule as the first row, deletion as the last red row.
- **C1, l'Arène**: the toggle as a white pill with the chosen tab in bleu nuit; the subject on a
  gradient hero with the gesture inside it, gold on bleu nuit.
- **D1, Progrès**: the profile in motion on a gradient card (the last take's pace and its zone);
  the week with flames; the month's three numbers on one card; **the voices of the grid, drawn
  from the person's own evaluations**, each axis averaged this month against last month with its
  movement, in place of the dashed placeholder that waited for the grid; the month's heading
  placeholder is gone. X1's two previews are white cards.
- **B3, the brief**: the format and the points as two tinted pills, the 34 point title, the act's
  dots and the position on one blue line, Rebecca's words on a white card beside her mark, the
  focus of the feedback on a blue card with its ring icon, the supports of the plan as numbered
  white tiles in a row (the long format keeps its three steps as rows), the action with its glow.
- **B4, the recording**: two drawings, as the mockup has two. The diagnostic (A4) keeps its
  consigne as the title, the listening line under it and the timer in its ring. Every other take
  (a step, the Arena, a duel) shows its title small at the top, the timer alone at 56 points, the
  gold waveform across the whole width over a faint baseline, Bulle at 26 points on the listening
  line, and the stop circle between « Refaire » and « Terminer » in the mockup's grey.
- **The launch** (`components/Lancement.tsx`, Roch's idea on 2026-09-16): the mark writes itself.
  L, E and Q rise into place one after the other, then the period arrives from above as a dot and
  strikes the end of the word; the letters take the hit and settle; the app fades in underneath.
  The letters are the brand's own glyphs, cut out of the white mark image; the dot is drawn so it
  can fall. About 2.4 s: a beat of plain blue, the letters, the dot's fall and its strike, then the finished mark rests, still, before it fades. Once per cold start, static with Reduce Motion on. Build 21 was too fast and Roch caught it on the device: the gesture started on mount, so its clock ran behind the native launch screen and he met it already half over, and the app being ready cut it off before the mark had settled. It now starts on the overlay's first visible frame and owns its own clock; readiness only decides whether it may leave after the rest, and a slow load simply holds the finished mark, which is a better waiting state than anything else we could draw. Measured on the simulator: 0.17 s of blue, 0.35 s for the letters, 0.45 s for the dot and the settle, 0.86 s at rest, 0.32 s of fade. The native launch screen is now plain bleu nuit (build 21 onwards) so the
  handoff to the overlay is invisible; a development build still shows the old native image first.
- **B5, the feedback**: Bulle at the top with her label and a speech card that carries the outcome
  and, new, **what the model noticed outside the grid** (`evaluations.hors_grille`, written by the
  judge since 2026-09-13 and never read by the app until now); the three tiles in white with blue
  numbers and small uppercase labels; the axes to work on in a bleu nuit card, the first one as its
  title; what worked on a green strip; the grid's lines with a gold check or a grey dash and the
  score in orange when the line is reached; the medal of H2 in its halo. The secondary action of a
  published take is a white button.

Gradients are drawn by `Degrade`, which measures its card: a percentage width on the SVG root
painted three quarters of the first frame. Labels are uppercased by style, never in code, so a
screen reader and a test read the string.

Verified on the simulator screen by screen; the account screen was previewed with the redirect
disabled locally, since the simulator's user is anonymous, and the populated Progrès needs a
phone with takes. Shipped as build 19 on 2026-09-16 at Roch's request.

The simulator itself was invisible for two days: Xcode 27 has no `Simulator.app`, the device
window is Device Hub (`docs/RUNBOOK.md`, « Looking at a screen »), and the old window died with the
Xcode swap while the device kept running headless. My `simctl` screenshots showed the app the whole
time; Roch saw nothing.

## L'Arène publie sur envoi (2026-09-17)

Roch recorded a passage, went to the Arena, and read « en attente de publication ». He asked who
decided that every take waits for an admin. I did, in the plan (decision 12), and the cahier never
did: chapter 11 asks that Rebecca can withdraw a public take or suspend an account, and nothing
more. Nobody had ever approved anything in that queue, and the admin page could not even play the
take. Replaced in one change across the five workspaces:

- **Live on send.** `publier_prise()` publishes at once. `en_moderation` is gone; the one row it
  held (Roch's) is published by the migration, since nothing ever flagged it.
- **The screening.** The worker sends the transcript of an Arena or duel take to OpenAI's
  moderation endpoint (free) at analysis time and writes the verdict in `analyses.moderation`:
  the six categories of chapter 11, politics and religion pass. A flagged take gets the status
  `signalee` and waits for Rebecca; a failed call writes no verdict and the take publishes, because
  an outage of the filter must not close the Arena.
- **Everyone is told.** A new job `notifier_moderation` pushes the person when their passage is
  held, published or withdrawn, in the same words the Arena tab shows, and every admin with the
  app when a take is held. The admin home counts the held takes.
- **Rebecca can review.** The moderation page gets a player (an admin may now read the audio of a
  public take), the transcript and the reasons the filter gave, through `lire_prise_a_relire()`,
  admin only and scoped to public takes: nothing else of anyone's analyses opens up. Publish or
  withdraw as before.
- **A person can listen to their own passage** from the Arena tab.

Verified: pgTAP `arene.sql` 104 green against the hosted project (the flag, its visibility, the
review function refused to a person, both decisions queuing their notification); server 96 tests
plus the screener's category mapping and the notification job; admin and mobile suites green.
Strings by the other session, verbatim. `docs/decisions/ADR-012-arene-publiee-sur-envoi.md`. Deployed: Fly release 27 (10:49 UTC), migration on the hosted project, the served admin bundle checked for the new page. **Build 23 is uploaded** (Organizer, 03:54 local, the usual dSYM warnings) with the app side: the Arena card's three states and listening to one's own passage. Two lines rewritten by the other session after the archive (the conservation promise before recording, the moderation intro) ride in build 24. Next build number: 24.

## La photo, le classement et la voix rendue juste (2026-09-17)

Roch's second batch on the Arena, from listening to his own passage: it sounded like a cartoon.
The player decoded a take on its own, so a 16 kHz recording kept its rate and the phone's 48 kHz
context played it three times too fast and too high; every playback in the app (votes, duels,
one's own passage) went through that line. The context now decodes, at its own rate. Then what
he asked for around it:

- **The ranking line**: a crown in gold, silver and bronze on the first three with the number
  beside it, the person's picture, the person's own name followed by « (toi) » on their own line
  (a person reads their own first name whatever their opt-in), and on that line a play or stop
  control on their own passage. The hero keeps « Écouter mon passage » only for a person the
  ranking does not list (held, withdrawn). `arene.moi` is gone; the podium says the same.
- **A profile picture** (Mon compte): chosen in the library and cropped square by the picker,
  brought to 512 points and compressed on the phone, stored in the public bucket `avatars`
  under the person's folder, a new object per change, the previous one deleted. Shown on Moi,
  Mon compte, the ranking and the podium, under exactly the condition that shows the first name:
  the Réglages switch now reads « Publier sous mon prénom et ma photo », and its promise of
  anonymity holds for the face. Deleting an account empties the folder (the worker's bucket
  list). Two native modules join (`expo-image-picker`, `expo-image-manipulator`), so this needs
  build 24 and a rebuilt development client.

Verified: pgTAP `arene.sql` 110 green (the picture where the name is, none on a pseudonym, the
own line); domaine 50, serveur 112, admin 54, mobile 88; strings and format green. The pitch fix
is verified by the library's contract (decoding by the context resamples to its rate) and by
Roch on build 24; the simulator's anonymous user cannot publish to the Arena, so it cannot play
a public take there. Strings by the other session. Deployed: Fly release 29 (09:30 UTC, the worker empties `avatars` on account deletion); migration 20260917100000 on the hosted project. **Build 24 is uploaded** (Organizer, 04:34 local, "Uploaded to Apple") with the fixed player, the ranking line and the picture; the simulator's development client was rebuilt for the two native modules. Next build number: 25.

## Sans compte : la porte le dit, et la page se rafraîchit (2026-09-17)

Roch, signed out, tapped « Commencer le débat » and reached the next screen: the account was
enforced by the database alone, at the last tap, three screens past the door. Decided and built:

- **What an account-less person can do**: the diagnostic, then the first daily challenge, and
  answering a duel someone sent by link. Everything social, paid or identifying needs an
  account: recording or voting in the Arena, launching a duel, exchanging points, the
  face-à-face, the copy of one's data, and the path from the second challenge on. The best
  apps let a person try before signing up, then gate at the first thing worth keeping.
- **The door says it.** Each of those doors shows a small « Avec un compte » badge to a person
  without an account, and opens A7 with one line saying why (`compte.raisons.*`, in the shape
  the app already used: « Crée ton compte pour… »); A7 returns to the door once the account
  exists. The database refusals stay as fallbacks and say the same sentence. The Arena's
  retention note gives way to the badge for a person who has nothing to keep yet.
- **The path gate**: the brief of any challenge sends a person without an account to A7 once
  one challenge is validated, and the day card's « Je me lance » carries the badge.
- **Pull to refresh** on the eleven screens whose content changes behind the person
  (Aujourd'hui, l'Arène, the map, Progrès, Moi, the shop, both Rebecca screens, the
  face-à-face, a duel, the podium): pulling down refetches every query mounted on the screen.
- **The purge** of anonymous accounts ran 72 h after creation, written when such a person could
  only do the diagnostic; it now runs after 30 days without a take or a sign-in (configuration
  `purge_anonymes_heures` 720, the worker counts from the last take), so playing without an
  account never silently erases progress.

Verified: mobile 88 tests (the two component suites now mock the refresh and the anonymity
hooks), typecheck, lint, strings and format; server 112. Strings by the other session, whose second pass caught A7's title stacking an order on the raison's order and turned the seven raisons into statements; the archive was restarted for it. Deployed: Fly release 30 (the worker's purge counts from the last take), configuration on the hosted project. **Build 25 is uploaded** (Organizer, 05:30 local, "Uploaded to Apple") with the doors, the refresh and the corrected wording; the Arena door and A7 with its raison were read on the simulator's account-less user. Next build number: 27.

## Le face-à-face qui s'interrompait, et la barre d'état (2026-09-17)

Roch's face-à-face ended on « Le débat est interrompu » with the microphone sentence, although
the microphone is granted on his phone, and the screen's second button looked empty. Read from
the code, all three certain:

- **Any failure to start the phone's audio was reported as the microphone.** The debate screen
  now says the microphone sentence only when the permission is actually refused, and otherwise
  « Le son n'a pas pu démarrer sur ton téléphone » followed by the technical detail, so the
  cause comes back from the person's screen. The detail line is temporary, on this screen and on
  the recorder's; it goes once the cause is known.
- **The likely cause, fixed**: the take player kept its audio context alive after playing (the
  Arena tab never unmounts, so its cleanup never ran), and the debate then switched the phone's
  audio session to play-and-record beneath a live playback context. Roch had listened to his
  passage right before. The player now closes its context when it stops, and both the debate and
  the recorder stop the player before claiming the session. The server side is unchanged: its
  loop was measured end to end on 2026-09-13.
- **Three buttons drew bleu nuit on bleu nuit**: the interrupted screen's « Commencer un autre
  débat », the debate's « Terminer », the chooser's « Retour ». That is the « empty » button.
- **The status bar** was black on every dark screen, hiding the clock, the battery and the
  signal. Eleven dark screens now draw it white while they have the focus and give it back on
  leaving (`components/BarreEtat.ts`).

Not verified on a device: the simulator's user cannot open a debate (no account). **Build 26 is
uploaded** (Organizer, 08:36 local, "Upload completed" with the usual missing-symbol warnings)
for Roch to try; his screen will name any remaining cause. After the archive, the peer's reading of
the composed debate screens found the fallback alert's « Créer mon compte » pushing the account
screen without its raison; fixed (548267d), rides in build 27. Next build number: 27.

## Le face-à-face refusait la session que l'écran promettait (2026-09-17, soir)

Roch, build 26, Apple account: the chooser read « Il te reste 1 session ce mois-ci » and the tap
answered « Tu as utilisé tes sessions du mois ». Read in the database, certain: his one debate of
the day, opened at 10:04 UTC when the phone's audio never started, sat `ouverte` with no turn. An
open row has no `issue`, so the chooser did not count it. `ouvrir_debat` closed it as `abandonnee`
(counted), computed the quota (0 left), raised `quota_epuise`, and the exception rolled the close
back. Every tap replayed the loop; Rebecca's account was in the same state.

The rule is now the sentence a person would say: **a session is consumed once you have spoken in
it**, open or closed, unless we cut it ourselves. `quota_debats()` counts the person's turns
(migration 20260918000000, pushed to the hosted project, no build needed); the chooser and the
button read the same number by construction. `face_a_face.sql` carries the regression case on the
free plan at one session: 92 tests green against the hosted database. A rehearsal of Roch's tap
under his identity, rolled back, opens a debate and leaves his one session intact.

Still open, on his phone: whether the audio starts. Build 26 names the cause on the screen.

## Le face-à-face n'a jamais démarré sur un téléphone, et pourquoi (2026-09-17, nuit)

Build 26 put the cause on Roch's screen: « offset must be a finite non-negative number: -1 ».
In react-native-audio-api 0.13.3 the queue source's `start(when = 0, offset = -1)` rejects its own
default, so `file.start()` in `AudioDebat.demarrer` threw on every phone since the queue source
landed (00acf31, 2026-09-12). The native side treats `start(0, 0)` on an empty queue as a plain
start, so that is the call now. The take player's live context (build 26) was real but was not
this failure.

Why nobody saw it: the debate's audio start never ran on iOS after 09-12, because the simulator's
user has no account and the debate screen sits behind one. The development-only diagnostic screen
(`/diagnostic`) now runs the face-à-face's audio too: session, voice context, queue source, mic
frames, one silent chunk queued as Rétor. On the simulator tonight: « face-à-face : audio démarré,
14 trames de micro en 1,5 s, OK ». It runs before any build that touches audio.

The server side was run the same night with `verif-face-a-face.mjs` against Fly: session opened,
Rétor answered both turns (3.8 s then 1.5 s after the end of speech), his voice arrived, four turns
written in order, closed as `terminee`, the month moved from 0 to 1 under the new counting rule,
the debrief queued and written. **Build 27 is uploaded** (Organizer, 19:22 local, "Uploaded to Apple", archived from a clean worktree at 64c27df so another session's uncommitted Arena and duel edits stayed out). Mobile 88 tests, typecheck, lint green. Next build number: 28. The strings guard fails on three
strings in `packages/domaine/src/notifications.ts` left uncommitted by another session at that
moment; not this change.

## L'Arène s'écoute, le duel se lit, l'accueil célèbre (2026-09-18)

Roch, on build 26, with Rebecca's second account in the Arena and one duel answered by the
link: he could neither hear « Voix 2 » nor vote (« il n'y a rien à voter »), the duel screen
said « À toi de parler » without saying who had joined or that she had already answered, the
invitation was a bare URL with a copy button, and the home read below the mockup. All four
were real, none was a wording problem, and each had the same cause: a screen written from the
database's point of view instead of the person's.

- **The Arena lets you hear the others once you have spoken.** The ranking carries the path of
  every passage the caller may hear (`classement_arene` 2026-09-18: their own always, the
  others' once they have spoken, chapter 11 unchanged), and every line plays. The pair vote needs
  two other voices; with one, `paire_a_voter()` used to answer « rien à comparer » and the screen
  said « Tu as tout écouté » to someone who had heard nothing. It now says how many other
  voices there are, and the card says « Encore un passage, et les votes ouvrent » or « Ton
  passage est le seul pour l'instant » instead of a gold button that leads nowhere. The header
  says « 2 ont parlé », as the mockup's pill does.
- **« Retirer » exists.** The card had promised « tu peux le retirer » since Phase 7 and nothing
  did it. `retirer_ma_prise()`: the passage leaves the ranking, its audio goes at the next sweep,
  and the person may publish another while the subject is open (the weekly unique index now
  ignores withdrawn takes). `retiree_par` tells Rebecca's withdrawal from the person's own, so
  the card no longer sends someone to Rebecca for a gesture they made themselves.
- **The duel is read from the person's side.** `mes_duels()` answers, for each duel, who is on
  the other side (name and picture), whether each side has spoken, what may be heard, how long
  each take is, and once closed the measures of both. The duel screen shows two seats face to
  face and one card for the state: the invitation to send (the phone's share sheet, with the
  subject and the link in the message; the bare link stays one tap away), « À toi de parler »
  with « Tu entendras la réponse de Rebecca après la tienne », the wait with the hours left, the
  verdict with the winner's seat crowned, an expiry that says who stayed silent, and « Revanche,
  même sujet ». The list rows say « Contre Rebecca », the subject, whose turn it is and the hours
  left. « Défier un ami » is the subject alone; the duel's own screen takes over.
- **No grid, no verdict, and the screen says so.** Every duel today closes `sans_verdict`
  because no grid is published. The screen used to say « L'analyse n'a pas pu vous départager »,
  which reads as a failure; it now says the grid is not in place yet and puts the three measures
  of both takes side by side (counts, never a note). My decision, listed in docs/OPEN-INPUTS.md.
- **The second answer closes the duel on the spot**, instead of up to fifteen minutes later by
  the cron. And the two voices stay audible `duree_duel_heures` after the verdict: they used to be
  marked for deletion at closing and gone within the half hour, before the inviter had opened
  the app. Also my decision, in docs/OPEN-INPUTS.md.
- **Both sides are told.** Nothing notified anyone about a duel. `notifier_duel` pushes the
  inviter when someone joins, the other side when one answers, both at the verdict or the
  expiry (social switch of chapter 12). The invitee who answered by the link gave an address
  « pour te dire qui a gagné » and nothing ever wrote to it: the worker now sends that e-mail
  through the Gmail account of the sign-in codes (nodemailer, `SMTP_*` on Fly). A tap on a push
  opens the duel; the home shows the duel that waits for the person (« Rebecca a répondu à ton
  duel · À toi de parler », or a fresh verdict), as the mockup's B1 draws it.
- **The invitee page** names who is asking (« Roch te défie. »), shows a returning invitee the
  verdict instead of « ce duel est terminé », with both takes to hear in the browser, and says
  the same truth about a duel without a grid.
- **The home**: the day's step, once done, is a bleu nuit celebration card (gold check, « Défi
  du jour relevé », « Le suivant se débloque demain », the tier strip with « Enchaîner »)
  instead of a pale card with two buttons; the week's subject is a gradient card with the day
  ring, the subject in quotes and where the person stands in it (« Ton passage est en ligne ·
  2 voix »); the duel banner above Rebecca's card. Roch put Gemini's rendering of the same
  screen next to ours; what it did better was the weight of the done state and of the subject
  card, and that is what changed, in our palette.

Verified: pgTAP `arene.sql` 153 green against the hosted project inside one rolled-back
transaction with the migration (the audible ranking, `autres`, the withdrawal by the person and
by Rebecca, the two sides of `mes_duels()`, the queued notifications, the second answer closing
the duel, the listening window); server 119 (the duel job: who hears what, the e-mail with the
outcome in words, the expiry from each side); web 34 (the inviter's name, the returning
invitee's verdict with two players, the grid sentence); mobile 94 (the duel lines in every
state, the hours left, what the home points at, the done-state card); strings and lint green.
Deployed: migration `20260918010000_arene_ecoutable_duels_lisibles` applied on the hosted
project (00:20 UTC, the four functions, the column and the partial index checked there); Fly
release v31 (00:29 UTC, the worker lists `notifier_duel`, the SMTP secrets staged and live). **Build
28 is uploaded** (the released `Xcode.app`'s Organizer, 19:41 local, « Upload completed with
warnings », the dSYM notes; the beta6 Organizer answered « No Accounts », docs/RUNBOOK.md) with
everything above and the face-à-face start fix of the other session (3423e6d). The Organizer's
« Done » sheet was left open on the Mac. Not verified on a device: the share sheet and the push
on a phone, which need the build; the e-mail to an anonymous invitee, which needs the next real
duel by link. Next build number: 29.

## Le duel est privé, et un passage n'est pas une voix (2026-09-18)

Roch answered his duel on build 28 and still could not hear Rebecca: « Écouter sa réponse » ended
on « La lecture n'a pas démarré ». Read from the rows, not guessed: her passage sat in
`signalee`. The automatic screening had flagged it, the storage policy refuses a take that is not
`publiee` to anyone but its author, and `cote_duel` handed the path out anyway. Two faults, both
mine, and the first one is a product rule I never chose out loud.

- **Only an Arena passage is ever held.** Chapter 11 asks for a control « léger sur ce qui reste
  privé et strict sur ce qui devient public », and names the entries that become public: the
  Arena's passages, the face-à-face thesis. A duel take is read by one person, the one who was
  challenged. Holding it breaks the duel for both, and nobody reviews a duel flag. A duel take is
  now screened for the record (the verdict stays on `analyses.moderation` if the duel is ever
  reported) and never held. Rebecca's passage is published by the migration; Roch can hear her on
  build 28 as it stands.
- **A side of a duel hands out a path only where the storage allows it**, and says `retenue` when
  the take exists and nobody may play it, so the seat says « Son enregistrement n'est plus
  disponible. » instead of a control that fails.
- **The rule that you hear the other after answering is now read on the control**, not explained
  in a sentence: while their answer is in and yours is not, the seat carries a closed row with a
  lock and « Après ta réponse », the card above says « Tu entendras la réponse de Rebecca après la
  tienne », and the creation screen states the shape of a duel once: « Chacun répond de son côté,
  en 48 h. Vous vous écoutez quand vous avez répondu tou·te·s les deux. » Roch had no way to know
  it, and he was right that a caption is not the answer.
- **The measures card, rebuilt.** A name sat over each column and was truncated (« Rebecca li… »).
  Who is who is said once, in a legend of two coloured dots; each measure is a row of two numbers
  in those colours over a bar drawn to its share, so the comparison is read without reading the
  figures.
- **Your own seat carries your picture**, like the other one; it drew a generic mark.
- **« Voix 2 · 2 voix ».** An anonymous passage was named « Voix N » while a vote is « une voix ».
  A passage is « un passage », so the pseudonym is « Passage N ». Rule 15 of docs/STRINGS.md gets
  its second instance.
- **No place and no crown before the first vote.** Roch asked whether being first for having
  spoken first was normal. It is not: the order is the order of arrival, so while every passage
  has zero votes the list is titled « Les passages de la semaine » and carries neither rank nor
  crown nor « 0 voix » on every line. Places appear with the votes.
- **The name and the picture are chosen where the gesture is made.** The Réglages switch is now
  also on the feedback screen, above « Publier dans l'Arène », and writes the same profile field.
- **The duel's words, state by state**, read with `npm run ecrans`: a seat says « Réponse
  envoyée » where every other line says « répondu », the empty seat is « Place libre », the list
  says « à ton tour » rather than « à toi de parler » twice over, the invitation card no longer
  tells the person to send the invitation right above the button that sends it, « Sans verdict »
  is said once instead of twice, and the automatic-verdict footnote only shows while the duel is
  open.

Verified: pgTAP `arene.sql` 162 green against the hosted project with the migration inside one
rolled-back transaction (a flagged duel take publishes, an Arena one still waits, a withdrawn
take hands out no path and says it is held, the measures read beside mine, no passage named a
voix); mobile 101 (a new suite walks the duel screen through seven states), server 119, web 34,
domaine 50, moteur 33; strings, lint and format green. Deployed: migration
`20260918020000_duel_prive_et_passages_nommes` on the hosted project, which also published the
one duel take the filter had held. The worker needs no deploy: only its comment changed.
**Build 29** below.

## Anonyme, VS, et la fin du duel portée comme un état (2026-09-18)

Roch's four questions on the duels and the Arena, answered before touching anything, then built.

- **« Anonyme N »** replaces « Passage N », which had replaced « Voix N » this morning. A vote is
  « une voix », so that was a collision; naming the line after the recording was my repair and he
  turned it down, rightly, because it reads as a name for something that has none. He picked
  « Anonyme » out of five candidates. The number stays so two lines are told apart.
- **Whose name appears is the person's to set**, and it now sits in both places it belongs:
  Réglages, as before, and on the feedback screen at the moment the passage is sent.
- **« VS » instead of « Contre ».** His question, and he is right: it is the common mark of a
  head-to-head and it is shorter, which also ends the truncation on a long name.
- **The two faces overlap on a diagonal**, the other person in front, the empty seat as a dashed
  ring. The « R » he saw was Rebecca's initial, drawn because she has no profile photo; his own
  seat drew a generic mark and now carries his picture.
- **The end of a duel is a badge**, a check in green for a duel that was played out and a clock
  for one nobody answered, with the outcome on the line beside it. « Terminé · tu gagnes » said
  the state twice, once in the badge's place and once in words; the line now says « Tu gagnes ».

Departures from the mockup, recorded in docs/OPEN-INPUTS.md: it draws « Contre Karim » and a
plain grey status line, and it labels an anonymous take « Passage 12 ». The reason is the same
for all three: what a person reads on the card should say who they are facing, how the duel
stands, and whether a name exists, at a glance.

Verified: pgTAP `arene.sql` 162 green with the migration; mobile 102, server 119, web 34,
domaine 50, moteur 33; strings, lint and format green. Deployed: migration
`20260918030000_anonyme_dans_l_arene` on the hosted project, so the label is already « Anonyme »
on build 28. **Build 30 is uploaded** (04:37 local, « Upload completed with warnings », the usual
dSYM notes) with everything above; build 29 was archived and never sent, superseded by 30 the
same hour. Next build number: 31.

The upload taught the Organizer something worth keeping (docs/RUNBOOK.md): its buttons are
driven through the accessibility API (`osascript`, System Events, `click button "Distribute App"
of window "Archives"`), with no coordinates, no dependency on which display is attached, and no
need for Roch to be away from the Mac. The mouse route failed this time because the result sheet
of build 28's upload had been left open for nine hours and had stopped answering clicks and
keystrokes; Xcode had to be restarted. A sheet is dismissed in the same session as its upload
from now on.

## Le vote se voit, la lecture se suit, et le duel sait qui revient (2026-09-18)

Roch's six points, in order.

- **Le lien d'invitation, une fois utilisé.** Walked through every way a person can come back to
  it. Answering then reopening on the same device lands on the wait, or on the verdict with both
  answers to hear, and that already worked. Two cases lied. On another device the anonymous
  session cannot be recognised, and the page said « Quelqu'un a déjà répondu », which is a
  stranger's sentence to the person who answered: it says « Ce duel a déjà sa réponse » and tells
  them to reopen the link where they recorded. A closed duel said only that answers were no
  longer accepted: it now says the result went out by e-mail and where the two answers can be
  heard. Three cases are covered by tests on the page.
- **« voix » devient « votes ».** A vote is a vote. The word was doing two jobs since the
  ranking also named people « Voix N », and even after that label became « Anonyme », counting
  votes in « voix » made the number harder than it needs to be. The mockup's « 62 VOIX SUR 148 »
  is corrected in docs/STRINGS.md.
- **La lecture se suit.** One control now plays every recording in the app, on the Arena's
  ranking, on one's own passage, on the two seats of a duel and on the vote screen: a ring fills
  as the voice plays, so a person always knows where they are in something they cannot see. The
  share is computed from the take's own length, which every row already carries.
- **Les votes se voient.** They were a grey line of text under a name. The count is now a number
  in its own column, with its label under it, and one's own passage carries it in gold on the
  hero card.
- **Le classement avant le premier vote.** Roch asked twice whether being first for having
  spoken first made sense. It does not, and hiding the crowns was not enough: the order itself
  said « ranking ». While no passage has a vote the list is a feed, newest first, titled « Les
  passages de la semaine ». The number in « Anonyme N » is now the order of arrival, so a label
  never moves when the votes move, and a person can tell the voice they have heard from a new
  one.
- **L'écran de vote, refait.** It was a title, two letters and two buttons. It carries the day's
  listening as a bar against the allowance (`prises_ecoutees_par_jour`, the six Rebecca asked
  for, read from the database rather than written into the sentence), the subject on a gradient
  hero with « Anonymes jusqu'à ton vote », then two cards: a letter in a coloured disc, « Voix
  A » or « Voix B », the length as a chip, a 76 point play control with its progress ring, and
  the choice. Between them, a rule with « ou », as the mockup draws it.

Verified: pgTAP `arene.sql` 163 green with the migration (the arrival number holds when the
votes move); mobile 102, web 37 (three new cases on the invitation page), server 119, domaine 50,
moteur 33; strings, lint and format green. Deployed: migration
`20260918040000_numero_stable_et_ecoute_du_jour` on the hosted project. **Build 31 is uploaded**
(06:08 local). Its first attempt died on « xcodebuild encountered an error (69) » just after
« Checking completion status », on Apple's side, and the same archive went through unchanged on
the second. The whole upload ran through the accessibility interface while Roch was working on
the same Mac, with no mouse and no window brought forward, and the outcome was read from the
archive's own `Distributions.uploadEvent` record rather than from a screenshot
(docs/RUNBOOK.md). Next build number: 32.

## Bleu nuit sur bleu nuit, pour la sixième fois : le fond répond lui-même (2026-09-19)

Roch, on the Arena tab: what is that card under the subject, and why is part of it unreadable.
Both answers were mine to own.

- **The unreadable line** was the button « Voir le podium de la semaine dernière ». On a
  `Carte teinte="sombre"` (#0D2A4E) a `variante="secondaire"` button draws its label in
  `theme.texte`, bleu nuit, unless the caller passes `surFondSombre`. Nobody had. That is the
  sixth instance of the same fault: three were fixed on 2026-09-17 on the face-à-face screens,
  and three more were sitting in the app (this one, « Retour » on the podium screen, « Retour »
  on the debrief).
- **So the prop is no longer the answer.** `Carte` now declares the ground it paints through a
  context (`theme/FondSombre.tsx`), and `Bouton`, `Titre` and `PorteCompte` read it when the
  caller says nothing. A dark card makes its children light, a light card inside a dark screen
  puts the ink back, and a caller who states it explicitly still wins. The two dark screens whose
  buttons live outside any card declare the ground themselves. Four tests hold it
  (`__tests__/fondSombre.test.tsx`), which is what was missing: a colour on a colour is invisible
  to every check we had.
- **The card itself was placeholder-grade**: a label, a line of subject and an outlined button,
  for one gesture. It is a row now, the whole of it tappable, with a gold crown at the left, « Le
  podium de la semaine dernière » above the subject in guillemets, and a chevron. No button
  inside a card that is itself the button.

Verified: mobile 106 (four new), server 119, web 37, domaine 50, moteur 33; strings, lint and
format green. The debrief's « Retour » is in the other session's files; fixed there too, told
them, and they kept it. **Build 32 is uploaded** (« Upload completed with warnings », the usual
dSYM notes, its `Distributions.uploadEvent` record clean), driven through the accessibility
interface with no mouse. Next build number: 33.

## Le podium, refait : trois noms, trois médailles, un seul écran (2026-09-19)

Roch rated the podium two out of ten, asked for the winner to be named even without the opt-in,
and asked that the screen hold to one phone without scrolling.

- **The three of a closed week are named**, with their picture, whatever they chose. The plan's
  rule was « anonymity during the votes, names on the podium only for those who opted in ». The
  half that matters is the first: chapter 11 wants the vote anonymous so a week is not a
  popularity contest between people who know each other, and that concern lives entirely inside
  the open week. Once it closes, no vote can be swayed and there is nothing left to hear, so a
  name takes nothing away and gives the result its meaning. Below the podium, a line that chose
  anonymity keeps it. The switch of Réglages and of the publishing screen now says this before
  the person speaks, which is the part that makes it honest rather than a surprise.
- **It holds to one screen**, at 874 points and at 667. The result is centred in the space it
  has instead of hanging under the title, the rest of the ranking is one tap away rather than
  below the fold, and the sizes step down under 760 points (`serre`): title, avatars and
  pedestals. Checked by drawing the layout at both heights before writing it.
- **The screen itself.** Three steps standing on a gold ground, each carrying the person's
  picture inside a ring of their metal with a drawn medal on the corner, their name, their
  votes, and a pedestal whose height says the place; the winner's step glows the way the app's
  hero cards do; the title celebrates the person when they carried the week (« Tu as gagné la
  semaine. »), and the subject is quoted under it. An empty step stays empty rather than moving
  someone up.
- **The medal is drawn** (`components/Medaille.tsx`), not picked from an icon set: a disc with
  its own gradient, a rim and a highlight across the top, in gold, silver or bronze with the
  place in the metal's ink. The Arena's entry row wears the gold one in place of its flat crown.

Verified: pgTAP `arene.sql` 172 green with the migration (the three of a closed week named
whatever they chose, the fourth line keeping « Anonyme N », nothing named while the votes are
open); mobile 108 (the podium suite rewritten around the new screen), server 119, web 37,
domaine 50, moteur 33; strings, lint and format green. Deployed: migration
`20260919000000_le_podium_nomme_ses_trois` on the hosted project, so the closed week already
reads « Nounoush, Roch, Senyo ». **Build 33 is uploaded** (« Upload completed with warnings »,
its `Distributions.uploadEvent` record clean), driven through the accessibility interface with no
mouse. Next build number: 34.

## La couronne, les points de la semaine, et l'accueil qui compte juste (2026-09-19)

Six points from Roch, all on the same screen family: the podium's entry card, the winner, the line
about the deleted recordings, the reward for a week, and the home's points.

- **The crown came back on the Arena's entry card.** The previous round had replaced it with the
  gold medal bearing « 1 », for consistency with the steps. Roch: « can we be for real here? » He
  is right and the reasoning was backwards: on the podium the medals carry the place because three
  of them sit side by side, but that card is a door to a result, and a crown reads as « someone
  won » with nothing to decode. `components/Couronne.tsx` draws it: a gold gradient, a highlight
  along the band and three stones, so it is the app's own object rather than an emoji or an icon
  set's glyph.
- **The winner is named and crowned on the podium.** The same crown stands over the first step,
  and the headline says who carried the week (« Nounoush gagne la semaine. », « Tu as gagné la
  semaine. » when it is the person reading). A week where nobody voted keeps the plain headline,
  and so does the rare line of someone who never set a first name at all.
- **Winning a week pays.** 100 points for the first place, 50 for the second, 25 for the third,
  credited by `recompenser_podium_arene()` when the rotation closes the week, at motif
  `podium_arene` and reference `<sujet>:<utilisateur>`, so a rotation that runs twice pays once. A
  place with zero votes is paid nothing: being alone on a subject is not winning it. Chapter 6
  pays a défi and a vote and says nothing about the Arena, so the three amounts are mine and live
  in the configuration for Rebecca to move (`docs/OPEN-INPUTS.md`). The ranking line now carries
  `points`, and each paid step shows « +100 pts ».
- **The line about the deleted recordings is gone** from the podium. It was true and it was the
  third telling: the publishing screen and Réglages both say it before the person speaks, which is
  when it can still change what they do. On the screen that celebrates a result it was a receipt.
  The rule is now written in `docs/STRINGS.md` under stacked reassurance.
- **The home counts what it says it counts.** The points tile shows `cette_semaine` from
  `mes_points()`, which is the sum of the positive ledger movements of the last seven days, not a
  placeholder, with a gold bolt and « Pas encore de points cette semaine » when it is zero. The
  header's two counters are now buttons: the total points, with a bolt, opens Récompenses, and the
  streak, with its flame, opens Progrès.

Verified: pgTAP `arene.sql` 179 green against the hosted project with the new migration (the
podium pays 100, 50 and 25, a zero-vote place is paid nothing, a second rotation pays nothing
more, and the ranking reads the amounts back). Mobile 111, server 119, web 37, domaine 50, moteur
33; strings, lint, typecheck and format green. Two bugs were found by writing the tests first: an
unqualified `utilisateur_id` in the ledger lookup bound to the ledger's own column and matched
every row, and an assertion keyed on `rang = 1` was luck, because `paire_a_voter()` draws its pair
with `random()`. Deployed: migration `20260919010000_la_semaine_recompense_ses_trois` on the
hosted project.

The week that closed this morning at 06:05 closed before the function existed, so it had been
paid nothing: `recompenser_podium_arene` was called once by hand on that subject, and the hosted
podium now reads « Nounoush 2 votes +100 pts, Roch 1 vote +50 pts, Senyo 0 vote » with nothing paid
to the third, which is the rule. A second call added no row.

One sentence of the home tile was false and the build that carries the round found it: the tile
showed « Tes points commencent à ton premier défi relevé. » to anyone whose last seven days paid
nothing, including someone sitting on three hundred points. A week with nothing in it is not an
account with nothing in it, so the two states are told apart in `services/pointsVue.ts`
(`etatSemaine`, three tests): the gain, « Rien gagné cette semaine. », and the invitation, which
only an account that has never been paid reads. `pointsSolde` and `pointsSemaine` were left over
from the previous tile and are gone.

**Build 35 is uploaded** (13:16 local, « Upload succeeded » from the command line: the account was
visible in the build tools today, so no Organizer and no clicks). It is 35 and not 34 because App
Store Connect refused 34 with « The bundle version must be higher than the previously uploaded
version: 34 »: a build carrying that number had already reached it from somewhere other than this
Mac, whose archives stop at 33. So the number to trust is the one App Store Connect answers, not
the one the local archives suggest. **Build 36 is uploaded** (13:44, « Upload succeeded » from the command line). It carries the crown
on the podium's first step, which build 35 did not: the entry card had it and the podium still had
the medal bearing « 1 », the very thing that had been refused a screen earlier. It also carries the
home tile's two empty states. Next build number: 37.

## Le face-à-face coupait la parole, et l'écran ne le disait pas (2026-09-19)

Roch, sur son téléphone : « je n'ai même pas fini de parler, l'IA commence à parler », et quand
il reprend la parole « c'est le bordel complet ». Noté moins cinq sur dix. Lu dans le code, la
cause est une seule et elle explique tout.

**Deux décideurs pour un seul tour de parole.** La transcription tournait avec la détection de
voix d'OpenAI réglée à 700 ms de silence. À chaque pause, le fournisseur fermait la phrase, le
serveur prenait ça pour la fin du tour et Rétor répondait à un demi-argument. L'application, elle,
n'était prévenue de rien : elle continuait d'afficher « À toi de parler » et d'envoyer du son que
le serveur jetait, parce que le tour était fermé. Trois pauses, trois tours, trois réponses à des
bouts de phrase. Rien dans l'écran ne permettait de le voir, et rien ne permettait de couper Rétor.

Ce qui a changé :

- **Le serveur décide seul, et le dit.** Protocole version 2 : `a_toi` et `a_retor` déplacent la
  parole, `parole` annonce le silence en cours avec ce qu'il lui reste, `mon_tour` renvoie à
  l'écran le tour de la personne tel qu'il a été écrit. La transcription ne ferme plus rien : elle
  rapporte, et les morceaux s'additionnent dans un seul tour, pauses comprises.
- **Le serveur écoute le silence lui-même**, sur les trames qu'il reçoit, avec un seuil qui suit le
  bruit de la pièce. C'est la deuxième leçon de la journée : après un tour fermé au bouton, la
  détection du fournisseur se tait complètement et n'annonce plus ni parole ni silence (déjà vu le
  13 septembre, revu ce soir quand un deuxième tour n'est jamais passé). Une fonction qui dépend
  de ça ne marche qu'un tour sur deux.
- **2,2 secondes de silence donnent la parole**, réglables par Rebecca
  (`silence_fin_tour_debat_ms`). Le silence se voit : il remplit le bouton « J'ai fini » pendant
  qu'il court, et un mot le vide.
- **On peut couper Rétor** pendant qu'il parle, comme on coupe quelqu'un : sa voix s'arrête là,
  la parole revient, et ce qu'il avait dit reste dans l'échange.
- **L'écran, refait.** Le fil montre les deux voix, l'onde dit que le micro entend, le temps de
  parole restant est un anneau, la thèse est toujours sous les yeux, et terminer la session
  demande confirmation au lieu d'être un bouton nu à côté des autres.
- **Autour** : l'écran de préparation marque la thèse choisie d'une coche et met le ton de Rétor
  dedans, le débrief ouvre la transcription du débat d'un geste.

Vérifié contre le serveur déployé, avec les vrais fournisseurs
(`node supabase/tests/verif-face-a-face.mjs`) : une pause d'une seconde au milieu d'un argument ne
donne pas la parole ; le tour écrit garde la moitié d'avant et celle d'après ; le bouton donne la
parole quand la personne le décide ; un silence qui dure la donne une seule fois et le serveur dit
que c'est le silence ; Rétor répond 1,6 s après la fin de parole ; lui couper la parole arrête sa
voix et rend la main ; quatre tours écrits dans l'ordre, session close, mois décompté d'une, débrief
écrit. Tests : serveur 49 sur le face-à-face (dont dix sur la seule question de qui a la parole),
mobile 125 (dont dix sur l'écran), plus typecheck, lint, strings et format. Déployé : migration
`20260919020000_le_silence_qui_donne_la_parole` et Fly. **Build 37 est parti** (18:22, « Upload
succeeded » en ligne de commande).

Une dernière chose, trouvée en relisant les cas : l'horloge du temps de parole ne bougeait
qu'entre deux tours, donc elle restait figée pendant tout un argument, et le plafond d'une session
ne tombait qu'à la fin d'un tour, si long soit-il. Le serveur compte maintenant la parole à la
trame et envoie le temps chaque seconde ; quand le plafond tombe au milieu, le tour se ferme là et
l'écran dit pourquoi. Vérifié contre Fly : six points d'horloge, de 179 à 173,4 s, pendant que la
personne parlait. **Build 38 est parti** (18:34, « Upload succeeded ») avec la ligne qui le dit à l'écran ; les
chaînes neuves ont été relues dans le paquet archivé, en UTF-16 comme Hermes range tout ce qui
porte un accent. Prochain numéro : 39.

## Le face-à-face, deuxième passe : la parole ne se prend plus toute seule (2026-09-19, soir)

Roch, sur le build de l'après-midi, captures à l'appui : Rétor répond au milieu d'une phrase, et
surtout **Rétor ne dit que ses deux premiers mots** avant de s'arrêter. Deux causes, dont une
posée le matin même.

- **La voix coupée, c'était moi.** Le serveur envoie la réponse de Rétor en une seconde ou deux ;
  la dire à voix haute en prend dix. En rendant la parole, l'écran vidait la file de lecture
  (`taire()`), donc la phrase s'arrêtait là où elle en était. L'application sait maintenant
  combien de voix il lui reste à dire, garde la main de Rétor jusqu'au bout, et n'ouvre le micro
  qu'à ce moment. Vider la file redevient ce qu'elle doit être : le geste de quelqu'un qui coupe
  la parole.
- **Le silence ne prend plus la parole, sauf si on le lui demande.** 2,2 s suffisaient à couper
  quelqu'un qui cherche son mot, et personne ne devrait avoir à surveiller un compte à rebours en
  argumentant. Par défaut, **la parole reste à la personne jusqu'à ce qu'elle dise qu'elle a
  fini**. Une pilule « Mains libres » dans le panneau rend le passage automatique à qui le veut,
  et l'écran l'annonce alors comme avant. La règle est écrite sur l'écran, au premier tour :
  « Tu gardes la parole tant que tu veux. Appuie sur « J'ai fini » quand tu as terminé. »
- **Rétor ne commente plus la forme.** Sur des tours coupés il répondait « tu évites le fond »,
  « dire OK ne répond pas », « ton argument ne vaut rien ». Son prompt le lui interdit maintenant
  nommément, et lui demande, quand la personne n'a rien avancé, une seule question courte sur le
  sujet.

Vérifié contre le serveur déployé : sans les mains libres, quatre secondes de silence ne donnent
rien ; avec, le silence donne la parole une fois et le serveur dit que c'est lui ; le reste de la
chaîne (pause d'une seconde, bouton, horloge, coupure de Rétor, débrief) est repassé entier.
Mobile 132 tests, serveur 53 sur le face-à-face. **Build 39 est parti** (19:15, « Upload
succeeded »). Prochain numéro : 40.

## La voix de Rétor se choisit (2026-09-20)

Roch a demandé d'où venait la voix et si on pouvait en avoir d'autres. Elle venait de mon choix
en écrivant le code : la voix « onyx » du modèle de synthèse d'OpenAI, avec une consigne de
diction. Rien ne l'imposait.

La personne choisit maintenant, sur l'écran de préparation, à côté du sujet et du ton : un homme
ou une femme. La colonne `debats.voix_adversaire` garde ce qu'elle a demandé, pas le nom de la
voix du fournisseur, et une valeur inconnue retombe sur la voix par défaut au lieu de refuser un
débat. Ça ne coûte pas un centime de plus : même modèle, même facturation.

Sur le fond de sa question, une voix qui sonne humaine ne se fabrique pas avec de la synthèse :
c'est un modèle qui entend et répond directement en voix. Le chiffrage est parti à Rebecca dans un
document à part, et la surprise est qu'en version économique ce serait au prix d'aujourd'hui.

Vérifié : pgTAP `face_a_face.sql` 94 assertions contre le projet hébergé avec la migration
`20260920000000_la_voix_de_retor_se_choisit` (la voix choisie est celle qui est gardée, une voix
inconnue ne bloque rien), trois tests sur la correspondance voix demandée / voix appelée chez le
fournisseur, et tout le reste vert. Déployé sur Fly. **Build 40 est parti** (06:30, « Upload
succeeded »). Prochain numéro : 41.

## L'écran d'avant le débat, refait (2026-09-20)

Roch : moins dix sur dix, avec en référence deux écrans qu'il note lui-même cinq sur dix. Ce qu'il
y a à prendre dedans, c'est la hiérarchie : une seule décision à la fois, le contradicteur présenté
comme un personnage, et ce que la session coûte dit là où on appuie. Ce qu'il n'y a pas à prendre,
c'est ce que nous ne faisons pas.

L'écran porte maintenant une décision et deux réglages, dans cet ordre.

- **Une thèse à la fois, lue en entier**, entre guillemets, avec « Une autre » et « Écrire la
  mienne » sous elle. Trois cartes côte à côte, c'est une liste qu'on survole ; une thèse, c'est
  une phrase qu'on pèse pour savoir si on saura la contredire. La banque est chargée à douze et
  tourne sur place.
- **Rétor a sa carte et sa marque** (`components/MarqueRetor.tsx`) : la bulle de Bulle retournée,
  la queue à droite, en or sur bleu nuit et sans visage. Bulle est LEQ qui parle à la personne ;
  Rétor est la voix d'en face, et ce n'est pas une mascotte.
- **Son ton est dit dans les mots que le serveur lui envoie** : choisir « Académique » affiche
  « Il demande des définitions et distingue les notions », qui est exactement la consigne
  transmise. Le ton suggéré par Rebecca sur la thèse est celui qui s'applique tant que la personne
  n'en choisit pas un autre.
- **Sa voix** est là aussi, homme ou femme.
- **Le pied** dit le temps de parole, la formule, puis le bouton, puis la promesse sur la voix.

Rien d'inventé, et c'est la moitié du travail : pas de thème sur une thèse (la table n'en a pas),
pas de points pour un débat (un débat n'en rapporte pas), pas de nombre de tours (rien ne les
plafonne). La promesse qui était dite deux fois sur le même écran est dite une fois, dans la carte
de Rétor. Cinq chaînes mortes sont sorties de `fr.ts`.

Vérifié : dix tests sur cet écran, qui n'en avait aucun (la thèse lue en entier, une autre sans
jamais en montrer deux, le ton dit et emporté, la voix emportée, la banque vide qui ouvre sur le
champ, le temps et la formule, et l'absence de points, de tours et de thèmes). Mobile 142 au
total, tout le reste vert. Au passage : dans cette version de la bibliothèque de test, `render`
est asynchrone, et ne pas l'attendre donne un objet sans aucune requête. **Build 41 est parti**
(09:10, « Upload succeeded »).

**Ce n'était pas cet écran.** Roch parlait de l'onglet Face-à-face dans L'Arène, la porte : une
carte bleu pâle, une phrase, un bouton, et les deux tiers de l'écran vides dessous. Refaite avec
ce que la personne possède déjà : la carte de Rétor avec sa marque, ce qu'il fait, le bouton et
les sessions du mois ; puis ses face-à-face tenus, chacun ouvrant son débrief (lecture directe de
ses propres lignes, personne d'autre ne les lit, migration 0015) ; et pour qui n'en a jamais tenu,
ce qui va se passer en trois lignes, le seul texte qui disparaît dès qu'il n'est plus vrai. Une
session encore ouverte transforme le bouton en « Reprendre le débat » et sort de la liste des
débats passés. Six tests sur cette porte, 148 au total. Prochain numéro : 42.

## iOS 27 refusait d'ouvrir LEQ (2026-10-10)

Roch, iPhone en iOS 27.0.1, build 42 : l'app se fermait avant le premier écran. Les deux rapports
de plantage, tirés directement du téléphone (`xcrun devicectl … systemCrashLogs`), disent la même
chose : `EXC_BREAKPOINT` dans `_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`.
iOS 27 refuse de lancer une app qui n'a pas adopté le cycle de vie par scènes, et LEQ ouvrait encore
sa fenêtre depuis l'app delegate. Rien dans notre code : le modèle natif d'Expo.

- Expo passe de 57.0.20 à 57.0.27, qui apporte `ExpoAppSceneDelegate` (« Required by iOS 27 »).
- Le modèle de SDK 57 ne le branche pas : `apps/mobile/plugins/avecScenes.js` le fait à chaque
  prebuild. Info.plist déclare une scène dont le délégué est celui d'Expo ; l'app delegate crée
  toujours la fabrique de React Native, se déclare fournisseur, et n'ouvre plus de fenêtre lui-même.
  Chaque modification s'accroche au texte du modèle et casse le prebuild si le modèle change, plutôt
  que de livrer une app qui ne démarre pas.
- Les liens (connexion Google, liens profonds) passent toujours : le délégué de scène les renvoie à
  l'app delegate.

Vérifié : l'app construite en Release démarre sur un simulateur iOS 27.0 et affiche l'accueil ; 148
tests mobiles et le reste verts. La preuve sur le téléphone de Roch passe par le build 43.

## Les règles du parcours, dans l'espace de Rebecca (2026-10-10)

Le parcours se construisait dans l'ordre de la banque, le même pour tout le monde : le générateur
attendait des règles qui n'existaient nulle part. Rebecca les écrit maintenant elle-même, page
« Règles du parcours ».

- `defis.obligatoire` (« Pour tout le monde », vrai par défaut) : décoché, un défi n'entre dans un
  parcours que si une règle l'ajoute. L'interrupteur est dans la fiche du défi, le badge « Réservé
  aux règles » dans la liste.
- `regles_parcours` : si une réponse de l'accueil, ou une mesure du diagnostic au-dessus ou en
  dessous d'une valeur, alors ajouter le défi, ou l'ajouter en tête de son acte.
- `obtenir_parcours()` compose désormais le parcours (`composer_parcours`) ; l'aperçu de la page
  (`apercu_parcours`) passe par la même fonction, donc ce que Rebecca voit est ce qu'une personne
  reçoit. La page signale un défi réservé qu'aucune règle n'ajoute et un acte sans défi pour tout
  le monde.
- La forme des règles est une décision à moi, notée dans `docs/OPEN-INPUTS.md`.

Vérifié : `supabase/tests/regles_parcours.sql` 24/24 sur le projet hébergé (règle de réponse, règle
de mesure, acte jamais vide, reconstruction unique quand le diagnostic arrive, parcours en cours
intact, aucune lecture pour une personne), `npm run check` vert, page déployée et relue sur Fly.
`supabase/tests/parcours.sql` échoue sur trois lignes tant que les limites de test sont levées
(une étape par jour, trois essais) : c'est attendu, et ça repasse avec `--eteindre`.

## Rebecca dicte ses règles (2026-10-10)

Deuxième façon d'écrire une règle, à côté du formulaire : « Dicter des règles ». Rebecca parle (ou
écrit) comme elle l'expliquerait à une collègue ; le serveur transcrit (Whisper), puis `gpt-4.1`
traduit chaque phrase en règle sur sa banque de défis, avec ses mots cités. Elle coche ce qu'elle
garde ; rien n'est écrit avant. Ce qu'aucune règle ne sait dire revient cité sous « Pas transformé
en règle ».

- Serveur : `POST /admin-api/dicter-regles` (processus temps-reel), réservé au rôle admin du jeton,
  `apps/serveur/src/regles/dicter.ts`. Chaque proposition est vérifiée contre la banque et le
  contrat d'une règle avant d'être montrée ; une règle identique à une règle enregistrée est
  marquée « Déjà dans tes règles ».
- Admin : `apps/admin/src/pages/parcours/Dictee.tsx`, micro du navigateur (5 min au plus).

Vérifié sur Fly : une voix française jouée dans le micro de Chrome donne les bonnes règles, avec
la bonne mesure et le bon seuil ; « réservé aux règles » vient toujours avec la règle qui donne le
défi (3 essais sur 3).

## Le passage écran par écran, avec un compte qui a des prises (2026-10-10)

Roch a montré « Avec Rebecca » avec une carte « En construction » et une heure en tête-à-tête qui
ne menait nulle part, après que je lui avais dit l'application construite. Construit voulait dire
« ça marche », pas « ça se livre ». Chaque écran a été repris, d'abord par le texte
(`npm run ecrans`), puis sur le simulateur avec `compte-ecrans.mjs`, un compte qui a une prise de
départ et un défi analysés par le serveur déployé.

Corrigé :

- **Connexion par e-mail sur un nouveau téléphone** : « J'ai déjà un compte » attachait l'adresse au
  profil anonyme du téléphone, ce que Supabase refuse pour une adresse déjà inscrite. Personne
  inscrit par e-mail ne pouvait revenir, et l'écran accusait la connexion. Le code de connexion
  part maintenant vers le compte existant (`signInWithOtp`, `shouldCreateUser: false`), une adresse
  inconnue le dit, et « Garder mon profil » avec une adresse déjà prise mène au compte qui l'a.
- Plus aucune promesse à l'écran : « En construction », « bientôt », « arrivera avec Rebecca »,
  « On te préviendra », la puce « Bientôt » de la formule Complet (qui ne s'achète pas encore).
- L'heure en tête-à-tête se réserve (`lien_reservation_rebecca`, son site par défaut).
- Défis : un défi relevé ouvre son retour, le titre de l'acte ouvre sa page et chaque ligne de
  celle-ci ouvre son retour ou son brief.
- Aujourd'hui : plus de carte « Pas de sujet cette semaine » ; Progrès : « 29 s de parole » au
  lieu de « 0 min », pas de « 1 → 1 » sur une seule semaine ; Récompenses : la description sous
  le titre ; pluriels (« 1 relevé », « 1 jour de suite ») ; « e-mail » ne se coupe plus.
- « Tes réponses personnalisent ton retour » était faux : elles construisent le parcours.

Ce qui reste, et à qui :

- **Rebecca** : de nouveaux sujets d'Arène (les quatre provisoires sont épuisés depuis le
  2026-10-10 03:05, l'Arène est vide), sa grille (sans elle, pas de note ni de vainqueur de duel),
  valider ses défis (« Consigne provisoire » partout), ses récompenses, sa photo à la place du « R ».
- **Roch** : RevenueCat, pour que la formule Complet s'achète et que sa carte revienne.
- **Moi** : proposer des sujets au duel au lieu d'un champ vide ; la passe Android.

**Build 44 est envoyé** (2026-10-10, 17 h 21, ligne de commande) avec toutes ces corrections. Prochain numéro : 45.

## Le chargement, Rebecca, et ses annonces (2026-10-10, soir)

Roch : l'Arène qui affiche « Chargement » (-5/10), la page « Avec Rebecca » (-20/10, la photo de
son annonce absente), un « R » à la place du visage de Rebecca. La barre est désormais écrite :
au-dessus des meilleures applications du monde, pour chaque écran et chaque état.

- **Plus aucun « Chargement » à l'écran.** Les données de chaque onglet sont demandées dès que
  l'application s'ouvre (`components/Prechargement.tsx`), et ce qui doit encore attendre montre
  la forme du contenu qui arrive, en douce pulsation, immobile si la personne a réduit les
  animations (`components/ui/Squelette.tsx`), après 140 ms pour ne jamais clignoter.
- **L'Arène restait plusieurs secondes en chargement** sans sujet ouvert : la base répond alors une
  ligne dont tous les champs sont nuls, l'application la prenait pour une erreur et réessayait.
  Corrigé (`premiereLigne`), et le podium de la semaine qui vient de finir s'affiche entre deux
  sujets.
- **Rebecca a un visage** : son portrait et sa photo au Pont du Gard, tirés de liebeneloquence.com
  (`assets/rebecca/`). La carte d'Aujourd'hui est une grande carte photo ; sa page s'ouvre sur la
  scène en plein écran, l'heure en tête-à-tête porte son portrait, chaque annonce montre sa photo.

**Build 45 est envoyé** (Organizer, la ligne de commande ayant perdu le compte) avec ces changements. Prochain numéro : 46.

**La barre d'onglets est en verre** (Liquid Glass sur iOS 26 et plus, flou système avant, `expo-glass-effect` et `expo-blur`) : le contenu défile visiblement derrière, comme dans les barres d'Apple. Elle était crème à 94 % d'opacité. Build 46.

## Les annonces partent à tout le monde (2026-10-10)

La première annonce de Roch visait l'Île-de-France et n'est partie sur aucun téléphone : 16 comptes
sur 17 n'ont jamais choisi de région. Roch : une annonce va à toutes les personnes qui ont
l'application, qui peuvent voyager, avoir de la famille sur place ou prévoir d'y aller. Le filtre
par région était ma proposition (OPEN-INPUTS, « proposed, awaiting objection ») ; il est retiré du
serveur, de l'espace d'administration et des Réglages. Avec : le lecteur mort « Son enregistrement
n'est plus disponible » d'un duel terminé. **Build 47 est envoyé** ; serveur et administration déployés. Prochain numéro : 48.

## « Mes récompenses », refaite (2026-10-11)

Roch : -35/10. C'était une tuile orange, une liste de rangées blanches identiques avec une barre
fine, et deux phrases grises qui expliquaient la boutique. Maintenant : les points en grand sur
bleu nuit avec la récompense vers laquelle ils vont et ce que rapportent un défi et un vote (lus
dans la configuration) ; l'heure avec Rebecca en carte or avec son portrait ; chaque récompense en
carte à visuel (sa photo, ou une couleur et une icône par type), prix, progression et « Échanger »
dès qu'elle est atteinte ; l'historique avec des statuts en couleur ; une bande givrée sous la
barre d'état une fois le haut dépassé. La mention « Récompenses provisoires » ne s'affiche plus
dans l'application : Rebecca la voit dans son espace. Aussi : une adresse e-mail invalide dit
qu'elle l'est, au lieu d'accuser la connexion. **Build 48 est envoyé.** Prochain numéro : 49.

## Les fonctions, en direct (2026-10-11)

Roch, en essayant les interrupteurs : « Drapeaux » ne disait rien (devenu « Fonctions ») ; couper
l'Arène retirait tout l'onglet, duels et face-à-face compris (l'onglet reste tant qu'une des trois
parties est en ligne, et « Le sujet » seul disparaît) ; un changement n'arrivait qu'au prochain
lancement ou en tirant l'accueil vers le bas (les tables `drapeaux` et `configuration` sont dans la
publication temps réel, l'application recharge dès qu'une ligne change, mesuré à 227 ms, et relit
les deux au retour au premier plan). Configuration : chaque réglage dans les mots de Rebecca, 25
mots béquilles. **Build 49 est envoyé.** Prochain numéro : 50.

## Le débrief du face-à-face dit qui gagne, et pourquoi (2026-10-11)

Rebecca, après avoir essayé : le débrief « montre juste les textes, pas l'analyse », et rien ne dit
si on a gagné ou perdu. Elle avait raison. Les quatre débats terminés avaient bien un débrief, mais
le modèle avait pour consigne de citer « les moments qui ont compté » : la note se lisait comme la
transcription rejouée, sans dire ce qui avait marché ni pourquoi. La maquette (E4) demandait déjà
plus : chaque moment titré, cité, expliqué, puis un levier.

- **Le verdict de l'analyse** : toi, Rétor ou égalité, avec la raison en une phrase, sous les deux
  côtés de la table et une couronne sur le vainqueur. Jugé sur le texte seul : arguments restés
  debout, objections laissées sans réponse, thèse tenue ou lâchée ; l'obstination de Rétor ne
  compte pas pour lui. Pas de verdict sous deux tours de la personne. C'est une décision à moi :
  aucun document ne demandait de vainqueur pour le face-à-face, Rebecca l'a demandé.
- **Une phrase sur l'ensemble, puis deux ou trois moments** : « Une force » ou « À reprendre », un
  titre, les mots cités avec le tour d'où ils viennent, et pourquoi ils comptent. Toucher un moment
  ouvre le débat à ce tour, éclairé. Puis le levier, titré, et le pont vers Rebecca.
- **Une citation est vérifiée avant d'être écrite** (`apps/serveur/src/debat/debrief.ts`) : elle
  doit être dans le tour indiqué, ou dans un autre tour qui la contient vraiment, sinon le moment
  tombe. Les phrases du modèle passent par les formes interdites de docs/STRINGS.md, une réécriture
  puis le tri ; les citations en sont exemptes, ce sont les mots de la personne ou de Rétor.
- **gpt-4.1** écrit le débrief (Rétor reste sur gpt-4.1-mini) : environ 1 500 jetons entrants et
  400 sortants par débat, moins d'un centime. Essayé sur deux débats inventés avant d'être
  branché ; le premier essai reprochait une concession à laquelle la personne avait répondu au
  tour suivant, d'où la règle « tout ce que tu affirmes doit être vrai au regard de toute la
  transcription ».
- **Les anciens builds lisent toujours une note** : la ligne garde `moments` (une phrase par moment)
  et `axe`, que le build 49 affiche comme avant.

Vérifié : serveur déployé (version 58) ; `node supabase/tests/compte-ecrans.mjs --debats` tient deux
débats par écrit sur le compte de test, le serveur déployé les débriefe (un gagné, un perdu) ; les
deux écrans parcourus sur le simulateur iOS 27, la citation touchée ouvre le bon tour ; le build 49
affiche la note simple sans erreur. Le Metro du port 8082 servait des fichiers périmés depuis le
matin (son observateur avait manqué les changements du jour) : relancé avec `--clear`.

**Build 50 est envoyé** (2026-10-11, archive en ligne de commande depuis un worktree propre,
envoi par l'Organizer : l'export en ligne de commande a de nouveau échoué sur « Failed to Use
Accounts »). Prochain numéro : 51.

## Les exercices, rangés par compétence, et dictés (2026-10-11)

Roch, sur la page « Exercices » : à quoi sont-ils liés, qui l'a décidé, et est-ce que ça marche ?
La réponse honnête : la règle vient du cahier (deux échecs sur une étape, puis un exercice ciblé),
le lien par « compétence » et les cinq exercices sont de moi et provisoires, et personne n'en voit
aujourd'hui : sans grille, toute prise analysée valide l'étape, donc personne n'échoue.

- **La page montre le lien** : une carte par compétence, dans l'ordre du parcours, avec ses défis
  et ses exercices. Une compétence dont les défis n'ont aucun exercice le dit (« Sans exercice »,
  « Après deux échecs sur ce défi, la personne le retente directement. ») et offre de le créer,
  compétence déjà remplie. Cinq compétences sur dix étaient dans ce cas.
- **La compétence se choisit dans une liste**, sur un exercice comme sur un défi, et elle est
  écrite en français (« Débit », plus « debit ») : l'application compare le mot exact, une faute
  de frappe cassait le lien sans rien dire. Migration `20261011120000_les_competences_en_francais`.
- **La clé technique n'est plus montrée**, ni sur un exercice ni sur un défi : prise du titre à la
  création, numérotée si elle est prise.
- **« Dicter des exercices »** : Rebecca parle ou écrit comme en séance, chaque exercice revient en
  brouillon qu'elle corrige, garde ou écarte ; ce qui n'est pas un exercice revient cité. Ce qu'elle
  garde est enregistré validé. Essayé sur le serveur déployé, rien enregistré.
- **Filtrer et chercher** (Roch : la liste se lisait mal) : « Toutes », « Sans exercice »,
  « Avec exercice » avec leur nombre, une recherche sur compétence, exercice et défi ; une
  compétence sans exercice tient sur une carte courte.
- **Une seule route pour l'assistant** : `POST /admin-api/assistant/:operation` (règles, exercices,
  et la grille de l'autre session), en flux pour qu'un brouillon long ne coupe pas derrière le proxy
  de Fly. La saisie au micro est un composant partagé de l'admin.

Reste ouvert, noté dans docs/OPEN-INPUTS.md : l'exercice suit la compétence du défi, pas ce qui
coince chez la personne ; l'exercice est un minuteur, rien n'est enregistré. Avec plusieurs
exercices sur une compétence, ils passent à tour de rôle d'un défi à l'autre (build 51), et
l'écran de l'exercice dit « À voix haute. » au lieu de « Bulle écoute. ».

## La grille s'écrit pour Rebecca, l'Arène ne s'éteint plus, les jeux arrivent (2026-10-11)

Suite aux retours de Rebecca transmis par Roch.

**La grille.** Elle attendait depuis septembre : une page de bandes et de poids ne se remplit pas
devant une page blanche. L'assistant (opération « grille » de la route partagée
`/admin-api/assistant/:operation`) écrit une grille complète, à partir de ce que l'application
sait (les quatorze mesures qu'une grille peut lire, avec leurs repères, les valeurs des vraies
prises quand il y en aura cinquante, le parcours, les décisions de septembre) et de ce que Rebecca
dit, s'il y a quelque chose. Elle est vérifiée comme l'éditeur la vérifierait, puis notée sur trois
profils mesurés : un débutant typique doit rester sous 18, une prise correcte passer le seuil sans
approcher du maximum, un orateur entraîné atteindre 26. Ce qui ne passe pas repart au modèle,
avec les notes par axe, deux fois au plus. Vérifié sur Fly : 25 s, six axes, débutant 15,3,
correct 22,3, entraîné 30 ; avec ses mots (« au-dessus de 170 c'est trop », « les silences au
milieu des phrases me gênent plus que les euh »), la note pleine s'arrête à 170 et les hésitations
pèsent double. Reste à faire : la vue dans /grille, quand la session qui parcourt l'espace avec
Roch aura rendu la page. Pour que la grille juge juste, le moteur mesure désormais silences tenus,
hésitations (silence tenu au milieu d'une phrase) et répétitions par minute de parole.

**L'Arène ne s'éteint plus.** Les quatre sujets provisoires étaient épuisés depuis le 10 octobre.
Quand aucun sujet neuf n'attend, la semaine reprend celui dont la dernière semaine est la plus
ancienne, comme une semaine à elle ; `etat_banque_arene()` dit à Rebecca combien de sujets neufs
restent. La rotation de midi a rouvert l'Arène (« Faut-il dire la vérité à tout prix ? »).

**Les jeux.** Un défi de format `jeu`, cinq mécaniques : les mots qui tombent, la phrase à trou,
le bon ordre (au doigt) ; sans euh, mots imposés (à voix haute). Le téléphone montre le résultat
à la fin de la partie, le serveur le recalcule avec la même fonction, valide l'étape et paie les
points. Six jeux provisoires dans les actes I et II ; l'éditeur de jeu est dans la fiche du défi.
Les jeux sont derrière le drapeau `jeux`, éteint : un build sans jeux ne lit pas un défi de format
`jeu`. Mes décisions (série, essais, parcours en cours qui suivent la banque) sont dans
`docs/OPEN-INPUTS.md`, « Games: my decisions ». Parcourus sur le simulateur iOS 27 avec le compte
de test (les jeux mis dans son seul parcours, `compte-ecrans.mjs --jeux`) contre le serveur
déployé : les trois jeux au doigt jusqu'à « Étape validée », sans euh et mots imposés par de vraies
prises analysées.

**Chaque « euh » est enfin compté.** Whisper écrivait l'hésitation « heu », qui n'est dans aucune
liste : aucun « euh » n'avait jamais été compté, dans aucune prise. La transcription reçoit une
consigne écrite comme on parle, et le moteur lit toute graphie de l'hésitation comme « euh ».
Vérifié : une prise avec hésitations les garde, une prise propre reste propre.

**Une semaine de l'Arène peut avoir un prix.** `sujets_arene.prix` (ce que gagne la première
place) et le règlement, un réglage que Rebecca écrit (`reglement_concours`). L'application montre
le prix sur la carte de la semaine et sur son podium seulement quand le règlement existe, avec le
lien vers lui et la phrase de la règle 5.3 d'Apple. `gagnant_semaine_arene()` donne à Rebecca le
prénom et l'adresse de la première place. Dans l'espace d'administration, tout se règle sur
« Sujets de l'Arène » : le règlement en tête de page, le prix dans la fiche de chaque semaine, la
gagnante ou le gagnant sur une semaine passée. Chaque saisie a son aperçu, dessiné aux tailles de
l'application : la carte de la semaine et le haut du podium sous le prix, la carte et l'écran du
règlement sous le règlement. L'aperçu a montré qu'un prix réel (« 2 heures de séance avec
Rebecca ») tenait mal dans une pilule : sur la carte, le prix a désormais son propre bloc, vérifié
sur le simulateur.

**Build 51 est envoyé** (les jeux, et l'exercice de rattrapage qui change à chaque défi). Prochain
numéro : 52, qui portera le prix de la semaine dans l'application. Le drapeau `jeux` reste éteint :
il s'allume quand Roch a dit oui au parcours qui suit la banque et que build 51 est installé.

**Hors de mon périmètre aujourd'hui** (session leq-a5, avec Roch) : la dictée de Rebecca sur
toutes les pages de contenu, les défis dictés avec questions de relance, « Proposer » sur les
sujets et les thèses. La suite de pgTAP `serie_points.sql` échoue sur « more than one row returned
by a subquery » avec ou sans mes migrations : une dérive des données de production, à reprendre.

## Un acte vide se supprime (2026-10-11)

Roch : un acte sans défi doit pouvoir être supprimé. Sur « Défis », chaque acte a une corbeille,
grisée tant qu'il contient des défis (la raison au survol : les déplacer d'abord), active quand il
est vide, avec une confirmation. `supprimer_modele_acte` (migration
`20261011150000_supprimer_un_acte_vide`, test `supabase/tests/actes.sql`, 8 ok) est réservée à
l'admin et refuse un acte qui contient encore un défi.

Rien n'est renuméroté : `modeles_actes.ordre` reste l'identité de l'acte, puisque les parcours
déjà construits et `completer_parcours` relient la banque à leurs copies par ce numéro. Une copie
vide de l'acte quitte les parcours ; une copie qui contient des étapes reste. Le numéro affiché
est la place de l'acte : dans l'admin dès maintenant, dans l'application avec le build 52 (carte,
page d'un acte, acte traversé, brief, aujourd'hui), parcouru sur le simulateur.

En le parcourant, un plantage : « cannot add postgres_changes callbacks for realtime:reglages
after subscribe() ». Les réglages en direct (build 49) se réabonnaient à chaque rafraîchissement
du jeton, et le client rendait le canal encore abonné du même nom ; le suivi d'une prise avait le
même défaut. Chaque abonnement a son propre nom (8f0b67a). Les builds 49 à 51 l'ont ; le 52 non.

## Les jeux en ligne (2026-10-11)

Roch ne voyait aucun jeu dans l'application : les six jeux étaient dans la banque, mais derrière
l'interrupteur « jeux », éteint en attendant son accord sur la règle qui fait entrer un défi
ajouté dans les parcours en cours. Et la page « Fonctions » ne montrait pas cet interrupteur : sa
liste de clés était écrite à la main dans l'admin ; elle vient maintenant du domaine.

Roch a dit oui, avec sa règle pour les jeux : un jeu placé avant l'étape où en est la personne
entre dans son parcours comme fait (sans points, sans tentative), même dans un acte traversé, et
reste jouable en entraînement ; le brief d'un tel jeu propose « Rejouer », jamais un résultat qui
n'existe pas. Un défi qui n'est pas un jeu se place toujours après l'étape en cours. Migration
`20261011170000_un_jeu_passe_est_fait`, `supabase/tests/jeux.sql` (33 ok).

À la mise en ligne, des jeux en double sur la carte : à l'ouverture, le préchargement et la carte
demandent le parcours en même temps, et les deux appels les ajoutaient. Le parcours est verrouillé
pendant l'ajout (`20261011180000`) ; les 6 étapes en double, dans un seul parcours de test anonyme
et jamais jouées, sont retirées avec l'accord de Roch, et un index unique sur
(parcours_id, defi_id) empêche une seconde copie (`20261011190000`). Vérifié sur le simulateur :
chaque jeu une fois.

## Les défis, redessinés comme un jeu (2026-10-11)

Roch : 0/10 pour l'expérience des défis, et Rebecca veut que la promesse soit le jeu (« je vais
jouer et apprendre en même temps », des mécaniques de mini-jeux sur 70 % des défis).

- **La carte** est une route de jeu : chaque étape est un bouton en relief qui s'enfonce. Faite :
  or, avec ses étoiles pour un jeu, une coche pour un défi vocal. À jouer : la couleur de son genre
  (bleu pour la voix, orange pour un jeu), plus grande, un halo et « C'est parti » au-dessus. À
  venir : pâle dans la teinte de son genre, son icône et un cadenas. Chaque mécanique de jeu et
  chaque format vocal a son icône (`services/iconesDefi.ts`). L'acte a sa barre de progression, et
  un trophée attend au bout de la route.
- **Le brief** s'ouvre sur une carte de niveau (`HeroNiveau`) dans la couleur du genre : le
  médaillon, la durée, les points en or, le nom, la place dans l'acte. Le bouton qui lance est une
  touche en relief (`Bouton relief`).
- **Les jeux** : les mots tombent en touches de piano blanches, chaque couloir sa couleur, une
  bonne prise s'allume en vert avec « +1 », un mot béquille en orange avec le cœur perdu ; les
  réponses de la phrase à trou et du bon ordre sont des touches blanches du même genre.

Parcouru sur le simulateur, y compris une étape faite et un jeu ouvert en aperçu (une retouche
temporaire, retirée avant chaque commit). Les règles qui jugent une partie n'ont pas bougé.

## Rebecca dicte un défi ou un jeu (2026-10-11)

Roch : qu'elle puisse dire son idée, voir ce que ça donne, confirmer, et créer. « Dicter un
défi » sur la page Défis (opération `defi` de `POST /admin-api/assistant/:operation`).

- Elle parle ou écrit. Le serveur (`apps/serveur/src/defis/dicter.ts`, gpt-4.1) rédige un défi
  complet : format, titre, consigne, durée, points et seuil par défaut de la configuration,
  compétence prise dans la liste, et pour un jeu tout son contenu écrit sur son thème. Les
  défauts de la banque comblent ce qu'elle ne dit pas ; l'acte, et le choix entre parler et
  jouer, ne sont jamais devinés : chacun revient en question (`QUESTIONS_BROUILLON_DEFI`).
- L'admin montre le défi tel que le téléphone l'affichera (la carte de niveau, la consigne ou la
  règle du jeu et ce qu'il faut pour gagner, avec les mots de l'application), le résumé de ce qui
  sera créé, une phrase sur son déroulé, et pour un jeu chaque mot, phrase, morceau ou sujet.
- Elle répond aux questions ou demande un changement, à voix haute ou par écrit, et le brouillon
  revient entier, mis à jour. « Créer le défi » reste éteint tant que les vérifications du
  formulaire le refusent ; « Modifier dans le formulaire » ouvre le formulaire complet rempli.
- Le contenu d'un jeu doit être du français irréprochable. Une phrase à trou ou un bon ordre rédigés
  passent une seconde lecture (gpt-5.5 ; gpt-4.1 et gpt-5.4-mini laissaient passer « Bien que tu
  as beaucoup travaillé ») qui ne renvoie que les éléments faux, corrigés, avec la raison ; le
  reste ne bouge pas. L'aperçu marque ce qui a été corrigé, et ce qui n'a pas pu l'être revient
  « à vérifier ». En code : une réponse ne prend la majuscule qu'en début de phrase, un mot à
  attraper n'est jamais un mot béquille.

Essayé en local puis sur le serveur déployé (un jeu des mots qui tombent pour l'acte 1, un
défi vocal sur les silences), sans rien créer dans la banque de Rebecca.

**Build 53** (les défis redessinés) est envoyé (2026-10-11, archive depuis un worktree propre,
envoi par l'Organizer une fois le Mac déverrouillé). Prochain numéro : 54.

## La coquille de l'admin, refaite (2026-10-11)

Roch : -30/10 pour l'espace d'administration vu dans son ensemble (un menu rectangulaire qu'on ne
peut pas replier, rien pour un petit écran). Le menu est une carte arrondie qui flotte, se replie
à ses icônes (choix gardé dans le navigateur, replié d'office sous 1240 px), et range les pages
par ce qu'on y fait (`apps/admin/src/navigation.ts`, une seule liste pour le menu, la recherche et
le chemin). Au-dessus de la page : le chemin, et « Aller à une page » (⌘K). Sous 900 px, le menu
est un tiroir. Vérifié à 1440, 1100, 768 et 390 px, sans défilement horizontal sur l'accueil, la
configuration, les utilisateurs, les exercices et les défis.

## Les jeux : la voix devient la manette (2026-10-24)

Réunion avec Rebecca : les défis partent dans sa communauté, l'onglet devient « Jeux », et le
mot qui revient est « gamifier ». Roch : la gamification est à -5/10, et le fait que Rebecca le
redise après qu'on l'a « fait » prouve que ce n'est pas réglé. Ce que le code montrait : trois
jeux sur cinq se jouent au doigt, les deux autres sont une prise jugée après coup, aucun son,
rien à l'écran ne réagit à la voix pendant qu'elle parle. Le parti pris, écrit dans
`docs/JEUX.md` : la voix est la manette, en direct, devant un public qui réagit.

- **Ce que le téléphone entend, mesuré sur de la parole réelle** (interviews de France Culture,
  Whisper comme référence) : parole et silence (86 % d'accord), volume, hauteur et mélodie à
  10 ms près ; chaque mot par Apple sur le téléphone, 0,1 à 0,2 s après qu'il est dit. Le « euh »
  ne s'entend pas en direct (Apple ne l'écrit jamais, sa forme ressemble à n'importe quelle
  syllabe) : il se juge par phrase, par Whisper, environ 2 s après. Les chiffres sont dans
  `docs/JEUX.md`.
- **Le moteur d'écoute** : `apps/mobile/src/services/ecoute.ts` (pur, 9 tests sur des signaux
  connus), `mots.ts` (les mots, les expressions à attraper, le prompteur, 8 tests), `microJeu.ts`
  (le micro d'un jeu : rien n'est écrit, rien ne quitte le téléphone).
- **Le module natif** `apps/mobile/modules/leq-ecoute` : SpeechAnalyzer d'Apple (iOS 26+), et
  l'ancien SFSpeechRecognizer sur le téléphone ailleurs. SpeechAnalyzer ne tourne jamais sur le
  simulateur (« 0 langues ») ; l'ancien, si. Vérifié sur le simulateur avec une voix jouée par
  le haut-parleur du Mac : phrases et pauses aux bons endroits, et « pour moi la vie idéale c'est
  une ville ou en fait on peut tout faire à pied… ». Nouveau texte d'autorisation iOS :
  « Pour reconnaître tes mots pendant les jeux. »
- **Expo 57.0.27 → 57.0.31.** Xcode 27.1 (Swift 6.4, installé le 2026-10-18) ne compilait plus
  rien qui importe ExpoModulesCore ; `expo-modules-jsi` 57.1.3 (21 octobre) le corrige. Le build
  54 aurait échoué de toute façon.
- **Compte OpenAI : réglé.** Le crédit épuisé vu le 2026-10-24 vers 3 h a été rechargé (solde
  vérifié par Roch le 2026-11-01) ; les journaux du serveur ne montrent aucune erreur de crédit.

**« En direct » jouable (2026-10-24, soir).** L'onglet « Jeux » (à côté de « Défis » tant que le
jeu n'est pas validé), le conducteur du chapitre 1, et un segment de bout en bout : compte à
rebours sur le micro ouvert, lumière rouge, public qui monte et part selon la voix, chat, alerte
de blanc, résultat qui nomme le moment qui a coûté le plus, « Rejouer ». L'animatrice ouvre la
bouche à chaque syllabe de la personne (vérifié image par image sur le simulateur). Un segment qui
compte des mots et n'en a entendu aucun ne donne pas l'objectif sur les mots et le dit.

**La police n'avait pas l'espace fine.** Manrope n'a pas de glyphe pour l'espace fine insécable
(U+202F) que la règle 12 de STRINGS.md met avant « ? » et dans les « » : iOS la dessinait parfois
sans largeur (« 1150 », « «du coup» »), sur tous les écrans de l'app. Les quatre graisses sont
désormais embarquées dans `apps/mobile/assets/polices` avec l'espace fine ajoutée (un huitième de
cadratin, licence OFL jointe), chargées par `app/_layout.tsx` sous les mêmes noms.

**Le simulateur ne reconnaît plus les mots** après une première fois (« Failed to initialize
recognizer », le modèle local du simulateur manque) : le chemin des mots a été vu une fois de bout
en bout sur le simulateur et SpeechAnalyzer sur le Mac ; le téléphone de Roch tranchera.

**Build 54 envoyé** (2026-10-24, 21 h 40 heure de Roch, Organizer, « Upload completed with
warnings », l'archive dit « Uploaded »), archivé depuis un worktree à `e19a75c` avec
`EXPO_USE_PRECOMPILED_MODULES=0`. Il porte l'onglet « Jeux » et les six segments d'« En direct »,
à côté de « Défis ». À voir sur le téléphone : les mots par SpeechAnalyzer dans l'app (« Sans
béquille », « Le prompteur »), le son et les vibrations. Prochain numéro : 55.

Suite : ce que Roch et Rebecca diront en jouant au build 54 ; puis « Jeux » à la place de
« Défis », l'accueil dans le même esprit, le « euh » par phrase, les chapitres 2 et 3.

## La Ville (2026-11-01)

Roch, le 2026-11-01 : la gamification reste à -5/10 ; les jeux deviennent une ville en 3D où l'on
parle pour gagner, avec cinq fois plus de contenu avant le lancement. Le dessin est dans
`docs/VILLE.md`, le plan approuvé sur la page « Plan de La Ville », les écrans sur le canevas
« LEQ La Ville ».

- **La 3D tourne dans une vue web** (`packages/ville`, three.js) : 57 images par seconde mesurées
  sur l'iPhone 15 de Roch, quand expo-gl plafonnait à 30 avec 1 Go de mémoire. Treize lieux, les
  décors intérieurs, les personnages qui parlent, hochent la tête, notent, et une foule qui vient
  ou s'en va.
- **Ce qui est dit est jugé phrase par phrase** par un modèle (`/ville/phrase`) : 30 plaidoiries
  sur 30 bien lues, contre 13 sur 30 par mots-clés. Les réactions à l'écran et le verdict viennent
  de la même lecture.
- **Quatorze mécaniques** (dont cinq sans parler), quatre difficultés par scène, cinq carrières
  à cinq rangs, les points « ville » payés une fois par scène et par difficulté, la série
  comptée par une scène parlée (`ma_ville()`, `scenarios_activite()`, le grand livre `parties`).
- **214 scènes, 83 personnages, 45 activités**, écrites par six agents d'après
  `docs/VILLE-CONTENU.md`, vérifiées par `generer.mjs` (schémas, places des décors, règles
  d'écriture) ; toutes `provisoire`. Rejouées avec les 72 migrations sur PGlite
  (`supabase/tests/rejouer-pglite.mjs`), puis poussées sur le projet hébergé le 2026-11-01.
- **Le serveur** (`/ville/phrase`, `/ville/replique`, `/ville/voix`, `/ville/rendez-vous`) est
  déployé sur Fly le 2026-11-01 ; les routes répondent derrière la connexion.
- **L'application** : l'onglet La Ville (drapeau `ville`, éteint) à la place de Défis et Jeux, la
  fiche de chaque lieu, les scènes d'une activité, le déroulé d'une scène et ses quatorze étapes,
  le résultat, le personnage, « Ton vrai rendez-vous », les cas d'échec (micro coupé, mots non
  reconnus, appel, rien entendu, pas de réseau, pièce bruyante, carte 3D qui ne charge pas).
- **Mes décisions** sont dans `docs/OPEN-INPUTS.md` (« La Ville: my decisions ») ; deux lignes
  de `docs/VILLE.md` corrigées (pas de générateur nocturne au lancement, la première minute est
  l'éditeur de personnage).

- **L'espace de Rebecca** (groupe « La Ville ») : « Créer une scène » à la voix, avec le décor en
  3D et une relecture par un second modèle, « Scènes », « Lieux », « Personnages ». Déployé avec
  le serveur le 2026-11-01 ; la page s'affiche (connexion) à `/admin/ville/creer`.
- **Deux migrations de correction poussées** : `ma_ville()` répond « fermé » au lieu de null sans
  contexte d'accueil (le téléphone refusait toute la ville), et l'espace insécable avant « € » et
  « % » dans le contenu provisoire déjà en ligne.
- **Marche sur le simulateur, compte réel** : carte, fiches, éditeur de personnage, tribunal
  (dossier ; juger, avec les plaidoiries dites à voix haute), foule du parc jouée jusqu'au résultat,
  partie enregistrée et série validée. Ce qu'elle a trouvé est corrigé : cadrage des décors
  au-dessus des panneaux, appuis lents, caméra sur le lieu choisi, reconnaissance des mots en
  panne dite au lieu d'un silence jugé, « 0 personnes ». Le simulateur ne reconnaît pas les mots :
  les étapes parlées se vérifient sur le téléphone.
- **Le serveur, avec les vrais modèles** (diagnostic, session du simulateur) : juge des phrases
  2,4 s (« depuis deux mille quinze » lu comme la pièce de 2015), réplique d'un personnage 4,9 s
  avec sa voix, tour de débat 4,9 s, voix d'une ligne 2,2 s.
- **Build 55 envoyé** (2026-11-01, 22 h 15, archivé à `4ecb6ed`, Organizer piloté par l'interface d'accessibilité, l'archive dit « Uploaded »). **TestFlight l'affiche en 56** : 55 était déjà pris sur App Store Connect et l'Organizer a renuméroté à l'envoi (`uploadedBuildNumber = 56` dans l'archive). `app.json` passe à 56 ; prochain numéro : 57.

Reste : le drapeau `ville` allumé dans l'admin (Fonctions) ; la partie
jouée sur le téléphone ; dans le créateur, jouer le brouillon au micro et créer un lieu neuf.

## La Ville, moitié sans parler, plus grande, la voix entendue (2026-11-05)

Roch, le 2026-11-05 : la moitié des jeux sans la voix, plus de jeux ; quand il parle, rien ne
bouge, il a l'impression de ne pas parler ; la ville est trop petite.

- **La voix.** La phrase en cours est lue tous les quatre nouveaux mots (une lecture à la fois,
  au plus une toutes les 0,9 s) et coupée après 0,8 s de silence au lieu de 1,2 s : une pièce
  citée au milieu d'une longue phrase fait réagir la salle avant la fin de la phrase
  (`__tests__/seance.test.ts`). Sous la feuille, l'anneau du micro suit la voix dès la première
  syllabe et les mots reconnus défilent en sous-titre ; l'auditeur se tourne vers la personne et
  hoche la tête ; dans une conversation, la réplique s'affiche dès qu'elle est écrite et sa voix
  suit (`/ville/dire`). Le prompteur de « Dire » lit les nombres (« 6 h 30 », « 2015 »).
- **Sept jeux sans parler** : Va à l'essentiel (`couper`), Du tac au tac (`reflexe`), Le ton
  juste (`ecouter_ton`, une phrase dite sur plusieurs tons), Lis la salle (`lire_salle`, le public
  en 3D avec visages et postures, on touche qui décroche), Place les pauses (`pauses`), Sans notes
  (`memoire`), Trie les idées (`tri`). 112 activités : 56 parlées, 56 sans parler.
- **Dix lieux de plus** : gare, restaurant, bibliothèque, école, cabinet médical, banque, musée,
  stade, studio télé, auditorium, chacun avec son hôte, son décor et quatre ou cinq activités.
  **529 scènes** (214 avant), 134 personnages, écrites par huit agents d'après
  `docs/VILLE-CONTENU.md`, vérifiées par `generer.mjs` ; les homonymes entre les nouveaux
  personnages renommés.
- **Migrations** `20261105000000_ville_jeux_silencieux` (les sept mécaniques dans la contrainte)
  et `20261105010000_la_ville_contenu_2` (le contenu entier, inséré seulement s'il manque),
  rejouées avec les 77 migrations sur PGlite.
- **L'admin** lit, montre et fait reformuler les sept nouvelles étapes ; le serveur de création
  les connaît et vérifie leur contrat.
- **La carte** : vingt-deux bâtiments, un quatrième anneau de maisons, des champs autour ; moins
  d'appels de dessin qu'avant (736 au lieu de 1 485 pour toute la ville, Chrome sur le Mac ; le
  téléphone reste à mesurer). Dix décors intérieurs, rendus vue par vue au format du téléphone.
- **Mesuré contre le serveur déployé (simulateur)** : réplique d'un personnage 1,5 s (4,9 s le
  2026-11-01, la voix ne la retient plus), tour de débat 1,4 s, juge d'une phrase 0,8 à 1,4 s.
- **« Le ton juste » sonnait plat** : `gpt-4o-mini-tts` suit à peine une consigne (crié ou neutre :
  5,7 s et 110 Hz contre 6,3 s et 115 Hz), son instantané `2025-03-20` la suit (2,8 s, 213 Hz).
  Les lignes jouées sur un ton passent par lui (`apps/serveur/src/ville/voix.ts`).
- **Marché sur le simulateur, compte réel** : « Lis le jury » joué jusqu'au résultat (points
  enregistrés, carrière avancée), « Du tac au tac » gagné et perdu. Corrigé en route : la feuille
  cachait le sujet de la caméra (chaque feuille donne maintenant sa hauteur au décor), la vue
  « adverse » visait au-dessus de Rétor, la vue large de « Chez toi » coupait le bureau, le public
  de « Lis la salle » disparaissait sur le résultat, « Pas cette personne » restait affiché. Puis
  « Va à l'essentiel », « Le ton juste » (gagné), « Place les pauses » joués : l'action passe sur
  le bouton tant que rien n'est touché au lieu d'une ligne qui répétait la consigne, une légende
  dit les trois couleurs des pauses, une feuille haute élargit la vue, et les jeux à lire (couper,
  pauses, mémoire, tri, tac au tac) cadrent les personnages de la scène au lieu d'une vue dessinée
  pour un écran large.
- **Build 57 envoyé** (2026-11-05, 18 h 07, archivé à `3461d4f` depuis une copie de travail
  propre, Organizer piloté par l'interface d'accessibilité) : l'archive dit « Uploaded to Apple »,
  sans erreur, `uploadedBuildNumber = 57`. La ligne de commande refusait encore le compte (« Failed
  to Use Accounts »). Prochain numéro : 58. Reste : la voix en direct essayée sur le téléphone de
  Roch, que le simulateur ne peut pas reconnaître.

## Le retour d'une prise cite ce qu'on a dit (2026-11-12)

Roch : le retour après une prise est trop mince. Il l'était : sans grille publiée, l'écran montrait
« Défi réussi » et trois tuiles, `points_forts`, `axes_travail` et `redaction` n'étaient jamais
écrits, le brief promettait « Le retour regardera : {{focus}} » sans que rien ne le regarde, et la
transcription gardée n'était montrée nulle part.

- **Le serveur écrit le retour** (`apps/serveur/src/openai/redacteur.ts`, gpt-4.1, le modèle du
  débrief) après les mesures et l'étape de la grille, pour toute prise d'au moins quinze mots :
  une phrase sur l'ensemble, une ou deux forces et un ou deux moments à reprendre, chacun titré,
  cité et expliqué, la réponse au `focus` du défi quand il en a un, et le levier. Il lit la
  transcription horodatée, les mesures avec leurs instants (béquilles, silences tenus, débit par
  tranche, répétitions, fins de phrase) et ce que la prise devait faire (défi, consigne, texte lu,
  jeu et sujet tiré, sujet du duel ou de la semaine).
- **Les mêmes contrôles que le débrief** (`apps/serveur/src/retour/redaction.ts`) : une citation
  doit être dans la prise mot pour mot, sinon le moment tombe ; elle est réécrite telle que la
  transcription l'écrit, et sa seconde vient des temps des mots, jamais du modèle. La typographie
  est remise d'aplomb (tirets, points d'exclamation, espaces insécables), une construction
  interdite vaut une réécriture, et ce qui en porte encore une tombe.
- **Jamais de quoi bloquer une prise** : 35 s par appel, deux appels au plus (une reprise après un
  échec, ou une réécriture), 80 s pour le tout ; en cas d'échec la prise arrive à
  `retour_disponible` sans retour écrit, et une reprise du job n'efface jamais un retour déjà
  écrit. Coût attendu : un appel d'environ 2 000 jetons entrants et 500 sortants, de l'ordre du
  centime ; le journal du worker donne les jetons de chaque prise (`retour ecrit`).
- **Stockage** : `evaluations.redaction`, qui existait et n'avait jamais été écrit ; sa forme est
  redéfinie dans docs/DATA-MODEL.md, aucune migration. ADR-006 amendé : la rédaction part de la
  transcription et des mesures, puisque sans grille il n'y a aucun champ à rédiger.
- **L'écran B5** : le bilan dans la carte de Bulle, « Ce qui a marché », « À reprendre » (la citation
  entre guillemets avec sa seconde ; toucher un moment ouvre ce qui a été dit à cet endroit, les
  mots éclairés), la réponse au focus sous la marque du brief, « Pour ta prochaine prise », puis les
  tuiles, et « Relire ce que tu as dit », replié, béquilles surlignées et silences d'une seconde ou plus
  placés. Une prise d'avant s'affiche comme avant, plus la transcription. La prise de départ ne
  parle plus de défi. L'attente d'un défi dit « Rédaction de ton retour » à la dernière étape.
- `REDACTEUR=openai` par défaut (comme le filtre), `aucun` pour l'éteindre.

Vérifié : serveur 294 tests (typecheck, prettier), domaine 102, mobile 219 (dont
`__tests__/retour.test.tsx`), `npm run strings`. Non vérifié : un appel réel à gpt-4.1 (l'exemple
des tests est écrit à la main), le serveur déployé, l'écran sur le simulateur avec une prise
réelle. Reste : `fly deploy` du serveur, puis un build TestFlight.

## Le retour écrit, le journal, Progrès et Moi, La Ville sans écran blanc (2026-11-12)

Roch, le 2026-11-12 : comment l'IA juge ce qui est dit, ce que vaut le retour, s'il se retrouve ;
un endroit dans Progrès pour tout ce qui a été fait ; l'onglet La Ville qui charge mal ; Moi où la
photo tombe du ciel.

- **Constat.** Une prise enregistrée (défi, Arène, duel) n'était jugée que sur des mesures : sans
  la grille de Rebecca, ni note ni axe jugé, et le retour tenait en trois chiffres et une phrase
  générique ; une scène de La Ville recevait des lignes types et un conseil écrit une fois pour
  toutes, et rien n'en était gardé ; seul le débat avec Rétor citait la personne.
- **Le retour écrit, pour chaque prise** (`apps/serveur/src/openai/redacteur.ts`,
  `evaluations.redaction`) : gpt-4.1 lit la transcription datée et les mesures, écrit un bilan,
  ce qui a marché et ce qui est à reprendre avec les mots exacts de la personne et l'instant,
  une seule chose à essayer ensuite, et répond au focus du défi. Chaque citation est vérifiée mot
  pour mot ; une tournure interdite est réécrite une fois ou retirée ; un échec du modèle laisse
  la prise analysée sans retour écrit. La transcription se relit, mots béquilles et silences
  marqués. Aucune note n'est inventée : la note reste celle de la grille de Rebecca.
- **Le même retour pour chaque scène parlée de La Ville** (`/ville/retour`), gardé sur la partie
  par `completer_partie` (une fois, par la personne seule) avec les lignes, le conseil, la
  décision du personnage et les phrases dites ; une partie se rouvre (`/ville/partie/[id]`), et
  une étape sans parole y montre « À revoir » : ce qui a été manqué, la bonne réponse et pourquoi.
- **Le journal** (`mon_journal`, `/journal`) : prises, scènes, débats et duels, par jour, chacun
  ouvre son retour ; les trois derniers sur Progrès. **Progrès** compte La Ville et ne dit qu'une
  fois chaque fait ; **Moi** s'affiche sans saut (initiale sous la photo, photo en fondu).
- **La Ville** se monte avant d'être ouverte et garde le ciel de l'heure jusqu'à sa première
  image (0,7 s au lieu de 5 s sur le simulateur) ; le personnage modifié arrive sur la carte ; la
  carte ne reste plus vide après « Afficher la carte ».
- **Moteur** : les mots datés de Whisper n'ont pas de ponctuation ; les mesures qui ont besoin des
  phrases lisent maintenant le texte ponctué, et une hésitation au milieu d'une phrase compte.
- **En ligne** : migrations `20261112010000_retour_des_parties` et `20261112020000_mon_journal`.
  **Serveur déployé le 2026-11-14** (v81, depuis une copie propre à `d69405e`). Le refus de Fly
  (« trial has ended ») venait du mauvais compte : la connexion du 2026-11-12 était tombée sur le
  compte Fly de la Gmail, vide ; `leq-serveur` appartient à `rochapetoh@hotmail.com`. Vérifié :
  les six pages répondent 200, `POST /ville/retour` répond 401 sans jeton, et une prise réelle
  (43 s, voix du Mac, hésitations) passe tout le chemin avec `verif-bout-en-bout.mjs` : retour
  disponible en 13 s, retour écrit par gpt-4.1 avec deux forces, deux points à reprendre cités mot
  pour mot, et un levier.
- **Retour écrit corrigé le 2026-11-14** après lecture de cette première prise : il inventait un
  silence au milieu d'une phrase (la transcription donnée au modèle coupait une phrase longue à
  24 mots, et le modèle lisait le retour à la ligne comme une pause), et son levier conseillait de
  raccourcir les silences entre les phrases. La transcription ne se coupe plus qu'en fin de phrase
  (60 mots au plus, la suite ouverte par « … »), chaque silence dit sa place (entre deux phrases,
  au milieu d'une phrase), la consigne dit qu'un silence entre deux phrases est une force et que le
  levier corrige le premier point à reprendre. Relu sur trois rédactions de la même prise : plus de
  silence inventé, le levier vise les mots béquilles de la conclusion, 3 s de rédaction. Redéployé
  (v82, `bd4eba9`).
- **Retour d'une scène de La Ville vérifié en ligne** (2026-11-14, v82) : trois appels à
  `/ville/retour` sur « L'affaire du coq » avec un vrai compte, 3,4 à 8,7 s. Le retour crédite la
  pièce citée (2015), relève la date fausse (2021 dite, 2023 au dossier) et le levier donne la
  phrase à dire. Reste à le voir sur un téléphone : le simulateur tourne sur un profil anonyme,
  la prise de test appartient au compte de test.
- **Marché sur le simulateur** : La Ville (préchauffe, éditeur, carte), une scène silencieuse
  jusqu'au résultat, Progrès, le journal, la partie rouverte avec « À revoir », Moi. Le retour
  écrit n'a pas encore été produit par le vrai modèle.
- **Build 58 envoyé** (2026-11-12, 20 h 58, archivé à `b90f0f0` depuis une copie de travail
  propre, Organizer) : « Uploaded », sans erreur, `uploadedBuildNumber = 58`. Prochain : 59.

## Les défis quittent l'application, l'admin relu en entier (2026-11-14)

Roch : la carte « défi du jour » de l'accueil doit-elle rester, les pages défis et parcours de
l'admin ont-elles encore leur place, et l'admin est-il prêt sans qu'il le relise page par page.
Rebecca avait sorti les défis de l'application le 2026-10-24 ; seuls les onglets avaient suivi.
Les décisions sont dans `docs/OPEN-INPUTS.md` (2026-11-14).

- **L'accueil, La Ville en ligne** : « La scène du jour » (lieu, genre de scène, « Je me lance »
  ouvre la scène), « Ta série est validée pour aujourd'hui » quand elle l'est, « Tes points
  commencent à ta première scène gagnée ». Vu sur le simulateur, le bouton ouvre la bonne scène.
- **Le reste de l'application, La Ville en ligne** : premier écran de découverte, rappel du soir
  et alerte de série, échec d'envoi, points, lignes de formule, Arène sans sujet, retour d'une
  première prise ; l'écran de l'Arène dans la découverte ne promet que ce qui est en ligne.
- **Une scène s'ouvre en fondu** : un voile bleu nuit et trois points dans la bande au-dessus de
  la feuille, puis le décor, au lieu d'une bande vide puis d'un décor qui apparaît d'un coup.
- **L'admin** : Défis, Exercices et Parcours quittent le menu avec La Ville, la Grille rejoint
  l'Arène. Quatre passes en parallèle, page par page à 1440, 1100, 768 et 390 px : accueil
  (La Ville comptée, migration `20261114120000`), grille (dictée branchée, défilement horizontal
  sur téléphone corrigé), sujets, thèses, modération, les quatre pages de La Ville (scènes
  repliées par lieu, une scène se lit et se corrige à la voix sur sa page, lieux et personnages
  dictés, voix écoutée avant d'être choisie), configuration, fonctions, formules, et les pages
  de la section suivante.
- **Le brouillon de grille**, La Ville en ligne, est écrit pour l'Arène, les duels et la première
  prise.
- **Reste à Roch** : le prix (avec La Ville, Gratuit et Complet ne diffèrent que par le
  face-à-face) ; l'annonce de test « Roch est hyper belle!!! », visible de tous dans « Ses
  annonces ».
- **Trois scènes à voix haute par jour en Gratuit** (2026-11-14, Roch d'accord) : Complet sans
  limite, les scènes sans parler jamais comptées, la scène en cours toujours jouée jusqu'au bout
  (`formules.scenes_parlees_par_jour`, migration `20261114130000`). Le téléphone arrête la scène
  suivante avant qu'elle commence (fiche de la scène, résultat, carte de l'accueil) et le serveur
  refuse ses phrases. Sur le projet hébergé, Gratuit reste sans limite tant que les limites de test
  sont levées ; `activer-essai.mjs --eteindre` le met à 3. Vu sur le simulateur (accueil, fiche
  de la scène à une et à zéro scène restante), admin capturé en production (v84). Build 60.
- **Build 60 envoyé** (2026-11-15, 7 h 03, archivé à `635360e` depuis une copie de travail
  propre, Organizer) : « Uploaded », `uploadedBuildNumber = 60`. Il porte les trois scènes à voix
  haute par jour. Mêmes avertissements que le 59 : pas de dSYM pour les frameworks précompilés
  (React, Hermes, ffmpeg) ; le code de l'application est symbolisé. Prochain : 61.

## L'espace de Rebecca : récompenses, échanges, annonces, ateliers, personnes (2026-11-14)

Passe écran par écran de sept pages de l'admin, à 1440, 1100, 768 et 390 px, avec des lignes
simulées là où la production n'en a pas (aucune écriture pendant les captures).

- **Les annonces ne partaient plus depuis le 2026-10-10.** Le formulaire envoyait `regions: null`,
  que le contrat refuse : la validation échouait sur un champ absent de l'écran, et le bouton ne
  faisait rien, sans un mot. `regions: []` (« tout le monde » pour `publier_annonce`), un test
  (`modele/annonces.test.ts`), et un refus hors champ s'affiche désormais. L'envoi demande une
  confirmation : une annonce partie ne se retire pas. Le champ « Atelier lié » est retiré :
  l'application ouvre « Avec Rebecca » sur toute annonce et n'a jamais lu l'atelier. L'image n'est
  plus dessinée dans la notification, que le push ne porte pas.
- **Les échanges et les utilisateurs montrent l'adresse** (`comptes_admin()`, migration
  `20261114113000`) : l'application promet « Rebecca te contacte pour la suite, à l'adresse de ton
  compte » et l'écran ne la donnait pas. Plus d'identifiant technique à l'écran. « Annuler » et
  « Annuler » sur la même confirmation : « Garder l'échange » / « Annuler l'échange ».
- **La copie des données se télécharge depuis l'admin** (`copie_donnees()`, migration
  `20261114114000`), avec les parties de La Ville et les paiements, qui manquaient aussi au
  script. Une personne qui a tapé trois fois tient sur une ligne.
- **Rebecca dicte** l'annonce, l'atelier et la récompense (opérations `annonce`, `atelier`,
  `recompense` de l'assistant, `apps/serveur/src/communaute/dicter.ts`) : le formulaire se
  remplit, elle corrige et enregistre.
- Récompenses : la clé technique ne se tape plus (écrite depuis le titre), une récompense créée
  par Rebecca n'est plus « provisoire », « Provisoire » est dit une fois au-dessus de la liste
  quand toutes le sont, et La Ville en ligne, le prix se lit contre « Une scène de La Ville
  gagnée rapporte 25 points » (`points_par_partie_ville`). Ateliers : la région (qui ne filtrait
  plus rien) et le sous-titre (que l'application n'affiche pas) quittent le formulaire, le jour et
  l'heure sont deux champs. Listes : une feuille de calendrier, une photo ou une initiale en tête
  de ligne, l'état et les boutons sous le texte sur téléphone.
- **À pousser avant le prochain `fly deploy`** : les deux migrations (`supabase db push`).
  Sans elles l'admin marche, sans adresse ni copie.

## La partie de Rebecca, relue et tranchée (2026-11-24)

Rebecca a joué La Ville le 2026-11-13 et en a parlé avec Roch le 14 (6,5 sur 10). Roch a partagé
l'échange le 24 comme un point de vue à peser. Le registre lui donnait raison : 19 parties, 6
gagnées, presque toutes les défaites en Facile. Les décisions, et ce qui n'est pas pris, sont dans
`docs/OPEN-INPUTS.md` (« Rebecca's playtest of La Ville »). Trois agents en parallèle, chacun dans
sa copie de travail, puis fusionnés et vérifiés ensemble.

- **Par où commencer** (`20261124130000`) : chez toi, le café et le téléphone, plus la porte du
  contexte d'accueil (`lieux.porte` : parc, marché, bureau, fac), puis un lieu par victoire
  jusqu'à 30. `ville_tout_ouvert` ouvre toute la ville pendant l'essai (vrai sur le projet
  hébergé) ; `activer-essai.mjs --eteindre` le remet à faux. La scène du jour va vers une scène
  jouable, puis vers un jeu jamais essayé, dans l'ordre des lieux.
- **Les compétences** (`20261124090000`, `@leq/domaine` `competences.ts`) : neuf, liste fermée ;
  le résultat dit ce qu'une partie a donné à chacune, Progrès les montre toutes, l'accueil les
  trois plus fortes. L'accueil montre aussi la dernière scène (la rejouer ou passer au niveau
  suivant) et un duel en cours.
- **Facile se gagne** (agent 1) : chaque jeu a ses seuils par niveau (`erreursAuRang`,
  `minimumAuRang`, seuils propres à répondre, tenir, dire, s'échauffer, repérer) ; Du tac au tac
  donne le temps de lire (de 8 à 12 s par carte au lieu de 7) et place la bonne réponse au hasard ;
  Le mot juste et Juger mélangent leurs réponses ; Va à l'essentiel montre chaque morceau (deux
  teintes alternées) et dit pourquoi chacun part (169 raisons, `20261124110000`).
- **Le ton juste et Lis la salle** (agent 2) : chaque voix est mesurée (Praat sur le serveur) et
  refaite jusqu'à son registre (`vif`, `pose`, `plat`, `20261124120000`) ; les versions plates sont
  passées de 10,6 à 5,7 demi-tons en moyenne. La salle se voit de plus près, les visages et les
  gestes se lisent, une icône au-dessus des têtes en Facile. Le cadrage garde le visage au-dessus
  de la feuille dans tous les décors.
- **L'admin** (agent 3) : la page « Jeux » (créer, modifier, dicter un jeu ; un jeu qui a des
  scènes garde son lieu et son type ; un jeu sans scène n'arrive pas sur le téléphone) ;
  « Offrir Complet » sur Utilisateurs, aux comptes inscrits (`20261124100000`, une ligne
  d'abonnement par source) ; la porte de chaque lieu ; l'interrupteur de la ville entière.
- **Le reste** : la feuille d'un lieu ne rebondit plus (ressorts de Reanimated 4 réglés en
  ratio) ; la description d'un jeu n'est plus coupée (c'était l'affichage du théâtre).
- **En ligne** : les cinq migrations poussées, serveur v86, voix du ton juste préparées sur le
  serveur. Vu sur le simulateur, compte réel : accueil, résultat avec compétences, Progrès, feuille
  du théâtre, Lis la salle en Facile jouée jusqu'au bout, Va à l'essentiel jouée avec ses raisons,
  Du tac au tac. Admin capturé en production (Jeux, Utilisateurs, Lieux). Build 61.
- **Build 61 envoyé** (2026-11-26, 9 h 57, archivé à `2a79143` depuis une copie de travail
  propre, Organizer) : « Uploaded », `uploadedBuildNumber = 61`. Un premier essai le 2026-11-25
  s'est arrêté à l'étape du compte (Mac déverrouillé quelques secondes, puis reverrouillé) ; le
  second a attendu une minute de déverrouillage. Prochain : 62.

## Un seul jeu d'onglets, des morceaux à toucher, les autorisations d'abord (2026-11-27)

Trois défauts relevés par Roch le 27, corrigés à la racine pour le build 63.

- **Le glissé sur la carte ramenait à l'Arène.** Un écran au-dessus des onglets envoyait vers un
  onglet par `router.replace('/(onglets)/…')` (ou `push`, `navigate`) : la pile racine recevait une
  seconde copie des onglets, et iOS 26 fait revenir en arrière d'un glissé n'importe où sur
  l'écran, donc un glissé sur la carte rendait l'ancienne copie. Tout passage vers un onglet passe
  désormais par `allerAOnglet` / `allerVers` (`apps/mobile/src/services/onglets.ts`), qui revient
  aux onglets existants (`NAVIGATE` avec `pop` sur la pile racine, chaque onglet garde son état,
  la ville n'est pas reconstruite) ; une règle ESLint refuse tout chemin `/(onglets)/…` ou
  `/ville`, `/arene`… ailleurs. Vu sur le simulateur : `defi/limite` vers Progrès laisse
  `pile: (onglets)` seule (journal de développement), et un glissé sur la carte, du milieu comme du
  bord gauche, ne quitte plus la ville.
- **Va à l'essentiel : des morceaux qui se lisent comme des boutons.** Deux teintes alternées dans
  un paragraphe ne disaient pas ce qu'un toucher coupe. Chaque morceau est un bouton bordé ; tant
  qu'on coupe, ils se suivent et passent à la ligne comme le texte ; à la révélation, un par ligne,
  chacun dit « Bien coupé », « Oublié » ou « À garder », et la raison d'un morceau à couper est
  écrite sur sa carte (une seule fois à l'écran). Joué sur le simulateur (Téléphone, Lina est
  malade).
- **Les autorisations avant la préparation.** La feuille du système pour la reconnaissance vocale
  apparaissait à la fin des quinze secondes. « Je commence » demande maintenant le micro, puis la
  reconnaissance quand le téléphone en a besoin (`autoriserEcoute`, `services/micro.ts`, et la
  fonction native `LeqEcoute.autoriser`, absente des builds antérieurs, sans effet alors), avant
  de compter.

## Le micro ne s'ouvre que sur l'écran qui l'utilise (2026-11-27)

Roch a lancé « Parle-moi de toi » sur le build 61, l'a quitté pendant les 15 s de préparation,
et le micro s'est ouvert sur la feuille de Chez toi (point orange, capture). Cause : le compte à
rebours de préparation était un `setInterval` lancé par le bouton, sans nettoyage, qui appelait à
zéro le lancement du micro ; et ce lancement (`useSeanceEtape.lancer`, une suite d'attentes) ne
s'arrêtait pas quand l'écran partait. Corrigé par classe, pas par écran :

- **La garde du micro** (`services/gardeMicro.ts`, `hooks/usePorteMicro.ts`) : les trois
  enregistreurs de l'application (`microJeu`, `enregistrement`, `debatAudio`) passent par
  `tenirMicro` au moment où l'enregistreur natif démarre. Sans écran devant qui tient le micro, il
  est refusé ; un écran qui part le coupe ; un écran couvert ou l'arrière-plan le met en pause
  (le face-à-face reprend au retour, les autres s'arrêtent). Une règle ESLint interdit
  `AudioRecorder` ailleurs que dans ces trois fichiers.
- **Les minuteurs meurent avec l'écran** (`hooks/useMinuteries.ts`) : `apres`, `chaque`,
  `attendre` (qui ne se résout plus une fois l'écran parti). 64 minuteurs bruts convertis dans
  28 fichiers ; une règle ESLint interdit `setTimeout` et `setInterval` dans `src/app`,
  `src/components` et `src/hooks`.
- **Ce que l'audit a trouvé de la même famille, corrigé** : la voix d'un personnage dont la ligne
  arrivait après la fermeture de la scène ou le passage à l'étape suivante (`VoixScene`,
  `Plateau.dire`) ; une prise de l'Arène ou d'un duel qui démarrait sur un autre écran, ou
  continuait sous un écran poussé (`lecteur.jouer` prend son tour avant l'adresse,
  `useLectureDeLEcran`) ; le micro du face-à-face resté ouvert sur « terminé » et « interrompu »
  (`fermerMicro`) ; un face-à-face qui mourait quand un écran le couvrait (pause et reprise) ; un
  résultat de scène enregistré après que la personne est partie (`arreter` et `rejuger` ne rendent
  rien une fois l'écran parti) ; une navigation après une attente qui ramenait la personne dans un
  débat, une scène de rendez-vous ou un duel qu'elle avait quittés (`useEcranDevant`) ; la scène 3D
  qui tournait sous un écran poussé ; la question du bruit restée sur un échec ; « Rejouer » d'En
  direct qui fermait les sons du nouveau tour ; l'observation des interruptions coupée par une
  session déjà rendue (`sessionAudio`).
- **« Pas de réseau » quand le réseau allait bien** : une réponse dite d'une traite, sans pause
  assez longue pour finir une phrase, partait au juge en un bloc de plus de 600 caractères, que le
  serveur refusait (400) ; l'écran attendait « le réseau » pour toujours. Une phrase est coupée à
  45 mots (`seance.ts`), un refus définitif (400, 403, 404) compte la phrase comme jugée sans
  élément, et le serveur accepte 4 000 caractères (le build 61 aussi est couvert).
- **Vérifié** : 277 tests mobiles (dont quatre fichiers neufs qui quittent une étape à chaque
  moment de son lancement et échouent sur l'ancien code), 341 tests serveur. Sur le simulateur :
  quitter « Parle-moi de toi » pendant la préparation n'ouvre plus rien (aucun journal de garde,
  aucune activité audio) ; jouée jusqu'au bout avec une voix française, la scène ouvre le micro,
  reconnaît les mots, juge, affiche le résultat et le retour écrit. Serveur v87. `leq://diagnostic`
  avant l'archive : chaîne d'enregistrement, audio du face-à-face et micro du jeu ouverts par la
  garde.
- **Build 62 envoyé** (2026-11-27, 13 h 32, archivé à `9a1351a` depuis une copie de travail
  propre, Organizer) : « Uploaded », `uploadedBuildNumber = 62`. Prochain : 63.

## Le quartier sur la carte (2026-11-27)

La moitié 3D du quartier (`packages/ville`, docs/VILLE.md « On the map ») : `carte.voisins` et la
commande `voisins` dessinent jusqu'à 24 maisons de joueurs, deux par bloc, sur les blocs libres de
l'anneau extérieur, les plus proches de chez toi d'abord ; chaque maison a ses couleurs tirées de
la clé du joueur, son jardin, sa plaque, et le personnage du joueur à la porte ; un toucher envoie
`lieu`, la marche jusqu'à la porte envoie `arrive`. Les noms se lisent dans le quartier et laissent
place à une petite maison quand toute la ville est à l'écran.

- **Vérifié** dans Chrome sans écran à la taille d'un téléphone (`outils/rendre.mjs`, qui sait
  maintenant toucher, pincer et compter) : toute la ville avec 24 voisins (cadrage inchangé), le
  quartier avec 3 et 24, le zoom au plus près, la marche jusqu'à une maison de chaque côté
  (`arrive` reçu), un toucher sur une maison et sur son nom (`lieu` reçu), une liste envoyée trois
  fois, une maison retirée pendant qu'on est devant (la personne ressort dans la rue), la liste
  vide (les maisons calmes reviennent). 22 tests (`quartier.test.ts`, `chemins.test.ts`).
- **Coût** : 765 appels au lieu de 736 pour toute la ville, 613 au lieu de 591 chez toi, 2,2 ms
  par image au lieu de 2,0 ; une nouvelle liste se construit un bloc par image (16 ms au pire)
  au lieu de 66 à 101 ms d'un coup.
- **Reste** : le téléphone (mesure et toucher au doigt), une fois l'écran de l'app branché.

## Le quartier : l'application et l'espace (2026-11-27)

La moitié application et espace, fusionnée avec la base (`323beb4`) et la carte (`2309d23`).
Rien n'est encore sur un téléphone ni sur Fly.

- **Application.** Les maisons partent dans la commande `carte`, puis seules (`voisins`) quand la
  liste change ; leur rang suit l'adresse, pas l'ordre de `voisins_ville()`, pour qu'une maison
  garde son terrain. Un toucher sur une maison y mène le personnage et ouvre sa fiche aussitôt
  (`FicheVoisin`, dans la feuille commune `FeuilleVille`) : le prénom ou l'adresse, le titre, les
  scènes gagnées, trois compétences, trois dernières victoires, « Défier » ou « Voir le duel » ; le
  menu signale (motifs, confirmation) ou bloque (confirmation, la maison quitte la carte). Un duel
  venu d'une maison nomme la personne (son adresse si elle cache son prénom) et part par
  `defier_joueur`, sans lien ; sa revanche aussi. Réglages : « Apparaître dans la ville » et la
  liste des personnes bloquées, avec « Débloquer ».
- **Espace.** Le drapeau « Le quartier » sous La Ville ; la page « Signalements » (à traiter
  d'abord, marquer traité, suspendre avec le formulaire des Utilisateurs, ce qui traite tous les
  signalements ouverts sur la personne).
- **Vérifié** : tests mobiles (service, fiche, nouveau duel, écran du duel), tests de l'espace
  (modèle et page), `npm run check`. Non vérifié : les écrans sur le simulateur contre la base
  hébergée, après la migration.

## Le quartier en ligne (2026-11-27)

Les migrations `20261127100000_le_quartier` et `20261127110000_quartier_ouvert_aux_invites` sont
sur le projet hébergé ; `quartier.sql` y passe 133 sur 133 (dans une transaction annulée). Le
serveur et l'espace sont déployés (`/admin/signalements` répond et se lit après connexion ; « Le
quartier » est « En ligne » sous La Ville).

Ce que la marche sur le simulateur contre la base hébergée a trouvé, et ce qui part avec :

- **Les invités étaient exclus.** Le compte du simulateur est un invité (la session anonyme du
  premier lancement, gardée par « Plus tard ») et joue toute la ville ; le quartier lui renvoyait
  une liste vide et sa maison n'était chez personne. La règle supposait qu'un invité ne joue pas
  la ville, ce qui est faux. Désormais un invité qui joue a sa maison, voit celles des autres, est
  défié et répond, bloque et signale ; lancer un duel demande un compte, comme dans l'Arène, et
  « Défier » le dit (« Avec un compte ») avant d'être touché.
- **La maison restait sous sa fiche.** La limite de la caméra portait sur le point visé ; avec la
  fiche ouverte, il s'écarte beaucoup de ce que la personne voit. La limite porte maintenant sur le
  milieu de la bande libre : la maison s'affiche au-dessus de sa fiche.
- **Les premières maisons sortaient de « Toute la ville ».** Les lots allaient du plus proche de
  chez toi ; les deux premiers tombaient au bord droit de l'écran. Les lots que « Toute la ville »
  montre sur tout téléphone passent d'abord (seize), puis ceux qu'un grand téléphone montre (huit).
- **On ne savait pas quelle maison la fiche montrait.** De loin, les maisons perdent leur nom ;
  celle où va ou se tient le personnage le garde.

La copie des données d'une personne (« Télécharger la copie » dans l'espace) donne aussi les
blocages qu'elle a faits et les signalements qu'elle a écrits, sans nommer l'autre personne
(migration `20261127120000_la_copie_avec_le_quartier`, en ligne ; `quartier.sql` 139 sur 139 sur
le projet hébergé).

Cinq défis depuis une maison au plus attendent une réponse en même temps, par personne
(`defis_quartier_en_attente_max` dans la Configuration de l'espace ; migration
`20261127130000_defis_quartier_en_attente`, en ligne ; `quartier.sql` 142 sur 142 sur le projet
hébergé). La phrase qui le dit au téléphone part avec le build 64 ; d'ici là le build 63 affiche
« Ça n'a pas marché ».

Vérifié sur le simulateur (compte invité, base hébergée) : les deux maisons dans « Toute la
ville », un toucher, la marche, la fiche (prénom, adresse, scènes gagnées, compétences, victoires,
« Défier » avec « Avec un compte »), bloquer (la maison part, Réglages la liste, « Débloquer » la
ramène), signaler avec une raison libre (« Ton signalement est envoyé », la ligne écrite en base,
puis effacée). Non vérifié au doigt : un duel lancé depuis une maison par un compte, couvert par
`quartier.sql` de bout en bout.

## Build 63 : « What to Test » (2026-11-27)

Le texte de TestFlight, cumulé depuis les notes de réunion du 24 novembre :

> Nouveautés depuis le 24 novembre
>
> La Ville
>
> - Le quartier : les autres joueurs ont leur maison dans la ville, à leur adresse. Touche une maison pour voir qui y vit, sa carrière, ses victoires, et le défier.
> - Depuis une maison, le menu « … » signale ou bloque la personne. Les personnes bloquées se retrouvent dans Réglages.
> - Sans compte, tu as aussi ta maison. Lancer un duel demande un compte.
> - Apparaître dans la ville : dans Réglages, tu peux retirer ta maison de la ville des autres.
> - Par où commencer : chez toi, le café, le téléphone et le lieu de ton contexte sont ouverts dès le début, puis chaque victoire ouvre un lieu. Pendant les tests, toute la ville reste ouverte.
> - Tes compétences : neuf compétences grandissent avec les scènes gagnées. Le résultat d'une partie dit ce qu'elle t'a apporté, Progrès les montre toutes.
> - L'accueil montre ta dernière scène, à rejouer ou au niveau suivant, et ton duel en cours.
> - Facile se gagne du premier coup dans chaque jeu. Expert reste exigeant.
> - Du tac au tac : plus de temps pour lire chaque carte, et la bonne réponse change de place.
> - Le mot juste et Juger : les réponses changent d'ordre à chaque partie.
> - Va à l'essentiel : chaque morceau est un bouton. Après Valider, chaque morceau dit s'il fallait le couper, et pourquoi.
> - Le ton juste : les voix se distinguent bien mieux.
> - Lis la salle : les visages et les gestes se voient mieux. En Facile, une icône t'aide à lire chaque personne.
> - La fiche d'un lieu ne rebondit plus, et la description d'un jeu n'est plus coupée.
>
> Micro et navigation
>
> - Le micro ne s'ouvre que sur l'écran qui l'utilise. Quitter une scène pendant la préparation n'enregistre plus rien.
> - Une longue phrase n'affiche plus « Pas de réseau » à tort.
> - Le micro et la reconnaissance vocale sont demandés dès « Je commence », avant les secondes de préparation.
> - Glisser sur la carte ne ramène plus à l'écran précédent.
>
> Dans l'admin
>
> - Créer et modifier un jeu, à la voix ou à la main.
> - Offrir Complet à une personne.
> - La porte de chaque lieu, et l'interrupteur de toute la ville.
> - Les signalements des joueurs, et l'interrupteur du quartier.

## Le domaine de Rebecca, build 64 (2026-12-06)

Rebecca a ajouté chez Hostinger le 3 décembre le CNAME demandé le 8 octobre
(`app` → `1pwyo9o.leq-serveur.fly.dev`). Fly avait cessé de réessayer depuis octobre : le
certificat restait « Issuing ». `fly certs check` l'a émis (Let's Encrypt, renouvelé par Fly).
Sa messagerie Google et son site ne sont pas touchés.

- Le lien d'un duel, partagé depuis l'app et dans l'e-mail de fin de duel, lit
  `https://app.liebeneloquence.com/duel/<jeton>` (`BASE_LIEN`, `URL_PUBLIQUE`). Les appels de
  l'app et le WebSocket restent sur `leq-serveur.fly.dev`, qui sert les mêmes pages : l'app ne
  dépend pas du DNS de Rebecca, et les liens déjà envoyés marchent toujours.
- `site_url` de Supabase reste sur Fly : aucun e-mail d'authentification n'y mène, chacun porte un
  code à six chiffres.
- Serveur déployé depuis une copie propre à `32a3952`. Vérifié sur les deux noms : `/sante`,
  `/confidentialite`, `/conditions`, `/duel/test`, `/admin`, `/admin/theses` en 200 ; dans un
  navigateur sur le domaine, l'espace se connecte et affiche l'accueil, la page d'un duel et la
  confidentialité s'affichent sans erreur.
- Serveur 346 tests, typecheck mobile et tests des duels, strings : verts.
- Build 64 (`d90153b`), archivé depuis `/Users/roch/Desktop/LEQ-build64` : le domaine, et la phrase
  du sixième défi depuis une maison qui attendait ce build.

Le texte de TestFlight, cumulé depuis les notes de réunion du 24 novembre :

> Nouveautés depuis le 24 novembre
>
> La Ville
>
> - Le quartier : les autres joueurs ont leur maison dans la ville, à leur adresse. Touche une maison pour voir qui y vit, sa carrière, ses victoires, et le défier.
> - Depuis une maison, le menu « … » signale ou bloque la personne. Les personnes bloquées se retrouvent dans Réglages.
> - Sans compte, tu as aussi ta maison. Lancer un duel demande un compte.
> - Cinq défis lancés depuis les maisons attendent une réponse au plus. Au sixième, l'app te demande d'attendre.
> - Apparaître dans la ville : dans Réglages, tu peux retirer ta maison de la ville des autres.
> - Par où commencer : chez toi, le café, le téléphone et le lieu de ton contexte sont ouverts dès le début, puis chaque victoire ouvre un lieu. Pendant les tests, toute la ville reste ouverte.
> - Tes compétences : neuf compétences grandissent avec les scènes gagnées. Le résultat d'une partie dit ce qu'elle t'a apporté, Progrès les montre toutes.
> - L'accueil montre ta dernière scène, à rejouer ou au niveau suivant, et ton duel en cours.
> - Facile se gagne du premier coup dans chaque jeu. Expert reste exigeant.
> - Du tac au tac : plus de temps pour lire chaque carte, et la bonne réponse change de place.
> - Le mot juste et Juger : les réponses changent d'ordre à chaque partie.
> - Va à l'essentiel : chaque morceau est un bouton. Après Valider, chaque morceau dit s'il fallait le couper, et pourquoi.
> - Le ton juste : les voix se distinguent bien mieux.
> - Lis la salle : les visages et les gestes se voient mieux. En Facile, une icône t'aide à lire chaque personne.
> - La fiche d'un lieu ne rebondit plus, et la description d'un jeu n'est plus coupée.
>
> Les duels
>
> - Le lien d'invitation à un duel est maintenant app.liebeneloquence.com.
>
> Micro et navigation
>
> - Le micro ne s'ouvre que sur l'écran qui l'utilise. Quitter une scène pendant la préparation n'enregistre plus rien.
> - Une longue phrase n'affiche plus « Pas de réseau » à tort.
> - Le micro et la reconnaissance vocale sont demandés dès « Je commence », avant les secondes de préparation.
> - Glisser sur la carte ne ramène plus à l'écran précédent.
>
> Dans l'admin
>
> - Créer et modifier un jeu, à la voix ou à la main.
> - Offrir Complet à une personne.
> - La porte de chaque lieu, et l'interrupteur de toute la ville.
> - Les signalements des joueurs, et l'interrupteur du quartier.
> - L'espace s'ouvre aussi sur app.liebeneloquence.com/admin.

## L'accueil redessiné (2026-12-06)

Roch a noté chaque écran de l'application 3 sur 10 en UI et UX et demandé de commencer par
l'accueil, puis de passer aux autres pages une fois l'accueil validé. Le détail écran par écran est
dans `docs/DESIGN-PASS.md` (« B1 », 2026-12-06).

- **La scène du jour montre son lieu.** `packages/ville/outils/vignettes.mjs` dessine chaque lieu
  depuis la ville 3D elle-même, de jour, cadré de près (`vue` accepte maintenant `largeur`, la
  largeur du monde à l'écran, utilisée seulement par cet outil), plus le téléphone par son décor
  d'appel et la ville entière pour un lieu créé par Rebecca et pour « toutes les scènes gagnées ».
  24 images JPEG de 1062 × 900, 2 Mo en tout, dans `apps/mobile/assets/lieux`, lues par
  `services/ville/vignettes.ts`. Un lieu ajouté à la ville se dessine en relançant l'outil.
- **La semaine sous le bonjour**, sept jours de `ma_serie().semaine`, aujourd'hui en attente dans
  un anneau orange ; la série en pastille seulement au-dessus de zéro. La tuile de points et ses
  phrases sont retirées de l'écran et de `fr.ts` (dix clés mortes du bloc `aujourdhui`).
- **Le toucher** : `components/ui/Appui.tsx`, un ressort à l'appui (une opacité avec les animations
  réduites) et un retour haptique sur ce qui lance une scène. Le verre sous l'heure, l'entrée des
  blocs l'un après l'autre.
- **Vérifié** sur le simulateur (iPhone 18 Pro, Metro de développement, projet hébergé), compte
  invité qui a joué : la scène du jour au Tribunal, « Ta dernière scène » après une partie du
  « Ton juste » au téléphone, le verre au défilement, le mode nuit. `npm run check` vert (323 tests
  mobiles, dont `sceneDuJour.test.tsx` : la scène, les scènes à voix haute épuisées, tout gagné,
  une image par lieu). Pas encore vu : un duel en attente et le sujet de l'Arène sur cet accueil
  (logique inchangée, cartes redessinées).
- **Build 65 envoyé** (2026-12-06, archivé à `1d77d08` depuis une copie de travail propre,
  Organizer) : « Upload completed with warnings », `uploadedBuildNumber = 65`. Prochain : 66.

## Le texte relu partout, build 66 (2026-12-06)

Roch, 2026-12-06 : aucun texte de LEQ ne doit sonner écrit par une machine, sur aucune surface,
et rien de ce qu'une personne lit ne doit avoir l'air inachevé au lancement. Il citait le pied du
duel : « Le duel est privé : le verdict est rendu par l'analyse, sur la grille de Rebecca. »

- **Relu écran par écran** : l'app, les pages publiques, l'admin, les e-mails et les
  notifications, les consignes des prompts, le contenu provisoire, et les 529 scènes de La Ville
  contre l'écran qui les affiche (environ 335 lignes changées). Les règles nouvelles sont dans
  `docs/STRINGS.md` (« How the text must not sound », points 5 et 6, et la concession « C'est
  vrai, et… ») ; les décisions de produit dans `docs/OPEN-INPUTS.md` (« The text pass before the
  launch »).
- **Documents remplacés** : la règle 9 et la ligne C5 de STRINGS.md (le verdict est titré
  « Verdict de l'analyse », sans phrase), la ligne B3/H6 (« La consigne » au lieu de « Consigne
  provisoire, en attente de Rebecca »), « Ton rituel » devenu « Notifications », la fiche du store
  (`docs/STORE.md`, réécrite pour La Ville ; les étiquettes de confidentialité disent maintenant la
  photo de profil et PostHog), les brouillons des pages légales (écrites en entier, liées depuis
  Réglages).
- **En ligne** : serveur, pages publiques et admin déployés depuis une copie propre à `afb8744`,
  les six routes en 200 sur les deux noms, le nouveau texte servi. Migrations
  `20261206100000_textes_provisoires_relus` (33 lignes), `20261206110000_la_ville_textes_relus`
  (266 lignes, écrite par le nouvel outil `supabase/contenu/ville/mettre-a-jour.mjs`) et
  `20261206120000_heure_avec_rebecca` appliquées ; les scènes hébergées égalent les sources.
- **Vérifié** : `npm run check` vert (1 135 tests) ; sur le simulateur contre la production, compte
  invité qui a joué : Réglages, la boutique, l'Arène, l'accueil, une plaidoirie et un récit de La
  Ville. Le verdict d'un duel n'a pas été vu à l'écran (ce compte n'a pas de duel) : ses états
  sont couverts par `duel.test.tsx`.
- **Reste à Roch** : l'annonce de test « Roch est hyper belle!!! » s'affiche toujours sous « Avec
  Rebecca » sur l'accueil de tout le monde (il a dit « pas encore » ; l'admin n'a pas de bouton pour
  supprimer une annonce).
- **Build 66 envoyé** (2026-12-06, archivé à `a3454fc` depuis une copie de travail propre,
  ligne de commande) : « EXPORT SUCCEEDED », « Uploaded LEQ ». Prochain : 67.

Le texte de TestFlight, cumulé depuis les notes de réunion du 24 novembre :

> Nouveautés depuis le 24 novembre
>
> L'accueil
>
> - La scène du jour montre l'image de son lieu.
> - Ta semaine s'affiche sous le bonjour, jour par jour.
>
> Les textes
>
> - Tous les textes de l'app, des pages web et de l'admin ont été relus et simplifiés.
> - Le duel n'explique plus comment le verdict est rendu : le verdict s'appelle « Verdict de l'analyse ».
> - Plus aucun texte « provisoire » ou « en attente » à l'écran.
> - La Ville : les consignes ne répètent plus ce qui est écrit dessous, et aucune ne promet une durée que le minuteur contredit.
> - Réglages : « Confidentialité », « Notifications », et les liens vers la politique de confidentialité et les conditions d'utilisation.
>
> La Ville
>
> - Le quartier : les autres joueurs ont leur maison dans la ville, à leur adresse. Touche une maison pour voir qui y vit, sa carrière, ses victoires, et le défier.
> - Depuis une maison, le menu « … » signale ou bloque la personne. Les personnes bloquées se retrouvent dans Réglages.
> - Sans compte, tu as aussi ta maison. Lancer un duel demande un compte.
> - Cinq défis lancés depuis les maisons attendent une réponse au plus. Au sixième, l'app te demande d'attendre.
> - Apparaître dans la ville : dans Réglages, tu peux retirer ta maison de la ville des autres.
> - Par où commencer : chez toi, le café, le téléphone et le lieu de ton contexte sont ouverts dès le début, puis chaque victoire ouvre un lieu. Pendant les tests, toute la ville reste ouverte.
> - Tes compétences : neuf compétences grandissent avec les scènes gagnées. Le résultat d'une partie dit ce qu'elle t'a apporté, Progrès les montre toutes.
> - L'accueil montre ta dernière scène, à rejouer ou au niveau suivant, et ton duel en cours.
> - Facile se gagne du premier coup dans chaque jeu. Expert reste exigeant.
> - Du tac au tac : plus de temps pour lire chaque carte, et la bonne réponse change de place.
> - Le mot juste et Juger : les réponses changent d'ordre à chaque partie.
> - Va à l'essentiel : chaque morceau est un bouton. Après Valider, chaque morceau dit s'il fallait le couper, et pourquoi.
> - Le ton juste : les voix se distinguent bien mieux.
> - Lis la salle : les visages et les gestes se voient mieux. En Facile, une icône t'aide à lire chaque personne.
> - La fiche d'un lieu ne rebondit plus, et la description d'un jeu n'est plus coupée.
>
> Les duels
>
> - Le lien d'invitation à un duel est maintenant app.liebeneloquence.com.
>
> Micro et navigation
>
> - Le micro ne s'ouvre que sur l'écran qui l'utilise. Quitter une scène pendant la préparation n'enregistre plus rien.
> - Une longue phrase n'affiche plus « Pas de réseau » à tort.
> - Le micro et la reconnaissance vocale sont demandés dès « Je commence », avant les secondes de préparation.
> - Glisser sur la carte ne ramène plus à l'écran précédent.
>
> Dans l'admin
>
> - Créer et modifier un jeu, à la voix ou à la main.
> - Offrir Complet à une personne.
> - La porte de chaque lieu, et l'interrupteur de toute la ville.
> - Les signalements des joueurs, et l'interrupteur du quartier.
> - L'espace s'ouvre aussi sur app.liebeneloquence.com/admin.
> - Plus d'erreur technique à l'écran ; chaque confirmation nomme l'action.

## La première minute redessinée (2026-12-06)

Après l'accueil (noté 6 à 7 sur 10 par Roch), les écrans que voit une personne qui vient de
télécharger l'application, dans l'ordre où elle les voit. Le détail et la maquette écartée sont
dans `docs/DESIGN-PASS.md` (« A1, A1b, A2, A3, A4 et B4, A6 », 2026-12-06).

- **Les images de la ville sur l'accueil.** `packages/ville/outils/affiches.mjs` dessine trois
  scènes depuis les décors 3D, avec les personnages du casting : la salle pleine de l'auditorium
  (A1), une audience au tribunal (A1b, La Ville), l'orateur au pupitre (A1b, L'Arène).
  `apps/mobile/assets/accueil`, trois JPEG de 1206 × 1680, 315 Ko en tout.
- **Les pièces partagées** : `components/ui/Photo.tsx` (l'image qui respire, le fondu par arrêts,
  repris par l'accueil), `components/ui/Halo.tsx`, `components/ui/Pulsation.tsx`.
- **Le texte** : aucune phrase nouvelle. `decouverte.ville` et `retour.silencesDetail` prennent des
  espaces insécables (« prends la parole », « 3 tenus » ne se coupent plus) ;
  `questions.continuer` est retirée avec son bouton.
- **Vérifié** sur le simulateur (iPhone 18 Pro, Metro de développement) de A1 à la prise, l'écran
  de prise avant et pendant l'enregistrement, A6 avec un profil local écrit pour l'essai (la route
  d'essai n'est pas versée). `npm run check` vert, dont `questionsAccueil.test.tsx` (trois
  touchers mènent à la prise, le retour garde la réponse).
- **A5 et A7 ensuite.** L'analyse : Bulle réfléchit dans ses anneaux, les étapes en une liste
  (faite cochée en or, en cours qui tourne, à venir en cercle vide). Le compte passe sur la nuit
  comme le reste de la première minute : Apple en blanc, Google en contour, le clavier sombre,
  « par e-mail » insécable dans le titre. Vérifié de bout en bout sur le simulateur contre le
  projet hébergé : une prise de 63 secondes, l'anneau passé au vert à 1:00, l'analyse étape par
  étape, puis le profil avec ses vraies mesures (109 mots par minute, sous la zone), puis le compte.
- **Build 67** archivé depuis une copie de travail propre au commit qui porte ce paragraphe,
  envoyé à App Store Connect par l'Organizer (« Upload completed », `uploadedBuildNumber` 67).

## L'Arène redessinée (2026-12-06)

- **La bascule reste** en haut (« Mes duels », « Face-à-face », et « Le sujet » quand il est
  allumé) : empilées, les deux portes laissaient le duel en bas de page, invisible sans défiler. Détail et maquette écartée : `docs/DESIGN-PASS.md` (« C1, C3 », 2026-12-06).
- **Rétor a son image**, tirée du tribunal de la ville par `packages/ville/outils/affiches.mjs`
  (`apps/mobile/assets/arene/retor.jpg`, 1086 × 750). Le duel devient une carte : la photo, « VS »,
  la place de l'adversaire. La boîte vide « Aucun duel en cours » et son bouton sont retirés.
- **`components/ui/VerreStatut.tsx`** : le verre sous l'heure, sorti de l'accueil pour servir à
  chaque onglet qui défile ; l'accueil et l'Arène l'utilisent.
- **Le texte** : `duel.sujetAide` prend une espace insécable entre « en » et « 48 h ».
- **Vérifié** sur le simulateur (iPhone 18 Pro) contre le projet hébergé, sans compte.
  `npm run check` vert.

## La Ville et Progrès redessinés (2026-12-06)

- **La scène** : l'échelle des difficultés sur une ligne, la croix en verre. **Le résultat** :
  confettis et halo d'or sur une victoire, retour haptique, la difficulté jouée sous le verdict,
  la feuille qui monte au lieu de sauter, les compétences qui poussent. **Une partie rouverte**
  s'ouvre sur l'image de son lieu ; `usePartie` lit la clé du lieu (`cle_lieu:lieu`). Détail :
  `docs/DESIGN-PASS.md` (« La Ville : la scène, son résultat, une partie rouverte »).
- **Progrès** : le débit sur la nuit avec la jauge du profil, les vignettes des lieux dans le
  journal, les compétences à découvrir en puces, le verre sous l'heure (« D1 », 2026-12-06).
- **Une activité de La Ville** : l'image du lieu en tête, la pastille des scènes gagnées, chaque
  scène en carte avec les barres de sa difficulté gagnée ; sur elle et sur une partie rouverte, le
  verre couvre la rangée du bouton retour et y montre le titre en petit une fois le grand passé
  dessous (« La Ville : une activité », 2026-12-06). Vérifiés sur le simulateur. Part dans le build 71.
- **La fiche d'un lieu** sur la carte : la carrière sur la nuit avec sa barre d'or, les activités
  construites comme les scènes de la page d'une activité (« La Ville : la fiche d'un lieu »,
  2026-12-06). Vérifiée sur le simulateur (Tribunal, Café). Part dans le build 71.
- **Le verre sous l'heure partout** : le journal et dix-huit autres pages (duels, face-à-face et
  son bilan, Récompenses, Rebecca, le retour d'une prise, les défis, le règlement, le vote, le
  podium, le rendez-vous) défilaient sous l'heure sans verre. Le journal a le verre dépoli des
  onglets ; les autres passent par `components/ui/DefilementVerre.tsx`, une ScrollView qui porte son
  verre (clair, ou de nuit sur les pages de nuit). Vérifié sur le simulateur (journal, Récompenses,
  face-à-face). Part dans le build 71.
- **Défier un ami** : la page continue la porte de l'Arène (la nuit, le versus, le sujet en grand),
  le bouton reste au-dessus du clavier, le retour flotte en haut. Un bouton plein désactivé devient
  neutre dans toute l'app (« C5, défier un ami », 2026-12-06). Vérifié sur le simulateur (vide,
  rempli, la porte, le formulaire du rendez-vous). Part dans le build 71.
- **Rebecca** : une seule page, celle de l'accueil avec sa photo sur scène, ouverte aussi depuis Moi
  et le bilan d'un face-à-face ; la page F1 et sa phrase-titre disparaissent (`rebecca.corps`,
  `rebecca.voirRecompenses`, `rebecca.plusTard` retirées de `fr.ts`) (« F1, le pont vers Rebecca »,
  2026-12-06). Vérifié sur le simulateur. Part dans le build 71.
- **Le retour d'une prise relu** : rouvert depuis le journal, l'accueil, Moi ou un acte, il n'avait
  aucun retour en haut et finissait sur « Retour à Aujourd'hui », qui sortait du journal. Il a
  maintenant un bouton retour sous l'heure, le verre couvre sa rangée, et les suites d'un résultat
  (défi suivant, carte, Aujourd'hui) ne s'affichent que juste après l'analyse (`frais` passé par
  `EcranAnalyse`) ou sans page dessous (une notification). Vérifié sur le simulateur depuis le
  journal ; test ajouté. Part dans le build 71.
- **Le face-à-face, avant le débat** : Rétor a son visage, découpé de son image au tribunal
  (`assets/arene/retor-portrait.jpg`), dans un anneau d'or, au lieu d'une icône ; les quatre tons
  sont deux rangées de deux cases égales (« Bienveillant » restait seul sur une ligne), les deux
  voix côte à côte. Vérifié sur le simulateur. Part dans le build 71.
- **Le duel** : le sujet sur une carte de nuit en tête, plus de tête qui répétait les sièges, les
  sièges clairs avec l'anneau d'or de la personne, le retour en haut. **Le bilan d'un face-à-face** :
  le visage de Rétor dans le versus (« C6, le duel ; le bilan d'un face-à-face », 2026-12-06).
  Vérifiés sur le simulateur avec le compte de test (`supabase/tests/compte-ecrans.mjs`) : un débat
  gagné rouvert du journal, un duel créé depuis « Défier un ami ». Part dans le build 71.
- **Les pages publiques** (`apps/web`) : les boutons de la page du duel ont la forme et le halo
  orange de l'app ; les pages Confidentialité et Conditions se lisent par blocs, l'adresse de contact
  est un lien, « Revenir » n'apparaît que si l'on vient d'une autre page du site (« Les pages
  publiques », 2026-12-06). Vérifiées dans Safari sur le simulateur : l'invitation d'un duel, le lien
  vers la confidentialité et le retour. Mises en ligne avec `fly deploy`.
- **L'invitation à un duel** (`apps/web`, 2026-12-07) : la page s'ouvre sur le versus de l'app (la
  photo ou l'initiale de la personne qui défie contre la place en pointillé d'or de qui lit), le sujet
  sur la carte de nuit avec la durée et le délai ; l'attente et le verdict reprennent le versus, l'or
  et un trophée au vainqueur. Le chronomètre de l'enregistrement était caché sous le disque de
  l'anneau, en production aussi : corrigé. Migration `20261207100000_invitation_avec_photo` en ligne
  (`lire_duel_par_jeton()` rend `inviteur_avatar`) ; `arene.sql` 207 sur 207 sur PGlite. Vérifiée
  dans Safari sur le simulateur avec une vraie photo, et chaque état rendu dans Chrome avec des
  réponses simulées (« L'invitation à un duel, `/duel/:jeton` sur le web »). Mise en ligne avec `fly deploy`.
- **L'espace de Rebecca** (2026-12-07) : les listes déroulantes dessinées comme les champs, les
  boutons désactivés neutres, l'accueil sans fil qui répète le titre et avec des tuiles qui
  remplissent leur ligne (« L'espace de Rebecca : les listes, les boutons, l'accueil »). Vérifié
  connecté au compte admin, page par page, dans Chrome. Mis en ligne avec `fly deploy`.
- **L'espace de Rebecca, page par page** (2026-12-07) : la rangée « Enregistrer » collée au bas des
  fenêtres longues, une ligne créée naît définitive (`saisieVierge` et `saisieExerciceVierge` à
  `provisoire: false`, `vierges.test.ts`), « Provisoire » dit une fois au-dessus d'une liste qui l'est
  entièrement, les paliers sous une ligne De, À, Note, les actes dans une fenêtre, une seule action
  pleine sur « Les défis », les nombres des réglages hors police de code (« L'espace de Rebecca, page
  par page »). Vérifié connecté au compte admin, chaque page et ses fenêtres, dans Chrome. Mis en
  ligne avec `fly deploy`.
- **L'accueil de l'espace de Rebecca, refait** (2026-12-07) : « À faire » sans files à zéro, la
  semaine sur huit semaines avec celle d'avant, « À finir » avec sa progression (la grille, les 529
  scènes à relire, les textes provisoires), les fonctions en ligne en mots ; la connexion sur la nuit
  de l'app (« L'espace de Rebecca : l'accueil et la connexion, refaits »). Migration
  `20261207120000_tableau_de_bord_tendance` en ligne (`tableau_de_bord()` rend `semaines` et
  `a_ecrire.scenes`), `supabase/tests/tableau_de_bord.sql` 11 sur 11 sur PGlite. Vérifié connecté
  au compte admin, à 1440 et à 402 px. Mis en ligne avec `fly deploy`.
- **Les listes de l'espace de Rebecca s'ouvrent d'un clic** (2026-12-07) : la ligne entière ouvre sa
  fenêtre (`LigneOuvrable.tsx`, `.ligne-ouvrable` dans `global.css`), plus de « Modifier » par ligne ;
  supprimer un critère passe dans sa fenêtre ; le sujet de la semaine en carte en tête des sujets à
  la place du filtre « En cours » ; les listes vides avec l'icône de leur page ; les lieux avec leur
  image (`apps/admin/public/lieux`, copiées de `apps/mobile/assets/lieux` en 220 px) ; les réglages
  alignés ; le compte à droite des filtres (« L'espace de Rebecca : les listes s'ouvrent d'un
  clic »). Vérifié connecté au compte admin, à 1440 et à 402 px. Mis en ligne avec `fly deploy`.
- **Les personnes, les annonces, les personnages et le parcours de l'espace de Rebecca** (2026-12-07) :
  la fiche d'une personne (formule, région, suspension) avec ses actions, les comptes sans
  inscription dans leur onglet ; l'aperçu de l'annonce en iPhone verrouillé à l'échelle ; un buste
  par personnage (`composants/ville/Buste.tsx`, tiré de `apparence`) ; le parcours en étapes
  numérotées, la règle qui s'ouvre d'un clic ; les filtres en pastilles sur téléphone (« L'espace
  de Rebecca : les personnes, les annonces, les personnages, le parcours »). Vérifié connecté au
  compte admin, à 1440 et à 402 px. Mis en ligne avec `fly deploy`.
- **Les défis et les exercices, sans doublons** (2026-12-07) : un crayon par acte, la suppression
  d'un acte dans sa fenêtre ; « Provisoire » dit une fois quand tout l'acte l'est, plus de
  « Validé » par défi, plus de seuil sur un jeu ; plus de bordure orange sur les compétences sans
  exercice (« L'espace de Rebecca : les défis et les exercices, sans doublons »). Vérifié connecté au
  compte admin à 1440 px. Mis en ligne avec `fly deploy`.
- **Progrès, ce mois-ci** : « 6 scènes jouées » comptait chaque partie, rejouées comprises, à côté
  de « 1 scène gagnée » qui compte les scènes distinctes ; sous trois « Gagné » de la même scène dans
  le journal, la ligne se contredisait. Le premier chiffre dit « parties jouées » (`progres.mois.scenes`,
  `progres.mois.scene`), le mot que l'app donne déjà à une partie (« Cette partie ne compte pas »).
- **L'accueil** : le titre de « Ta dernière scène » passe sur deux lignes au lieu d'être coupé.
- **Moi** : la carte de nuit (avatar dans un anneau d'or, prénom, abonnement, les trois chiffres
  dans des cases de verre), le portrait de Rebecca. **Réglages** : une tuile de couleur par ligne.
  Le verre sous l'heure sur les deux (« G1, G3 », 2026-12-06). Vérifiés sur le simulateur.
- **Build 69** archivé depuis une copie de travail propre au commit qui porte cette ligne : la
  première minute, l'Arène (la bascule en haut), La Ville, Progrès, Moi, Réglages, et `note_max`
  lu par l'app (migration en production avant le build). **Le 69 d'App Store Connect n'est pas
  cette archive** : l'envoi par l'Organizer de Xcode a pris la ligne sélectionnée, l'archive 67,
  et Xcode l'a renumérotée 69. Le 69 de TestFlight est donc le binaire du 67. Le build 70, archivé
  depuis main et envoyé par `xcodebuild -exportArchive` avec `apps/mobile/exportOptions.plist`
  (`manageAppVersionAndBuildNumber` à `false` : il part avec son propre numéro ou il échoue), est
  le premier qui porte ces écrans. Plus d'envoi par l'Organizer.
- **Le texte** : `ville.competences.aDecouvrir` devient « Pas encore travaillées », la liste est
  dessinée en puces dessous.
- **Vérifié** sur le simulateur contre le projet hébergé : « Ton avis sur sa carte » (Café, Le mot
  juste) joué perdu puis gagné, le résultat capturé pendant les confettis, la partie rouverte
  depuis le journal, Progrès de haut en bas. Les scènes parlées n'ont pas pu être jouées sur ce
  simulateur : le modèle de reconnaissance française d'iOS n'y monte plus (kLSRErrorDomain 300,
  même après un redémarrage) ; elles partagent la même feuille de résultat.
  `npm run check` vert.

## Les pages qui se présentaient, build 68 (2026-12-06)

Roch a ouvert la page de la grille dans l'admin, au hasard, après que la passe du texte avait été
annoncée finie, et y a lu « Ta grille note les prises de l'Arène… » sous le titre et « Tu reçois
une grille complète, à corriger avant de la publier. » sur le brouillon vide. Relu ensuite moi-même,
page par page, l'admin entier (57 écrans), les six pages publiques, l'app entière (`fr.ts` ligne à
ligne, y compris les listes que l'outil d'écrans ne montre pas) et le texte venu de la base.

- **Admin** : environ 130 phrases retirées ou raccourcies. Plus de phrase sous un titre de page
  (sauf une consigne de travail), des aides de champ réduites au format, plus de ligne sous les
  interrupteurs, plus de « Le reste est gardé » ni de « comme tu l'expliquerais à une collègue »,
  des confirmations à une seule conséquence ou sans message. Les réglages sans libellé dans `fr.ts`
  sont tous masqués de la page Configuration (vérifié contre la base).
- **Page du duel** : sept phrases (« Chacun répond au même sujet de son côté », l'aide du prénom,
  le duel clos en deux phrases…).
- **App** : « Ton retour arrive ici » écrit deux fois sur l'écran d'attente, « Tes réponses
  construisent ton parcours », « Comment ça se passe » en trois étapes sous Rétor, l'aide du prénom,
  le vide de Progrès en deux phrases, « Avec Rebecca · ce mois-ci ». Réglages ne parle plus de
  votes ni de podium quand l'Arène est éteinte : l'interrupteur devient « Montrer mon prénom et ma
  photo / Sinon, ta maison dans la ville porte son adresse. ».
- **La règle** : point 7 de « How the text must not sound » (`docs/STRINGS.md`), « The page that
  introduces itself ». L'entrée de `docs/DESIGN-PASS.md` note la maquette écartée (X2, « Ton retour
  arrive ici » devient « Ton retour »).
- **En ligne** : serveur, admin et pages publiques déployés depuis une copie propre ; les sept
  routes en 200 sur les deux noms ; les anciennes phrases absentes des fichiers servis, les
  nouvelles présentes. Aucune migration : rien n'a changé dans la base.
- **Vérifié** : tests admin (184), web (37), app (325), `npm run strings` ; sur le simulateur contre
  la production, sans compte : l'accueil, l'Arène, Progrès, Moi, Réglages et la suppression du
  compte, le nouveau duel, la bienvenue, les questions.
- **Build 68**, archivé depuis `/Users/roch/Desktop/LEQ-build68` et envoyé sur App Store Connect le 2026-12-06 (« Upload succeeded », numéro 68).
- **Après la refonte de Moi, Réglages et Progrès** (relue sur le simulateur) : Arène éteinte, la
  ligne de notifications dit « Duels », « Réponses et verdicts » (elle annonçait l'Arène et ses
  classements) ; l'interrupteur du prénom perd sa ligne d'aide, que la ligne « Apparaître dans la
  ville » juste en dessous disait déjà ; la carte des mots béquilles ne dit plus deux fois « six
  semaines ». **Build 70**, archivé depuis `/Users/roch/Desktop/LEQ-build70` à 831f2db et envoyé
  sur App Store Connect le 2026-12-06 (« Upload succeeded », numéro 70) : le premier build avec les
  écrans de la refonte et ce texte.
- **Pour le build 71** : sous « Défier un ami » (et sur la carte du duel dans l'Arène), « Vous avez
  48 h pour répondre. » devient « Le duel dure 48 h. » : le « vous » des deux joueurs se lisait
  comme un vouvoiement dans une app qui tutoie partout.
  Sur la page d'un duel, la carte sous les deux sièges ne répète plus ce qu'ils disent (« Personne
  n'a encore rejoint le duel. », « Ta réponse est envoyée », « {{nom}} n'a pas encore répondu. ») :
  les sièges disent qui est là et qui a répondu, la carte dit la suite et le temps qui reste.
- **Admin, 2026-12-07** : « provisoire » ne s'affiche plus nulle part. Les trois phrases « Ces
  thèses / sujets / textes sont provisoires. Remplace-les par les tiens. » sont retirées ; l'état
  s'appelle « À relire » (pastille, sous-titre d'un acte, « À finir » de l'accueil, interrupteur des
  formulaires) et ses cinq lignes d'aide (« Désactive-le quand… », « Laisse-le activé tant que… »)
  sont retirées. Retirées aussi : l'aide d'une distinction (« elle n'a ni coût ni plafond »), celle
  du lien de réservation d'un atelier, la phrase de présentation de la modération ; l'aide de la
  récompense d'un atelier, qui répétait son libellé, devient « Optionnelle. ». Règle dans
  `docs/STRINGS.md`, point 7.
- **Admin, 2026-12-07, suite** : le point 7 appliqué aux aides restantes. Retirées : les lignes
  sous les interrupteurs « En ligne » d'un jeu et d'un lieu (« Hors ligne, le jeu disparaît de la
  ville », « … le lieu disparaît de la carte »), sous « Active » d'une règle du parcours et sous
  « Publié » d'un atelier. L'aide de l'image d'une récompense et d'un atelier devient
  « Optionnelle. ». Gardées : l'interrupteur d'une formule (ses abonnés repassent à Gratuit) et
  « Pour tout le monde » d'un défi, qui coûtent quelque chose à d'autres.
- **Build 71**, archivé depuis `/Users/roch/Desktop/LEQ-build71` à bca3a58 et envoyé sur App Store
  Connect le 2026-12-07 par `xcodebuild -exportArchive` avec `apps/mobile/exportOptions.plist`
  (« Upload succeeded », `CFBundleVersion` 71) : la passe d'écrans du 2026-12-06 (La Ville, défier un
  ami, le pont vers Rebecca, le duel, le face-à-face, le retour relu, Progrès) et la carte du duel
  allégée. Aucun changement natif depuis le 70, aucun chemin audio touché.

## La grille dictée garde les axes de sa version (2026-12-06)

Roch a dicté un deuxième critère sur la version 1 (sept axes, dont « Usage du « je » ») : la
proposition n'en avait plus que six. La consigne du modèle disait « six axes, décidés en
septembre » à côté de « garde le reste », et septembre gagnait. Maintenant
(`apps/serveur/src/grille/proposer.ts`) :

- la version corrigée passe avant septembre (nombre d'axes, total, répartition) ; un axe ne
  disparaît que si elle le demande ;
- un axe de la version absent de la réponse est renvoyé une fois au modèle, sans user une
  correction ; la seconde réponse tient, puisqu'elle a pu demander de le retirer ;
- l'aperçu nomme sous « Retiré de cette version » ce que « Remplacer » enlèverait.

Vérifié en ligne sur la version 1 (déployé à `f7e1dee`) : une dictée d'un axe « exemples
concrets » propose huit axes, « Usage du « je » » compris, sur 40 ; rien n'est gardé, la version 1
a toujours ses sept axes. Serveur 369 tests, admin 186, strings et lint verts.

Relu ensuite en entier, la page et ce qu'elle déclenche. Trois défauts de plus :

- **La note était affichée sur la somme des critères.** Le serveur compose la note sur
  `note_max_prestation` (30), mesure 65 %, jugement 35 %, quel que soit le nombre d'axes. L'admin
  écrivait « note sur 35 », l'aperçu de la dictée « sur 40 », la consigne du modèle « la note est
  la somme des axes », et l'app aurait affiché « 24 sur 35 » (ou « 30 sur 10 » quand un axe jugé
  reste sans réponse) dès qu'une grille autre que six fois cinq points serait publiée. Le
  maximum est écrit avec chaque note (`evaluations.note_max`, migration `20261206193000`, en
  ligne), l'app le lit (prochain build), l'admin lit la Configuration, l'aperçu et la consigne
  composent la note comme le serveur. Vérifié en ligne : « 7 critères · note sur 30 », aperçu
  « 13,5 sur 30 · 21,3 sur 30 · 30 sur 30 » ; une prise de bout en bout passe avec le serveur
  déployé à `9214f3d`.
- **« Publier » promettait ce que seul l'écran tenait.** Une version publiée ne bouge plus côté
  base (`grille_publiee_figee`, migration `20261206194000`, en ligne). `publier_grille` n'avait
  aucun test : `supabase/tests/grille-pglite.sql`.
- **Deux brouillons vides (versions 2 et 3, septembre et octobre) recouvraient la version 1** :
  la page s'ouvrait sur un brouillon vide. Supprimés depuis l'admin, après y avoir essayé l'ajout,
  la modification et la suppression d'un critère à la main.

## L'espace de Rebecca essayé page par page (2026-12-15)

Roch, 2026-12-15 : il ne doit plus avoir à vérifier lui-même ce qui a été construit. Chaque page de
l'admin parcourue en navigateur contre le projet hébergé, à 1440 et à 390 de large (erreurs de la
console, requêtes en échec, texte cassé, débordement : aucun sur les 26 pages), puis utilisée :
création, modification et relecture en base d'un défi, d'une thèse, d'un sujet, d'une récompense,
d'un atelier, d'un exercice et d'une règle du parcours, chaque ligne d'essai éteinte (« Essai
Claude ») puis supprimée avec les droits du compte admin. Toutes les fenêtres ouvertes (critère,
dictée, règlement, fiche d'une personne, formules, palette) sans rien enregistrer. Trois défauts,
corrigés :

- **Le menu cachait six pages sur un écran d'ordinateur portable.** À 900 px de haut,
  Signalements, Abonnements, Demandes de données, Configuration, Fonctions et Formules étaient
  sous le bas du menu, sans rien qui le dise, la page ouverte comprise. Le menu fait défiler la
  page ouverte jusqu'à elle et s'estompe en bas tant qu'il reste des pages dessous
  (`Layout.tsx`, `Layout.module.css`).
- **Un défi acceptait un seuil plus haut que la note maximale.** Enregistré avec 40 quand chaque
  prise est notée sur 30, il n'aurait jamais pu être réussi. Le seuil est borné par
  `note_max_prestation` et son aide dit « Sur 30. » (`validerDefi`, `FormulaireDefi`). L'erreur
  prend la place de l'aide sous le champ : elle dit « 30 au maximum. » au lieu de « Au-dessus de
  la note maximale. », qui faisait disparaître le nombre au moment où Rebecca en a besoin. Pendant
  le chargement, plus de ligne du tout : « Note totale à atteindre sur la grille. » redisait le
  libellé (relu le 2026-12-16).
- **Ce que Rebecca tape gardait l'espace de son clavier devant « ? ! ; : » et dans « ».** Le
  téléphone pouvait couper la ligne avant le point d'interrogation. Seul le contenu de La Ville
  passait par la typographie ; les sujets, thèses, défis, exercices, récompenses, ateliers,
  annonces, jeux et critères de la grille aussi maintenant (`modele/texte.ts`). Cinq des sept
  critères de la version 1 de la grille ont encore l'ancienne espace : ils la perdent au prochain
  enregistrement.

Les pages publiques (confidentialité, conditions, invitation à un duel, à 390 et à 1440) : propres.
Un défaut : un lien coupé ou mal tapé (`/duel` sans son jeton, `/Confidentialite`, une barre finale)
affichait le JSON de l'API, « {"ok":false,"erreur":"introuvable"} ». Le serveur répond la page
publique à tout navigateur qui demande une page qu'il ne connaît pas, le JSON reste pour l'app et
les jobs (`http.ts`), et `/duel` sans jeton dit « Ce lien ne mène à aucun duel. ».

Les dictées, envoyées par écrit sur le site en ligne jusqu'au brouillon, sans rien enregistrer
(défi, récompense, atelier, scène) : toutes rendent un brouillon. Un défaut : la scène dictée
« un vélo d'occasion avec Mamadou » est revenue en « Marchander des mangues ». La consigne donnait
les scènes de l'activité « à ne pas refaire », « Le vélo d'Yvon » en était une, et le modèle a
remplacé ce qu'elle avait nommé sans le dire. Ce qu'elle nomme reste maintenant dans la scène
(`consignesScene`). Vérifié en ligne le 2026-12-16 : la même dictée rend « Marchander un vélo au
marché », avec Mamadou et l'entretien.

Déployé le 2026-12-16 (51ce13a, version 104 de `leq-serveur`) et revérifié sur le site en ligne :
le menu sur Signalements, le seuil 40 refusé avec « Sur 30. », la thèse enregistrée avec ses
espaces fines, `/duel`, `/Confidentialite` et `/nimporte` qui ouvrent une page, l'API qui garde
son JSON.

Trouvé et laissé en l'état, à décider par Roch : le projet hébergé a un acte 4 « Test » (sous-titre
« test », créé le 2026-09-12) qui porte le défi « Défends ton idée pendant cinq minutes », actif et
pour tout le monde, alors que le seed le met en dernier de l'acte 2 ; l'acte 3 n'a aucun défi.

## Une annonce se retire (2026-12-23)

L'app liste les vingt dernières annonces à tout le monde, et l'admin n'avait aucun moyen d'en
reprendre une : l'annonce d'essai « Roch est hyper belle!!! » (2026-10-10) était sur chaque
téléphone, et une annonce envoyée par erreur l'aurait été pour toujours. Chaque annonce envoyée a
maintenant « Retirer », après confirmation : elle disparaît de l'app, la notification déjà reçue
reste sur les téléphones. La ligne reste marquée `retiree_le` : le plafond du mois la compte
toujours, et une annonce retirée avant son envoi ne part pas (`20261223100000`, poussée ;
`lireAnnonce` côté serveur ; `retirerAnnonce` et la page Annonces). La confirmation d'envoi disait
« Une fois envoyée, elle ne peut plus être retirée. », devenu faux : « Elle part tout de suite sur
tous les téléphones. ». La confirmation de retrait dit seulement « La notification déjà reçue reste
sur les téléphones. » : « Elle disparaît de l'app. » redisait le bouton « Retirer » (relu le
2026-12-23).

## Complet s'achète dans l'app (2026-12-23)

Complet se vend dans l'App Store par RevenueCat (ADR-013) : 7,99 € par mois ou 59,99 € par an,
7 jours offerts (prix choisis par l'assistant, raisons dans `docs/EXTERNAL-SERVICES.md`).
L'écran E1 (`/abonnement`) dit ce que Complet donne, les deux durées aux prix du magasin, un
bouton, et les conditions qu'Apple exige ; un abonné y lit son renouvellement et « Gérer mon
abonnement » ; un invité voit tout et crée son compte au moment de payer. On y arrive par Mon
compte et par les trois portes qui s'arrêtent à une limite : les scènes à voix haute du jour et
les face-à-face du mois (porte de l'Arène et écran de préparation), où « Passer à Complet »
remplace le bouton qui ne peut plus servir. Le serveur relit RevenueCat à chaque webhook et après
chaque achat, et écrit la ligne `revenuecat` d'`abonnements` (`apps/serveur/src/abonnements`,
`20261223110000` poussée : `formules.produit_store = 'complet'`). Les achats d'essai (TestFlight,
App Review) donnent Complet sans écrire d'argent dans `paiements`. Sentry reçoit les plantages des
builds de production, sans capture d'écran ni ligne de console. Politique de confidentialité et
conditions mises à jour (plantages en Allemagne, abonnements aux États-Unis, renouvellement
automatique).

Relu écran par écran le 2026-12-23. L'essai était dit quatre fois : une pastille « 7 jours
offerts » sur chaque carte, le bouton, les conditions ; la pastille ne s'affiche plus que si les
deux durées diffèrent sur l'essai. « renouvelé automatiquement » ne s'accordait à rien :
« renouvellement automatique ». Le titre d'un abonné, « Complet est actif », se lisait comme un
interrupteur : « Tu as Complet », aussi pour qui l'a reçu sans l'acheter (au lieu de « Complet »
puis « Tu as déjà Complet. »). La fin d'un abonnement non renouvelé dit « Expire le … », comme les
réglages de l'iPhone. Pages légales : « en cas de plantage », la promesse sur la voix couvre aussi
les rapports, et l'essai gratuit « devient payant aux mêmes conditions ».

## Le quartier relu au doigt (2026-12-23)

Marché sur le simulateur contre la base hébergée, avec le compte des écrans (« Camille ») : toute
la ville avec ses trois maisons de joueurs, la fiche de « Nounoush », « Défier » jusqu'à l'écran
du nouveau duel (sans le créer : la personne en face est réelle). Ce qui a changé :

- **« Défier » s'ouvrait sur un refus.** Quelqu'un dont la maison n'est pas encore dans le
  quartier (aucune scène terminée, ou la maison cachée dans les Réglages) écrivait son sujet,
  touchait « Créer le duel », et lisait seulement là `hors_du_quartier`. La fiche lit maintenant
  `ma_maison()` (migration `20261223140000_ma_maison`, poussée ; `quartier.sql` 148 sur 148 sur
  le projet hébergé) : le bouton reste éteint et la ligne dessous dit ce qui manque ; « Active
  « Apparaître dans la ville » dans les Réglages pour défier. » ouvre les Réglages. Vérifié :
  maison cachée, la ligne, les Réglages, la maison rendue visible, « Défier » rallumé au retour
  dans la ville. Relu le 2026-12-23 : « Ta maison est cachée. » redisait la phrase suivante, qui
  nomme maintenant l'interrupteur tel qu'il est écrit dans les Réglages ; « pour pouvoir
  défier » devient « pour défier ».
- **Le profil d'une autre personne.** Après une déconnexion, l'invité suivant lisait sur l'écran
  du compte « TON PROFIL 109 mots/min », le profil de la personne partie : le téléphone gardait
  son premier profil, ses réponses et son prénom. La déconnexion les efface (les réglages du
  téléphone restent), renvoie la personne suivante à l'accueil même après un redémarrage, et une
  prise pas encore envoyée part sous le compte qui s'en va, ou est abandonnée hors ligne, jamais
  envoyée plus tard sous la session d'un autre.
- **Les données d'une autre session.** Revenir dans un compte depuis une session d'invité gardait
  en cache ce qui avait été lu pour l'invité : la ville a rouvert l'éditeur de personnage d'un
  compte qui en avait un, sans son titre. Quand la personne change, tout est relu.

## Une session perdue n'est plus « Pas de réseau » (2026-12-23)

The tribunal scene froze at 0:00 on the Pro Max simulator, then said « Pas de réseau » with an
endless « Réessayer ». Cause, proven: « Se déconnecter » on another phone used Supabase's default
global sign-out, which revoked every session of the account. PostgREST kept accepting the access
token until it expired, the server's `getUser` refused it at once (401 on every phrase, about ten
a second while speaking), and the app read the 401 as a network failure. What ships, walked on
the simulator against production with « Camille » (revoked from a second sign-in, then reconnected):

- « Se déconnecter » signs out this phone only (`scope: 'local'`); deleting the account stays global.
- A 401 from the server renews the session once. A renewal the account refuses signs this phone
  out locally; a renewal that could not be asked (no network) keeps the session and waits.
- A phone left without a session opens a guest session, as on the first launch.
- When the phone held an account and lost it without the person signing out, Aujourd'hui says
  « Tu as été déconnecté·e · Reconnecte-toi pour retrouver ta série et tes points. » and opens
  « Retrouve ton profil. ». The card goes when an account signs in again. A scene that loses its
  session stops at once with « Tu as été déconnecté·e. Cette partie ne compte pas. » and « Me
  reconnecter » (the stack usually resets to Aujourd'hui first, where the card says it). Read on
  2026-12-23: « : reconnecte-toi pour la rejouer » said the button again, and so did « : tu peux
  la reprendre » on the call panel and « : tu peux le rejouer » in « En direct »; all three cut
  (STRINGS, point 7).
- A word is cut into a phrase once, whatever order the recogniser lists the words in.

Found on the way, fixed, each with a test that fails on the old code:

- **The app aborted** when the recogniser failed the instant a scene began: the step gave the
  audio session back while the recorder was still opening, and iOS killed the app (AURemoteIO RPC
  timeout, two crash reports on 2026-12-23). A stop now waits for the recorder to open. Same race
  on a phone if the person closes the scene at that instant.
- **A silence listed twice** on the result (« 0:01 · silence de 4 s » on two lines): the plea's
  verdict already records each long silence with its cost, and the step added the session's
  silences again. Also, the clock and « J'ai fini » landing together closed the step twice; it
  closes once.
- **A cited piece that is neither decisive nor harmful** drew a small dot whose text started
  further left than the other lines; every mark now sits in one 18 pt column.

Simulator note: on Xcode 27 the iOS simulators re-download the French on-device speech model at
boot as a cryptex they cannot mount, so recognition fails with kLSRErrorDomain 300. Moving
`MobileAsset/AssetsV2/com_apple_MobileAsset_UAF_Siri_Understanding/purpose_auto/c5e101a2….asset`
out of the device's data and rebooting gives server recognition for the next scenes. Release
builds on a phone require on-device recognition and check that it is supported, so this is
simulator only.

Found while taking the store's result screenshot, fixed, each with a test that fails on the old
code, then won on the simulator in Difficile (« Objection repoussée », no silence line):

- **Rétor's objection counted as the person's silence.** A silence that began a second before a
  character's line kept its whole length, the line included (« silence de 12,1 s »). A silence is
  now cut around every line it crosses (`sansLesRepliques`, used by Plaider, Répondre, Conversation).
- **A plea could end before the objection** (« J'ai fini » at 20 s, the objection at 35 s) and win
  without answering it, then show « Gagné » above « Objection restée sans réponse ». My decision:
  « J'ai fini » shows once the objection has been raised (`plaidoirieFinissable`); a plea ended
  with it standing left it unanswered (`objectionAuBilan`); an objection the clock never reached
  gets no line. The button does not wait for the answer to be read, which forced a silence.
- **An answer to the objection dated before it.** Apple's older recogniser (the simulator's, and
  iPhones below iOS 26) gives provisional words a time of zero, or one tens of seconds stale. A
  phrase whose time is not within 5 s before its arrival is dated on arrival (`finDe`).

- **Build 72**, archived from `/Users/roch/Desktop/LEQ-build72` at 902bbc4 (with af4e7a9) and
  uploaded on 2026-12-23 by `xcodebuild -exportArchive` (« Uploaded LEQ », `CFBundleVersion` 72):
  everything above. Still version 0.1.0, like every TestFlight build so far.
- **Version 1.0 from build 73.** App Store Connect only attaches to a store version the builds
  whose `CFBundleShortVersionString` matches it, and the store version is 1.0, so `app.json` says
  `"version": "1.0"` (the exact string, not 1.0.0). Nothing in the app reads its version.

## Le face-à-face devient une voix (2026-12-23)

Roch rated the face-à-face -5 out of 10: a text chat with audio attached. What ships (the server's
live route is in 3204a17, ADR-015):

- **The screen is a live voice view** (`face-a-face/[debatId].tsx`, `components/debat/OrbeVoix.tsx`).
  One shape in the middle moves with the voice of whoever speaks: gold for the person, blue for
  Rétor, turning while he thinks, still and matte when the microphone is off or the debate is
  paused. One status line says who has the floor. The written exchange opens under « Texte »; his
  words appear in it at the pace of his voice. Micro, Mains libres, Pause, Terminer (confirmed).
  Leaving the app pauses the debate. Entry in `docs/DESIGN-PASS.md`.
- **Rétor answers live** on `gpt-realtime-2.1-mini` when the server says protocol 3 (`pret.direct`),
  and the phone keeps listening while he speaks, with Apple's echo cancellation (`patches/`
  applies voice processing in the debate's `voiceChat` session, applied by `postinstall`). A voice
  over his stops him on the phone at once, `reprendre_parole.entendu_ms` tells the server where,
  and the written turn keeps only the words heard, ending on « … » (`texteCoupe` mirrors the
  server's `motsEntendus`). Against the server in production today (protocol 2) the app keeps the
  written path, and its replies appear word by word at an estimated pace.
- **Reasoning effort `low`**: first audio 0.66 to 0.94 s instead of 1.2 to 1.7 s (ADR-015).

Found while driving the real providers, fixed, each with a test that fails on the old code:

- **A turn lost to the transcriber** (production today): the provider commits a sentence at each
  pause and sends its words up to a second later. « J'ai fini » pressed in between closed the turn
  empty, and Rétor answered as if the person had said nothing. `terminer` now waits for every
  committed sentence (3 s cap) (`openai/flux.ts`, `flux.test.ts`).
- **A dead microphone after « Reprendre le débat »**: the new screen opened its recorder while the
  old one was still closing the shared audio engine. A debate's audio now waits for the previous
  one to hand the engine back (`debatAudio.ts`, `debatAudio.test.ts`).

Walked on the iPhone 18 Pro simulator against a local server: with the real providers, the
person's turn, « Rétor réfléchit », « Rétor te répond », 13 s of his voice through the speakers
with no false cut; with stubs, mute, pause and resume (the server gets `micro` false then true),
the text panel, the end confirmation and « Analyse du débat ». Not seen on a phone yet: a cut by
voice with sound (the Mac's output was muted) and the hands-free ring.

**Live.** The server was deployed on 2026-12-23 at ba9af86 from a clean worktree, on Roch's
instruction (version 110, both machines started, `/sante` 200): protocol 3 and the lost-turn fix
are in production. **Build 74** (version 1.0), archived from `/Users/roch/Desktop/LEQ-build74` at
0ecf3d0 and uploaded the same day by `xcodebuild -exportArchive` (« Upload succeeded »,
`CFBundleVersion` 74), carries the voice view, the live Rétor and his one voice. `leq://diagnostic`
passed before the archive (recording chain and face-à-face audio).

**Rétor has one voice, `cedar`** (my design call, asked by Roch on 2026-12-23): he is drawn and
spoken of as one man, and « Une femme » on the preparation screen put a woman's voice in his
face. The choice is gone from build 74 (ADR-015).

**App Store Connect and RevenueCat (2026-12-23).** Paid Apps agreement active. The two
subscriptions exist in group « Complet »: `leq_complet_mensuel` 7,99 € and `leq_complet_annuel`
59,99 €, 7 days free, 175 territories; attached to version 1.0 in a draft submission on
2026-12-24 (below). RevenueCat: products, entitlement `complet`, offering
`default`, webhook « Serveur LEQ » active. The « Configuration temporaire » API key is revoked;
revoking the « Serveur LEQ » key was refused by the permission check and it stays. The App Store
Server Notifications URL is set (2026-12-26): Roch typed his RevenueCat password to reveal it (LEQ
iOS, Apple Server to Server notification settings) and it is saved in App Store Connect as the
Production and the Sandbox URL, both version 2, read back identical through the App Store Connect
API. RevenueCat reads « No notifications received » until Apple sends the first one, on the next
purchase, renewal or cancellation; to read again after a TestFlight purchase.

**Version 1.0 in App Store Connect (2026-12-24).** Build 75 is selected on it and saved (74 until the evening). The seven
screenshots are in the order of `docs/STORE.md` (« iPhone with Dynamic Island, medium display »,
1206 × 2622, the only size App Store Connect asks of an iPhone-only app; it scales them to the
others). The first set (a caption over a phone outline, seven times) was rejected the same day as
flat and replaced in the evening by a set with its own art direction: a night stage, the city's
characters drawn from `packages/ville` by `apps/mobile/store/art.mjs`, large crops of the real
screens with the line that matters brought forward, one orange voice line running through the
seven, one claim each; `node apps/mobile/store/composer.mjs` draws it from the captures of
2026-12-24. Reviewed at full size and at search-result size beside Duet, Speak and Finch. To swap
the pictures the version had to leave the draft submission (the screenshots are read-only while it
is in one) and was added back to the same draft: 4 items, « Ready for Review ». Shots 6 and 7 were
retaken that night and swapped the same way: 6 had the candidate's hair over Nadia's cheek (a
capture taken before the interview camera moved), it now sets her in a pool of light from the
scene's opening with the corrected camera, her first question above (the simulator's recognizer
fails to start, so the question step itself could not be captured again); 7 said « Juger · Sans
parler », it says « À voix haute » now that `ma_ville()` reads it from the scene. Not submitted for
review.

**The two subscriptions are attached to version 1.0 (2026-12-24).** App Store Connect no longer has
a section for it on the version page: « Add for Review » on the group, then on each subscription,
then on the version, puts them in one draft submission (App Review, Drafts: iOS 1.0, 4 items, the
build 74, the group « LEQ Complet » and the two subscriptions, « Ready for Review »). Nothing is
sent to Apple until « Submit for Review » in that draft. The subscriptions' review screenshots now
show the offer as the App Store serves it (they showed the RevenueCat test store's prices).

**The offer read against the App Store (2026-12-24).** Build 74's code built for the simulator,
then the development client run with the App Store key: the products load with the store's
prices (US storefront on the simulator: 49,99 $ and 6,99 $), the monthly plan offers « Essayer 7
jours gratuitement » with the terms under it, a guest is sent to create an account at the button.
**Closed on 2026-12-26: the yearly plan has its free week.** Read again from StoreKit on the simulator (the development build on the App Store key): both products come back « eligible » for the group's introductory offer, the « Product does not have trial » line is gone, and the plans screen offers « Essayer 7 jours gratuitement », then the yearly price, on the yearly plan it selects first. The offer recreated on 2026-12-24 had needed more than an hour to reach StoreKit. Kept for the record: **the yearly plan came without its free week.** App Store Connect lists « Free for the
first week » on both plans in the 175 territories, but StoreKit returns the yearly product with
no introductory offer (RevenueCat: « Product does not have trial or introductory price »), so
the screen, which reads the store, shows « S'abonner » on the plan it selects first and the
« 7 jours offerts » pill on the monthly one. Since iOS 26.4 a yearly subscription carries billing
plans (« 1 Year Upfront », and « Monthly with a 12-Month Commitment », not set up), and Apple
attaches offers per billing plan; RevenueCat 5.105 reads a plain product's trial from
`subscription.introductoryOffer`. The offer was deleted and created again on 2026-12-24 (one
week, 175 territories, no end): still absent an hour later. To read again on the next build or
in TestFlight before the store; if it holds, the question goes to RevenueCat and Apple with the
product id. On the web there is nothing to buy (the App Store sells Complet): the terms page and
the admin's Formules and Abonnements pages render at 1280 and 390 px with no console error.

**A character's line no longer covers their face (2026-12-24).** Roch, on the App Store capture of
« Le colis jamais livré »: Rétor's objection sat on his face, and the microphone hid the first
words of the transcript. The camera kept faces between the header and the bottom sheet only; what
a step lays over the top (the readings, a character's line) was not counted. Every spoken step's
top layer and live bottom panel now report their height (`useMesureHaut`, `useMesureBas` in
`etapes/commun.tsx`), the scene sends both to the decor as `marges`, and the decor's existing face
framing does the rest (`margesScene.test.tsx`). The microphone's halo grew to 1.9 times the button
and now stops at 1.3, inside its slot. Walked on the iPhone 18 Pro Max simulator: Rétor raises his
hand with his whole face between his line and the voice row, then the camera returns to the bar.
The simulators' French recognition model is no longer mounted since the evening of 2026-12-23
(`kLSRErrorDomain` 300, the cryptex of `com.apple.siri.asr.assistant.fr_FR` is on disk but not
grafted, a reboot does not bring it back), so a spoken scene now stops at « Les mots ne sont pas
reconnus » on both simulators: the walk ran with that check bypassed locally, not committed.

**Seated characters no longer sink behind their table (2026-12-24).** Found while drawing the store
set: at the Bureau, the Incubateur, the Radio, the Fac's jury, the Mairie and the Téléphone, a
seated person showed only the top of the head above the desk. Those decors predate `ASSISE`, the
city's seat height for its short-legged people: their chairs, desks and places were built for a
taller body. Every chair, armchair, bench, desk and seated place in them now comes from `ASSISE`,
`PLATEAU` (the new table height in `decors/amenagement.js`) and `surSiege()`, and the faces clear
the tables in each decor (rendered before and after; Nadia's face on the bank internship walked on
the iPhone 18 Pro Max simulator). Reaches the phones with the next build.

**Premium pass, first two screens (2026-12-24).** The Arène's Face-à-face drew « Commencer le
débat » at a third of its size, off centre: iOS's own label fitting (`adjustsFontSizeToFit`) had
sized it once and never grew it back. `Bouton` now measures its label itself (full size when it
fits, never under four fifths, `libelleBouton.test.tsx`), so no button can do it again. An expired
duel said the same fact four times (« Personne n'a répondu à temps » on the badge and again,
truncated to a stray « | », in the list; « Le duel a expiré », « Tu n'as pas répondu à temps » and
« Pas encore de réponse » on its page) and offered nothing to do. It now wears « Expiré », the line
says who did not come (« Personne n'a rejoint », « Rebecca n'a pas répondu »…), a seat that never
answered reads « Pas de réponse », and the page ends on « Relancer le duel », which opens the same
subject again. Walked on the iPhone 18 Pro Max simulator.

**Rétor's face in the face-à-face (2026-12-24).** The debate showed an abstract shape while the
door showed Rétor; the reason recorded for the voice view (a person who debates looks at their
opponent) asked for his face. His head and shoulders, rendered from La Ville
(`assets/arene/retor-buste.png`, recipe `retorBuste` in `store/art.mjs`), sit at the heart of
`OrbeVoix`, the shape now a ring of voice around him, blue when he speaks, gold when he listens;
the header's small portrait went. The end goes straight to the debrief (the screen between said
« Analyse du débat » over a « Voir le débrief » that opened on the same wait), « Relire le débat »
shows only when there is a turn to read, the debrief's « Retour » leads to L'Arène instead of Moi
(the door moved there in December), and a debate left before the first word is no longer listed
as « 1 min de parole » (it costs no session either, read on the door). Walked on the iPhone 18
Pro Max simulator with two debates opened and ended at once; the blue state was looked at by
forcing it locally for one screenshot, not committed.

**The Bureau interview seen over a shoulder, not through a head (2026-12-24).** On a tall phone
with the intro sheet up, the interview's camera (`entretien` in `decors/travail.js`) sat so close
behind the candidate that their hair filled a third of the stage and Nadia showed only a face.
The camera is higher and further back: Nadia at her desk, head and shoulders, the candidate's head
in the bottom corner. Tried four cameras at the phone's proportions with the intro's margins
(`marges` on a decor in `store/art/entree.ts`) before the app; reaches the phones with the next
build.

**Spoken or silent, read from the scene (2026-12-24).** The home labelled « Le concert du samedi »
« Juger · Sans parler » while its sheet said « À voix haute », and the Tribunal's sheet put « Sans
parler » on « Juger » and « Observer », whose three scenes each end on a sentence said aloud (6 of
the 47 « Choisir » scenes too). Both guessed from the activity's mechanic. `ma_ville()` now says it
from each scene's steps, through the same `scenario_parle` that already orders the day's case:
`parlee` on the day's case and on `reprendre`, `parlees` per activity (migration
`20261224100000_ville_parlee.sql`, replayed on PGlite with two new checks in
`supabase/tests/ville-pglite.sql`). A place's sheet says « Sans parler » only when none of an
activity's scenes is spoken. The app reads the mechanic as before until the database says it, so
the build works on either side of the push. Pushed to the hosted database the same evening on
Roch's go (it was the only pending migration): the home reads « Juger · À voix haute » for « Le
concert du samedi » and the Tribunal's sheet no longer marks « Juger » as silent.

**No face behind the decor (2026-12-24).** The Tribunal's intro showed the pleader's eyes over the
bar: its rail stood at 1.05 m while a standing character's eyes are at 0.87. A new tool,
`packages/ville/outils/visages.mjs`, builds the 529 scenes from the view each opens on and lists the
faces a piece of decor hides. It found three real cases and fixes went in for each: the bar is at
0.55 (under the chin) and the judge's camera rises above the bench, so Rétor, the bar and the bench
of the parties are in frame instead of sky and the president's head; the School's `classe` view
stood behind the back wall and looked at empty desks, it now looks over the speaker's shoulder from
inside the room, and the decor seats pupils in the seats nobody plays when a scene opens on a lesson
(`figurants` in a decor's result, `classe` and `tableau` for the School, never `large`, which is the
after-school meeting); the market stall comes to the seller's chest, its fruit no longer above their
mouth. The tool now reports 0 of 529. Checked on the simulator (« Le concert du samedi », « Le retour
de récré », « Les dernières fraises »); reaches the phones with the next build.

**Build 75 (2026-12-24)**, archived from `/Users/roch/Desktop/LEQ-build75` at 8e9863f and uploaded
by `xcodebuild -exportArchive` (« Upload succeeded », `CFBundleVersion` 75). It carries the premium
pass of the day: button labels at their size, the expired duel said once, Rétor's face in the
face-à-face and the end going straight to the debrief, the seated characters, the Bureau and
Tribunal cameras, the full class, the market stall, and the spoken flag read from the scene (the
mechanic until the migration is pushed). Processed the same evening and selected on version 1.0
in place of 74, through the same draft swap as the screenshots: « iOS App 1.0 » out of the draft,
74 removed, 75 added, saved, « Add for Review » into the same draft. The draft holds its four items
again, « Ready for Review »; nothing was submitted.

**Les voix d'ElevenLabs en production (2026-12-26, ADR-014).** Serveur déployé à deec108 depuis
`/Users/roch/Desktop/LEQ-voix` (`VOIX=elevenlabs`, `ELEVENLABS_API_KEY` sur les machines ; le
face-à-face dit `voix: elevenlabs` au démarrage). Migration `20261226100000` poussée : Camille
Nguyen, Mme Fournier, Mme Guérin et Fanta Diaby ont une voix de femme. `scripts/voix-ville.ts` a
dit d'avance les 647 répliques gardées de la banque (389 simples, 258 versions de « Le ton
juste ») : 0 échec, 38 905 crédits ; 247 versions sur 250 mesurées dans leur registre, dont 154
après un remodelage par Praat, les 3 autres gardent la prise la plus proche. Le remodelage tourne
aussi sur l'image Fly : les prises que le serveur a faites lui-même portent l'encodeur de son
ffmpeg (`Lavf59.27.100`). Crédits ElevenLabs : 43 367 sur 131 000, remis à zéro le 26 janvier.
`/diagnostic` sur le simulateur, contre la production : réplique gardée, tons, réplique en direct,
débat, enregistrement et audio du face-à-face, tout passe.

**Build 76 (2026-12-26)**, archivé depuis `/Users/roch/Desktop/LEQ-build76` à 921e68c et envoyé
par `xcodebuild -exportArchive` (« Upload succeeded », `CFBundleVersion` 76) : « Réserver ma
séance » et « Le ton juste » qui cadre celui qui parle, de face. Le premier archivage s'est arrêté
sur « Auth token is required » de Sentry : `apps/mobile/.env.sentry-build-plugin` n'avait pas été
copié dans le worktree (ajouté à la recette du RUNBOOK).

**Version 1.0 prête, non soumise (2026-12-27).** Build 76 remplace 75 sur la version 1.0 : la
version est sortie du brouillon de soumission, 75 retiré, 76 choisi, enregistré, puis remise dans
le même brouillon, qui porte quatre éléments prêts (l'app 1.0 (76), le groupe LEQ Complet, ses
deux abonnements) ; statut « Ready for Review ». Rien n'est soumis : « Submit for Review » est le
geste de Roch. La Chine continentale est déjà hors de la disponibilité (174 pays sur 175), donc
les bandeaux AIGC et « Security Assessment » ne la concernent pas.

Les captures de la fiche sont le jeu H de `~/Desktop/LEQ captures App Store/H - La nuance`
(1206 × 2622, le seul emplacement iPhone utilisé), validé par Roch le 2026-12-27, **sept images
sur neuf** : 1, 2, 3, 4, 6, 7, 8. Règle : la fiche ne montre que ce que l'application fait le
jour du lancement. L'image 5 montre un duel avec « Tu gagnes. » et un vainqueur : sans grille
publiée, chaque duel se clôt « Sans verdict », elle revient le jour où la grille de Rebecca est
publiée. L'image 9 montre « La masterclass » avec une photo : la récompense est `provisoire`, sans
image (`image_chemin` nul), et la vidéo n'est pas confirmée par Rebecca ; elle revient quand la
récompense est la sienne.

Lu en production le même jour : **aucune grille publiée**, la seule est le brouillon v1 du
2026-09-12, jamais modifié depuis (7 critères, dont 3 sans règle : structure, conviction, usage
du « je »). Corrigé : `--eteindre` ne dépend pas de la grille. `validation_sans_grille` ne joue
que sur les étapes du parcours de défis (`appliquer_resultat`, type `etape`), et avec `ville`
allumé l'onglet Défis et la carte du défi d'« Aujourd'hui » sont masqués ; La Ville est jugée
par le modèle, les duels sans grille se clôturent « Sans verdict ». `--eteindre` a été refusé
une première fois par la vérification des permissions de la session, puis a tourné le soir même
(plus bas).

**La grille, version 1, publiée (2026-12-27).** Le lancement n'attend pas Rebecca, c'est ma
décision et j'en réponds : la grille est préparée pour elle, publiée, et elle la garde ou la
change dans l'admin. La version 1 est le brouillon du 2026-12-06 : quatre axes mesurés (débit, mots
béquilles, silences et respiration, énergie de la voix) et trois jugés par le modèle avec leurs
exemples à 5 et à 2 (structure du propos, conviction et engagement, usage du « je »), 65 % et
35 % d'une note sur 30. Corrigé : deux définitions finissaient par « Sujet de l'Arène : Faut-il
dire la vérité à tout prix ? », et le modèle notait alors chaque prise contre ce sujet (une
réponse sur le foot prenait 0 en structure sous ce brouillon). Une note sur la version dit à
Rebecca d'où elle vient et comment la changer (« Nouvelle version à partir de la 1 »). Mesuré
avant publication : sur les 10 prises de production mesurées avec les mesures actuelles, la part
mesurée va de 0,52 à 0,84 ; sur cinq réponses au même sujet, passées deux fois, la part jugée
donne 0,93 et 1 à la réponse argumentée, 0,8 et 0,73 à la correcte, 0,4 et 0,4 à la plate. J'ai
aussi réécrit les exemples qui décrivent leur propre défaut (« je me demande si je me suis perdu
en route ») : mesurés, ils séparaient moins bien (la réponse hors sujet montait à 0,47, la forte
tombait à 0,8), les exemples du brouillon restent. Une prise jugée ne sait pas à quel sujet elle
répond : la grille juge la forme, pas la pertinence. Le libellé « Grille de Rebecca » des écrans
du build 76 vaut une fois qu'elle l'a relue.

Publiée à 21 h 49 UTC depuis l'admin de production (« Publier cette version », compte admin).
Vérifié aussitôt avec `supabase/tests/verif-duel-web.mjs` contre la production : un duel complet,
l'invitant depuis l'application, l'invitée dans un navigateur sans compte. Les deux réponses sont
volontairement loin l'une de l'autre et le script exige désormais la victoire de l'invitée, plus
« sans verdict » : 22,92 contre 8,91 sur 30, structure 5 contre 0, « je » 5 contre 0, mots
béquilles 5 contre 1. Les deux voix sont reprises par le balayage, rien ne reste en base ni dans
Storage. Deux défauts du script corrigés en route : la clôture date déjà les voix à 48 h, donc
sa mise à « maintenant » ne touchait aucune ligne et le ménage effaçait ensuite les lignes que le
balayage lit (deux copies orphelines, supprimées à la main) ; et sur les silences insérés dans la
voix de synthèse, Whisper a répété une phrase quatre fois, le juge a noté la boucle 1 sur 5 et la
mesure seule a fait gagner la bonne réponse. Réécrite sans silences insérés, la même réponse prend
5, 4 et 5 sur les trois axes jugés.

**Les limites du jour remises (2026-12-27).** `activer-essai.mjs --eteindre` a tourné : Gratuit
fait 1 étape et 3 scènes à voix haute par jour, 3 essais par étape, 6 prises écoutées dans
l'Arène, 4 face-à-face par mois de 3 minutes ; Complet sans limite du jour, 10 face-à-face de
10 minutes ; plus d'étape validée sans grille ; La Ville s'ouvre à trois lieux. Lu avec un compte
anonyme neuf : 3 lieux ouverts sur 23, `voix_haute` à 3 par jour, formule Gratuit (compte
supprimé ensuite). Les comptes d'essai existants sont soumis aux mêmes limites ; la commande sans
`--eteindre` les relève de nouveau.

**Version 1.0 soumise à Apple (2026-12-27).** L'image 5 (le duel, « Tu gagnes. », « Vainqueur »,
trois libellés que l'écran du duel affiche) est revenue : la fiche porte **huit images**, 1 à 8,
relues après rechargement ; l'image 9 attend toujours la masterclass de Rebecca. Pour les
remplacer, la version est sortie du brouillon de soumission (les captures y sont verrouillées),
puis y est revenue. Le brouillon portait quatre éléments : l'app 1.0 (76), le groupe LEQ
Complet, LEQ Complet annuel et LEQ Complet mensuel, tous deux « Ready for Review ». Soumis :
« 4 Items Submitted », la version est « Waiting for Review » ; aucune déclaration ni accord n'a
été demandé. Sortie : **« Manually release this version »**, donc rien n'est en ligne à
l'approbation, la mise en vente est un clic de plus. Avant la soumission, les écrans du build 76
qui n'avaient jamais lu une prise notée l'ont été en test (`retour.test.tsx` : « Grille de
Rebecca · 22,9 sur 30 », les sept axes et leurs notes, en duel aussi).

## Next

**Les arrêts d'OpenAI de janvier 2027 (ADR-014, fait le 2026-12-26).** `gpt-4.1` et
`gpt-4.1-mini` (arrêtés le 14 janvier) sont remplacés partout par `gpt-6-luna` : le juge des
phrases fait 28 à 29 sur 30 contre 27 avant, et `scripts/verif-openai.mjs` passe en entier contre
l'API. `gpt-4o-mini-tts` (arrêté le 6 janvier) est remplacé par ElevenLabs : Eleven v4 pour les
répliques gardées et « Le ton juste », v4 Turbo pour ce qui se dit sur le moment, une voix
française derrière chaque nom de voix des personnages ; Rétor en direct reste sur
`gpt-realtime-2.1-mini` (ADR-015). Restent `whisper-1` et `gpt-4o-mini-transcribe`, arrêtés le
26 février : le remplaçant avec le temps de chaque mot est une décision de fournisseur, celle de
Roch.

**Remises le 2026-12-27 (levées depuis le 2026-09-19).** Les limites du jour avaient été levées sur le projet
hébergé pour que Roch puisse essayer l'application sans être arrêté au bout de quelques minutes :
`formules.etapes_par_jour` et `scenes_parlees_par_jour` = 0, `essais_max_etape_par_jour` et
`prises_ecoutees_par_jour` à 50, toute La Ville ouverte, une étape validée sans grille. Une
commande les remet toutes : `node supabase/tests/activer-essai.mjs --eteindre`. Depuis le
2026-12-23 elle ne touche plus aux drapeaux ni aux face-à-face de chaque formule (4 et 10, fixés
par Rebecca). Tant qu'elle n'a pas tourné, Gratuit ne veut pas dire ce que Complet vend.

**En attente, décidé le 2026-10-10, repris par Roch plus tard (2026-12-06).** Les e-mails de
l'app (codes de connexion, fin de duel) partent aujourd'hui de join.leq@gmail.com (nom « LEQ »,
environ 500 par jour). Ils partiront d'une adresse de liebeneloquence.com par Resend : un compte
créé avec join.leq@gmail.com, sa clé API, puis trois enregistrements que Rebecca ajoute chez
Hostinger. L'adresse n'est pas choisie : « bonjour@ » était mon choix, jamais validé ; je
recommande leq@liebeneloquence.com (l'expéditeur affiche déjà « LEQ », et les adresses de son
activité restent les siennes). Gratuit jusqu'à 3 000 e-mails par mois **et 100 par jour**
(chaque code de connexion compte) ; au-delà, Pro à 20 $ par mois pour 50 000 (lu sur
resend.com le 2026-12-06). Roch pense rester sous 100 par jour.

**Where the build stands (read against production on 2026-11-24).** Build 61 is on TestFlight (2026-11-26); build 62 carries the microphone guard (2026-11-27); build 63 (le quartier, les invités, les morceaux de « Va à l'essentiel », les autorisations avant la préparation, un seul jeu d'onglets) was uploaded on 2026-11-27, its « What to Test » below.
Live flags: `ville`, `face_a_face`, `duels` on; `arene` off. 23 places, 112 activities (half
spoken), 529 scenes, all `provisoire`. No grid published (three drafts, none by Rebecca). The last
play on the hosted project dates from 2026-11-14. What stands between this and the store, in order:

1. **Roch, and only Roch.**
   - The Resend account before launch (decided 2026-10-10): sign-in codes still leave from the test Gmail; free plan capped at 100 e-mails a day.
   - Decided on 2026-12-23: Sentry and RevenueCat are set up, no Supabase Pro, no lawyer, Android parked, the test announcement is mine to retire.
2. **Rebecca, through Roch.** Read grid version 1 (published 2026-12-27 by me, hers to keep or
   replace with « Nouvelle version à partir de la 1 »), and read the 529 provisional scenes, or
   correct them in her admin. Store picture 9 goes back in when the masterclass reward is hers.
3. **Me, at the store.** Version 1.0 is waiting for review since 2026-12-27 (eight pictures,
   plan limits back, manual release); answer App Review if it writes; the transcriber before
   26 February (ADR-014).

## Acceptance lists of later phases (from the plan, expanded before each phase starts)

- Phase 1: scripted walkthrough A1 to A7 online, then offline with airplane mode and reconnection; storage listing empty after analysis; the deletion job leaves no row or object; failure injection produces X3 with challenge and streak intact; reinstall conversion case tested; privacy text sent for lawyer review; ADR-007 checklist items 1 to 9 green on both devices.
- Phase 2: bench report on both modes (batch and streaming) with accuracy, latency, cost per minute, EU processing and retention terms per provider; ADR naming the provider(s); one scripted 5-minute debate measured for cost and per-turn latency.
- Phase 3: every measure of chapter 5 over fixtures with expected ranges (done), Praat CLI tests (done), real transcriber adapter, grid engine over declarative rules (done), wording validated against a JSON schema, B5 and B5b, calibration tool in the admin.
- Phase 4: acts, steps, three formats, per-step thresholds, two-failure remediation (X5), daily rhythm per offer (H5, H5b), H1 to H4, challenge authoring in the admin, RevenueCat and `abonnements` with a sandbox purchase.
- Phase 5: ledgers for points and streak, one recovery a month, quantity caps, D1, D1b, D2, G3 recovery, F1.
- Phase 6: grid editor, banks, configuration (done), offers content, workshops and announcements with geo filter and monthly cap, moderation queue, suspension, flags (done), export request inbox.
- Phase 7: weekly rotation by job, hidden takes until spoken, pair voting, `prises_publiques`, anonymity during votes, closing deletion, moderation state, `apps/web` invitation flow, duel closure rules, automatic verdict clearly labelled.
- Phase 8: streaming loop under 2 s per turn, per-turn persistence, resume (E3b), session ledger, debrief (E4).
- Phase 9: store listings, privacy labels, provider DPAs, TestFlight and Play internal testing, crash reporting, backups, the sentence that defines "version one is done".

## The words, on every surface a person reads (2026-09-15)

Roch read the shipped French and found it machine-written. The cause was the register: the text
described the product instead of being it. The standard is now the first rule of `CLAUDE.md` and
the section "The voice" of `docs/STRINGS.md`, with a second rule learned on the reward card: a
string is reviewed on the rendered screen, next to the database rows around it, never alone.

What changed, and where it is now:

- Every string of the app, the admin and the public pages reworded on voice; the reward list says
  "provisoire" once above the list instead of on every card; the privacy promise left the act map;
  duplicate lines on the défi screen and the upload state are gone. Commits `b29e016`, `610a6c7`.
- The provisional database content had been reworded in the seed but never reached the hosted
  rows (the seed never overwrites). `20260915000000_textes_provisoires.sql` applies the wording
  to rows with `provisoire = true` and is pushed. Rebecca's own edits are never touched.
- `npm run strings` (inside `npm run check`) fails the build on the mechanical tells, including
  the definitional openers, internal vocabulary, the slogan by apposition and the chat-bot
  opener; it also reads `app.json` and the Supabase e-mail templates, the French that lives
  outside `fr.ts`. It is the floor; the rule in `CLAUDE.md` is the standard.
- Fly is deployed with the reworded admin and public pages (verified in the served bundle).
- The Arena now enforces one passage per person per subject (`20260915010000`, pushed): a
  partial unique index plus a `deja_publie` refusal the app turns into a sentence. The Arena test
  file covers it and passes against the hosted database.
- Build 18 (`ios.buildNumber` 18) carries the new strings, verified in the archived bundle, and
  was uploaded to App Store Connect on 2026-09-15 through the released Xcode 27.0's Organizer,
  where Roch's account is signed in (the App Store update of the 14th replaced 26.6; the beta
  copy is now redundant). The Organizer shows 0.1.0 (18) "Uploaded to Apple". The command line
  still fails with "Failed to Use Accounts": an App Store Connect API key at the repo root makes
  `xcodebuild -exportArchive` non-interactive (`docs/RUNBOOK.md`, TestFlight), and that request
  stands. Next build number: 19, after Roch has looked at the Moi screens on the simulator.
- **Build 19** (`ios.buildNumber` 19) carries the whole design pass (A7, G1, Mon compte, B1, H1,
  G3, C1, D1, B3, B4, B5) and was uploaded on 2026-09-16 at 07:09 **from the command line**:
  `xcodebuild -exportArchive -allowProvisioningUpdates` saw the account again, a day after Roch
  signed into Xcode 27.0. "Upload succeeded", no Organizer click. The API key request stands, as
  the account has already vanished from the build tools' view once. Next build number: 20.

## The Moi tab closed the app, and why no test saw it (2026-09-16)

Roch updated to build 19 from TestFlight, opened Moi, and the app vanished. The rebuilt tab
prints "Dernière prise il y a…" through `ilYA`, which built an `Intl.RelativeTimeFormat`. Hermes
on iOS implements `NumberFormat`, `DateTimeFormat` and `Collator` and nothing else, so the
constructor threw while the screen rendered, and with no boundary above the tree the process
closed. The same call sat on Progrès, the act map, the rewards history and Rebecca's
announcements, waiting for the same person.

Nothing caught it because Jest runs on Node, where `Intl` is complete, and the simulator walk was
done on an account with no analysed take, which is the only state that reaches the line.

- `ilYA` writes the sentence from `fr.ts` (`temps.*`), same output as before, more cases covered.
- `apps/mobile/src/app/_layout.tsx` exports an expo-router `ErrorBoundary`: a render error now
  shows "Ça n'a pas marché. L'erreur vient de chez nous." with Réessayer, in plain primitives and
  static colours so it cannot depend on whatever failed, instead of closing the app.
- Rule for every screen from now on: no `Intl` API other than `NumberFormat`, `DateTimeFormat`
  and `Collator`, and a screen is walked with an account that has data before a build.

**Build 20 is uploaded** (2026-09-16, 18:37, the Organizer shows 0.1.0 (20) "Uploaded to
Apple"). It was re-archived at 18:21 from main at `1146a0e`, so it carries the Moi crash fix and
everything committed after the first archive of the day: the Aujourd'hui card that no longer
explains the plan, the Rebecca card that no longer cuts its sentence, the account steps said once,
the feedback card naming the grid once. The command line answered "Failed to Use Accounts" three
times that afternoon; EAS accepted the build and stopped on the free quota (reset 1 October); the
upload went through the Organizer, driven by `cliclick` once Roch had unlocked the Mac. The App
Store Connect API key request still stands, because every build so far has hung on whether the
account happened to be visible. **Build 21 is uploaded** the same evening (19:10, Organizer,
"Uploaded to Apple") with the animated launch; it is the first build whose native launch screen
is background-only. The command line refused the account again for it. **Build 22 is uploaded** (20:05, Organizer, "Upload completed with warnings": the usual three dSYM warnings for React, ReactNativeDependencies and hermesvm). It carries the retimed launch, which Roch found precipitated on build 21, and the microphone prompt rewritten alongside it; the generated `Info.plist` was checked for both the number and the new wording. All three upload paths were shut for two hours that evening: the command line ("Failed to Use Accounts" again), EAS (no free build until 1 October), and the Organizer behind the Mac's screen lock. A watch on `IOConsoleLocked` caught the unlock and the upload went out two minutes later, which is the pattern to reuse rather than asking Roch to announce himself. Next build number: 23.
