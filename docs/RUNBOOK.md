# Runbook

How to install, run, migrate, deploy and build LEQ. Written so that someone else can repeat all of it on a fresh Mac. Commands are run from the repository root unless stated otherwise. Script names beyond `typecheck`, `lint` and `test` follow the conventions below; each workspace README is the final word for its own scripts.

## Prerequisites

| Tool                               | Why                                                                                                                                                                                  | Install                                                                                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node 22 or 24                      | `.nvmrc` pins 22 and CI runs 22. The Mac has Node 25 installed directly: everything runs on it, Vitest only prints an unsupported-engine warning. Use nvm to match CI when in doubt. | `brew install nvm`, follow the shell setup it prints, then `nvm install` in the repo (reads `.nvmrc`) and `nvm use`                                                                                                             |
| Xcode 27.0 with iOS simulators     | Simulator builds of the mobile app; the device window is Device Hub, see « Looking at a screen »                                                                                     | App Store, then `sudo xcode-select -s /Applications/Xcode.app`, `sudo xcodebuild -license accept`, install an iOS runtime in Xcode > Settings > Components                                                                      |
| CocoaPods                          | Native iOS dependencies during `expo run:ios`                                                                                                                                        | `brew install cocoapods`                                                                                                                                                                                                        |
| Homebrew                           | Everything below                                                                                                                                                                     | https://brew.sh                                                                                                                                                                                                                 |
| ffmpeg                             | Decoding m4a to 16 kHz mono PCM in the worker and in engine tests                                                                                                                    | `brew install ffmpeg`                                                                                                                                                                                                           |
| Python 3 with parselmouth          | The Praat prosody CLI (`apps/serveur/prosodie`)                                                                                                                                      | `python3 -m venv apps/serveur/prosodie/.venv && apps/serveur/prosodie/.venv/bin/pip install -r apps/serveur/prosodie/requirements.txt` (the venv is git-ignored; the package is `praat-parselmouth`, imported as `parselmouth`) |
| Supabase CLI via npx               | Migrations, local stack, types                                                                                                                                                       | Nothing to install: `npx supabase --version`                                                                                                                                                                                    |
| Fly CLI                            | Deploying `apps/serveur`                                                                                                                                                             | `brew install flyctl`, then `fly auth login` once                                                                                                                                                                               |
| EAS CLI via npx                    | Cloud builds and store submission                                                                                                                                                    | Nothing to install: `npx eas-cli --version`; Expo account `rxpetoh` is already logged in on this Mac                                                                                                                            |
| Docker (optional)                  | `npx supabase start` (local Postgres for database tests) and building the server image locally                                                                                       | OrbStack or Docker Desktop. Fly builds remotely, so deploys do not need it                                                                                                                                                      |
| Java and Android Studio (optional) | Local Android builds and Maestro flows                                                                                                                                               | Not installed on this Mac. Until then, Android is verified through EAS cloud builds only                                                                                                                                        |

## Install

```bash
nvm use
npm install
npm run check
```

Rules:

- `npm install` runs at the root only. Never inside a workspace (it creates a nested `node_modules` and breaks Metro).
- To add a dependency to a workspace: `npm install <package> --workspace @leq/serveur`. For Expo packages, run `npx expo install <package>` inside `apps/mobile` so the SDK 57 compatible version is chosen; `npx expo install --fix` realigns them.
- `npm run check` runs `typecheck`, `lint` and `test` in every workspace that declares them. `npm run format` rewrites with Prettier, `npm run format:check` is what CI runs.
- Pinned versions: Expo packages ~57.0.x, React 19.2.x, TypeScript ~6.0.3, Zod 4, Vitest 5, Hono 4.13, supabase-js 2.115, TanStack Query 5, Vite 8.

## Run each workspace

| Workspace               | Command                                                                                    | Notes                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/domaine`      | `npm run test --workspace @leq/domaine`, `npm run typecheck --workspace @leq/domaine`      | Pure schemas, no runtime                                                                                                                                                                                                                      |
| `packages/moteur`       | `npm run test --workspace @leq/moteur`                                                     | Fixtures are synthesised in code (`src/fixtures/synthese.ts`); no audio file, no ffmpeg                                                                                                                                                       |
| `apps/mobile`           | `cd apps/mobile && npx expo run:ios`                                                       | First run does `prebuild` (generates `ios/`, git-ignored) and `pod install`, several minutes. Then `npx expo start` reuses the installed development build. `--device "iPhone 17"` picks a simulator, `--device` alone lists physical devices |
| `apps/admin`            | `npm run dev --workspace @leq/admin`                                                       | Vite dev server, http://localhost:5174. `npm run build --workspace @leq/admin` produces `dist/`                                                                                                                                               |
| `apps/serveur`          | `npm run dev --workspace @leq/serveur`                                                     | Worker loop in watch mode with `PROCESS=worker` from `apps/serveur/.env`. `npm run build` then `npm start` for the compiled service. `/sante` answers on `PORT` (8080)                                                                        |
| `apps/serveur/prosodie` | `apps/serveur/prosodie/.venv/bin/pytest apps/serveur/prosodie`                             | Also `apps/serveur/prosodie/.venv/bin/python apps/serveur/prosodie/extraire.py <fichier.wav>` prints the JSON tracks                                                                                                                          |
| `supabase/` (local)     | `npx supabase start`, `npx supabase db reset`, `npx supabase test db`, `npx supabase stop` | Needs Docker. Studio at http://127.0.0.1:54323, API at 54321, Postgres at 54322                                                                                                                                                               |
| `apps/web`              | `npm run dev --workspace @leq/web`                                                         | Vite dev server, http://localhost:5175. Open `/duel/<jeton>` with a token from `duels.jeton`. Recording needs a secure context: `localhost` works, a plain-http address on the network does not. `npm run build` produces `dist/`             |

Expo Go cannot run this app once native audio modules are in (Phase 0 spike onwards); always use a development build (`expo run:ios` or an EAS `development` build).

## Environment files and secrets

Every workspace reads a `.env` next to its `package.json`, copied from its `.env.example`. `.env` files are git-ignored; only `.env.example` is committed, with placeholders and comments, never values.

| File                  | Read by                                                                                                                                                                                              | Variables                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Where the value comes from                                                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile/.env`    | Expo at bundle time (`EXPO_PUBLIC_*` are embedded in the app and are public by nature)                                                                                                               | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SERVEUR_URL`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (Google sign-in; without the web id the button is not shown), `EXPO_PUBLIC_POSTHOG_KEY` and `EXPO_PUBLIC_POSTHOG_HOST` (without the key, no event leaves the phone), `EXPO_PUBLIC_REVENUECAT_IOS_KEY` (`appl_...`, TestFlight and App Store builds) and `EXPO_PUBLIC_REVENUECAT_TEST_KEY` (`test_...`, development builds buy from RevenueCat's Test Store; without the key the offer is not shown, ADR-013), `EXPO_PUBLIC_SENTRY_DSN` (crash reports from release builds only). `apps/mobile/.env.sentry-build-plugin` holds `SENTRY_AUTH_TOKEN`, read by the archive's bundle phase to upload source maps to the `leq` org (de.sentry.io); a Debug build skips the upload | Supabase dashboard > Project Settings > API (publishable key `sb_publishable_...`), Fly app URL. Never put a secret in an `EXPO_PUBLIC_` variable |
| `apps/admin/.env`     | Vite at build time (`VITE_*`, public)                                                                                                                                                                | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Same as above                                                                                                                                     |
| `apps/web/.env.local` | Vite at build time (`VITE_*`, public)                                                                                                                                                                | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_LIEN_APPLICATION` (store link; leave empty and the page shows no install button rather than a dead link)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Same as above. In the image these three arrive as Docker build arguments, not as a file                                                           |
| `apps/serveur/.env`   | `src/config.ts` at startup                                                                                                                                                                           | `DATABASE_URL` (direct connection, not the pooler), `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (`sb_secret_...`, bypasses RLS), `PROCESS`, `WORKER_ID`, `LOG_LEVEL`, `PORT`, `TRANSCRIPTEUR`, `TRANSCRIPTEUR_FLUX`, `ADVERSAIRE`, `VOIX` (`stub` or `openai`), `JUGE` (`aucun` or `openai`), `OPENAI_API_KEY`, `FFMPEG_PATH`, `PYTHON_PATH`, `PROSODIE_SCRIPT`, `INTERVALLE_INACTIF_MS`, `REVENUECAT_SECRET_KEY` (a v2 secret key with customer and project configuration read), `REVENUECAT_PROJET` (`projf71aa27b`) and `REVENUECAT_WEBHOOK_SECRET` (the header RevenueCat sends; all three or the purchase routes are not mounted, ADR-013). Later: `EXPO_ACCESS_TOKEN`                                                                                                                                                                                | Supabase dashboard > Connect (direct connection string) and > API (secret key); provider consoles                                                 |
| `.env` (repo root)    | The scripts under `supabase/tests` and `apps/serveur/scripts`, and the shell before `supabase config push` (the CLI substitutes `env(...)` references in `config.toml` from the process environment) | `SUPABASE_DB_PASSWORD`, `LEQ_ADMIN_EMAIL`, `LEQ_ADMIN_PASSWORD`, `OPENAI_API_KEY`, `POSTHOG_KEY`, `POSTHOG_HOST`, `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_WEB_CLIENT_SECRET`, `GOOGLE_IOS_CLIENT_ID`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_SENDER`, `SMTP_PASS`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Supabase dashboard, OpenAI platform, PostHog project settings, Google Cloud console (OAuth clients), a Gmail app password for join.leq@gmail.com  |

Where secrets live:

- Production server secrets: Fly, `fly secrets set NAME=value -a leq-serveur`. They never appear in `fly.toml`.
- Supabase: the database password and the secret key are shown once in the dashboard; store them in a password manager (1Password or the macOS keychain), not in a file in the repo.
- Store signing: EAS manages iOS certificates and the Android keystore in the Expo account; `eas credentials` to inspect. Local copies (`*.p8`, `*.p12`, `*.jks`, `*.mobileprovision`) are git-ignored.
- GitHub Actions: the check workflow needs no secret. If a workflow ever needs one, it goes in the repository's Actions secrets.
- The phone never holds a provider key (Anthropic, STT, TTS, RevenueCat webhook). Those exist only in Fly secrets. The RevenueCat public SDK key is the one exception and is public by design.

## Migrations and seed

The schema is the contract in docs/DATA-MODEL.md. Migrations live in `supabase/migrations`, named with the CLI's timestamp convention (`20260906000000_socle.sql` first). Configuration defaults and the three flags live in `supabase/seed.sql`, idempotent (values are never overwritten, only descriptions and types refreshed), applied locally by `db reset` and on the hosted project by `db push --include-seed`. No dev grid is ever seeded; the dev grid exists only in tests.

Hosted project, first time:

```bash
npx supabase login
npx supabase link --project-ref <ref>        # asks for the database password
npx supabase db push --dry-run               # lists what will be applied
npx supabase db push
```

Then the auth settings, which migrations cannot set, are pushed from `supabase/config.toml` with `npx supabase config push --yes` (anonymous sign-ins, manual linking, the access token hook on `public.hook_jeton_acces`, redirect URLs). Read the diff in an interactive shell first: without a terminal the command applies without asking. Check in the dashboard that `pg_cron` is enabled and the three `leq_*` schedules exist.

The same file declares, since 2026-09-13, the SMTP server for the auth e-mails (`[auth.email.smtp]`, Gmail with an app password), Sign in with Apple (`client_id` is the bundle id; the native flow needs no secret) and Google sign-in (`client_id` lists the web client id and the iOS client id, the secret is the web client's, `skip_nonce_check = true` because the Google SDK's id tokens carry no nonce). The secrets are `env(...)` references, so export the root `.env` first:

```bash
set -a; source .env; set +a
npx supabase config push          # from the repo root; reads supabase/config.toml
```

Two things bit on the first push. `supabase config push` writes the whole `[db.pooler]` section, so `default_pool_size` and `max_client_conn` in the file must equal the hosted values (15 and 200 on 2026-09-13) or the push shrinks the pooler. And `site_url` had stayed at `127.0.0.1` since the project was created, which is where a recovery link would have sent people; it is the server's URL now.

Database tests against the hosted project: `node supabase/tests/executer-distant.mjs <fichier.sql>` runs a pgTAP file as one transaction that the file itself rolls back. When a file fails, the whole-file runner cannot say where: `node supabase/tests/pas-a-pas.mjs <fichier.sql>` runs it statement by statement inside a transaction that is always rolled back and prints the first failing statement. To try a new migration with its tests before pushing, concatenate `begin;`, the migration, the test body and `rollback;` into a scratch file and run that. Rule learned the hard way on 2026-09-06: never send statements to the hosted database outside a transaction (a first version of the step runner did, and committed test users, attempts and a changed reward cap that had to be removed by hand).

Later migrations: `npx supabase migration new <nom>` creates the timestamped file; write SQL; `npx supabase db reset` locally (needs Docker) to replay everything; `npx supabase db push` to the linked project. `npx supabase migration list` compares local and remote history.

Seeding the hosted project: **`npx supabase db push --include-seed` does not run the seed once the project has been seeded before**. It recomputes the file's hash, records it, prints "Updating seed hash" and runs nothing, so a line added to `seed.sql` never reaches the database and nothing says so. Found on 2026-09-12, after two pushes that appeared to succeed and changed nothing. Use `node supabase/tests/appliquer-seed.mjs` instead: it runs the file in one transaction and prints the row counts it ends with. The seed is idempotent (values are never overwritten, only descriptions and types refreshed), so applying it again is safe.

Types: `npx supabase gen types --lang typescript --linked > packages/domaine/src/database.types.ts` (check the path in the domaine README). Commit the generated file with the migration that changed it.

Making the first admin: as `postgres` in the SQL editor, `update public.profils set role = 'admin' where id = '<uid>'`. A trigger refuses that change from any signed-in client. The role reaches the token at the next sign-in.

The admin's pages today: Configuration, Drapeaux, Défis (the bank act by act; a défi's title and consigne change for everyone at once, its order and threshold only for paths created afterwards; "Marquer comme validé" turns `provisoire` off so the phone stops saying the consigne awaits Rebecca), Exercices (the remediation bank, matched to défis by `competence`).

## Removing an account

`node supabase/tests/supprimer-compte.mjs <email>` prints what is attached to it and deletes
nothing. Add `--confirmer` to actually delete. Deleting an auth user cascades to their takes,
their evaluations and their whole history, so the two steps are deliberate.

Used once, on 2026-09-12, to remove a duplicate created from a mistyped address. The address that
was actually right already had an account with three recordings on it, so that one was promoted
and the empty duplicate removed. Always read the counts before confirming: the newer account is
not always the one to keep.

## Checking the things a type-checker cannot

Three scripts run against the project, because a feature that writes to storage, reads a
dashboard or locks a function down is not finished until something has actually tried it.

```bash
SUPABASE_PROJECT_REF=<ref> SUPABASE_DB_PASSWORD=<mdp> node supabase/tests/verif-securite.mjs
URL=<supabase url> CLE=<publishable key> EMAIL=<admin> MDP=<mot de passe> \
  node supabase/tests/verif-medias.mjs
URL=... CLE=... node supabase/tests/verif-anon.mjs
```

`verif-securite.mjs` walks every table and every `security definer` function: RLS on everywhere,
a policy on everything except the work queue, no function open to the whole world, and only
`medias` public among the buckets.

`verif-medias.mjs` uploads, reads back over the public URL, deletes, and checks a wrong format is
refused. It exists because the image picker shipped once with `upsert: true` on a bucket granting
insert only; Storage refuses that and every upload failed.

`verif-anon.mjs` asks, holding nothing but the publishable key, what still answers. That key ships
inside every copy of the application, so anything it can reach is public.

## Walking the whole pipeline against the hosted project

```
URL=<supabase url> CLE=<publishable key> EMAIL=<compte> MDP=<mot de passe> \
  SUPABASE_PROJECT_REF=<ref> SUPABASE_DB_PASSWORD=<mdp base> \
  node supabase/tests/verif-bout-en-bout.mjs [chemin audio]
```

Everything else checks a piece: pgTAP the rules, the server tests the handlers, `verif-medias`
Storage. This one records, sends and waits exactly as the phone does, then asks the two questions
that matter: is the feedback there, and is the audio gone? Upload into the private bucket, the
row, the job queued by the trigger, the worker on Fly, the measures, the evaluation, the private
object deleted and the column nulled. About twenty seconds end to end.

Without an audio file it speaks one, in French, with the Mac's own voice (`say` then `ffmpeg`).
The take it creates is deleted at the end, whatever happened. Run it after anything that touches
the pipeline, and after any deploy of the worker.

## Walking a whole face-à-face against the deployed server

```
URL=<supabase url> CLE=<publishable key> EMAIL=<compte> MDP=<mot de passe> \
  SUPABASE_PROJECT_REF=<ref> SUPABASE_DB_PASSWORD=<mdp base> \
  SERVEUR=wss://leq-serveur.fly.dev node supabase/tests/verif-face-a-face.mjs
```

Phase 8 is the only part of the product that lives on a socket, and a socket is what unit tests
cannot reach: the conductor is tested against an array, not against Fly. This opens a session
over `ouvrir_debat`, connects, speaks two turns, ends it, and checks what the database kept: the
four turns in order, the outcome, the connection released, the month moved by one, the debriefing
queued and written. It costs one session of the account's month and gives it back by deleting the
row at the end.

Since 2026-09-19 it speaks the way a person does, because that is where the feature broke: the
first turn carries a pause of a second in the middle of the argument (sent as real silence, zeros
at the same rate) and the script checks that the floor did not move, then that the written turn
holds both halves; the second turn ends on silence alone and the server has to say so; then Rétor
is cut off mid-sentence and the script checks his voice stops. A run against the deployed server
is the only place the provider's own habits show: its endpointing stops reporting speech entirely
after a turn closed by the button, which no unit test can know.

## Measuring what a face-à-face costs and how long each turn waits

```
node apps/serveur/scripts/mesurer-debat.mjs                       # the admin account of .env
MESURE_EMAIL=... MESURE_MDP=... node apps/serveur/scripts/mesurer-debat.mjs
```

Reads the root `.env` and `apps/mobile/.env`, opens a session as that account, speaks nine turns of about a hundred words each with the Mac's French voice, in real time, until the session's cap, then reads `debats.consommation`, the count the server wrote at the close (seconds of speech in, tokens through Rétor, characters and seconds of voice out, the debrief's tokens once the worker has written it). It prints, per turn, the wait from the end of speech to the final transcript, to Rétor's text, to his first sound and to his last, then the totals and their price at the OpenAI rates written in the script with the date they were read. The voice's audio tokens are the one figure OpenAI does not return and does not publish a ratio for, so that line is a range between two of their own figures, and the higher bound is the one to price on. The session is deleted at the end, so the month is given back. Takes about eight minutes and one session of the account's month.

## Running the app on this Mac, without EAS

EAS is for store binaries and nothing else. Building, installing and driving the app needs only
Xcode, which is here: Xcode 26.6 with the iOS 26.5 SDK, both released, so the earlier note in the
plan about a beta host OS forcing cloud builds was wrong. Apple rejects builds made with a beta
**SDK**, not builds made on a beta macOS.

```
cd apps/mobile && npx expo run:ios --device "iPhone 17"
```

To drive it from a script once it is installed:

```
SIM=$(xcrun simctl list devices available | grep "iPhone 17 (" | grep -o "[0-9A-F-]\{36\}")
xcrun simctl boot $SIM; xcrun simctl launch $SIM com.leqapp.mobile
xcrun simctl io $SIM screenshot ecran.png
xcrun simctl openurl $SIM "leq://reglages"      # any Expo Router route
```

A deep link raises an « Open in "LEQ"? » confirmation, which has to be tapped. There is no tap in
`simctl`, so taps go through `cliclick` against the window that shows the device. The mapping, for
a window at `(wx, wy)` reported by System Events: a point `(x, y)` in device logical points (the
screenshot is 3x) is at `wx + 4.5 + x * 1.112`, `wy + y * 1.112`. Dragging near the bottom of the
screen opens the React Native inspector; relaunching the app clears it.

**Since Xcode 27 there is no `Simulator.app`.** The window that shows a booted device is
`/Applications/Xcode.app/Contents/Applications/DeviceHub.app` (« Device Hub », bundle
`com.apple.dt.Devices`): `open -a /Applications/Xcode.app/Contents/Applications/DeviceHub.app
--args -CurrentDeviceUDID $SIM`. `open -a Simulator` fails on this machine. A booted device keeps
running with no window at all, so `simctl io screenshot` proves nothing about what a person sees on
the Mac: check with `screencapture -x` of the whole screen. When Xcode was swapped on 2026-09-14 the
old Simulator window died with the deleted bundle while the device and Metro kept running, and the
app was invisible for two days. Device Hub's zoom buttons put the view in pan mode (« hold ⌥⌘ and
drag »); the fit button next to them puts it back.

This is how the floating tab bar covering the Progrès button was found, and it is the cheapest way
to look at a screen before asking anyone else to.

## Walking the daily loop and the browser duel against production

```
URL=... CLE=... EMAIL=... MDP=... SUPABASE_PROJECT_REF=... SUPABASE_DB_PASSWORD=... \
  node supabase/tests/verif-parcours.mjs
URL=... CLE=... EMAIL=... MDP=... SUPABASE_PROJECT_REF=... SUPABASE_DB_PASSWORD=... \
  node supabase/tests/verif-duel-web.mjs
```

`verif-parcours.mjs` is the product: the challenge of the day, the take, the verdict, the step
validated, the next one opened, the points, the day counted. It puts the step back where it found
it. `verif-duel-web.mjs` is the only path where someone with no account writes audio: the
invitation link, an anonymous session, the slot claimed before recording, both takes, the verdict.

Both need `validation_sans_grille` and the flags as `activer-essai.mjs` leaves them, which is the
state a testing build wants anyway.

## Checking that a published take can be heard, and that deletion leaves nothing

```
URL=... CLE=... EMAIL=... MDP=... SUPABASE_PROJECT_REF=... SUPABASE_DB_PASSWORD=... \
  node supabase/tests/verif-arene-audible.mjs
URL=... CLE=... SUPABASE_PROJECT_REF=... SUPABASE_DB_PASSWORD=... \
  node supabase/tests/verif-suppression-compte.mjs
```

pgTAP can say a column is not null; it cannot open a file. `verif-arene-audible.mjs` records a
take, publishes it in the Arena, signs a playback URL, downloads it and compares the bytes with
what was sent. Then it marks the copy for deletion and waits for the sweeper, because the public
bucket is the worker's to empty and not a signed-in person's: deleting from the script answered
nothing and left the object behind, which is how the first run leaked one.

`verif-suppression-compte.mjs` is the other promise. It creates a throwaway account, records a
take, publishes it, presses G3's button (`demander_suppression_compte`, nothing privileged), and
then looks everywhere: profile, takes, analyses, published takes, points, path, and both storage
buckets. Eighteen checks. It removes what it made whatever happens.

## Backups: what is where, and what to do about it

Three kinds of thing live in this project, and only one of them needs a procedure of ours.

**The schema** is `supabase/migrations/`, in git. An empty project becomes this one with
`supabase db push --linked`, and every suite runs against it afterwards. Nothing to back up.

**What Rebecca wrote** lives only in the database: the grid and its criteria, the challenges, the
exercises, the rewards, the Arena subjects, the theses, the workshops, the announcements, the
configuration and the flags. Losing it means asking her to write it all again. That is what this
saves:

```
SUPABASE_PROJECT_REF=<ref> SUPABASE_DB_PASSWORD=<mdp> \
  node supabase/tests/sauvegarde-contenu.mjs [fichier.sql]
```

A plain SQL file of inserts, in the order the foreign keys need, replayable on any project whose
migrations are applied. A backup nobody has replayed is a file and not a backup, so the script
replays it before handing it over: into empty tables shaped like the real ones, inside a
transaction it rolls back, checking every row lands. Run it after a session of authoring, and keep
the file somewhere that is not this database.

**People's takes, results, points and history** are what the hosting provider's own backups are
for. Supabase's retention depends on the plan and the dashboard is the only place that states it:
on the free plan there is no automated backup at all. **Roch: confirm which plan this project is
on.** The schema survives either way; that data does not.

## Answering a request for a copy of someone's data

G3 says out loud « Tu recevras une copie de tes données par e-mail », and the request lands in
`demandes_export`, which the admin space lists. Since 2026-11-14 the copy comes out of the admin:
« Télécharger la copie » on the request downloads the JSON file (`copie_donnees()`, admin only),
Rebecca sends it to the address of the request, then marks it handled. A second tap on the phone
makes a second request: the page shows one row per person, and marking it handled closes them all.

The script below produces the same file from a terminal, section for section:

```
SUPABASE_PROJECT_REF=<ref> SUPABASE_DB_PASSWORD=<mdp> \
  node supabase/tests/exporter-donnees.mjs <adresse e-mail ou uuid> [dossier]
```

It writes one JSON file and prints where, and it changes nothing: in particular it does not mark
the request handled, because that happens once the copy has actually been sent. Eighteen sections,
from the profile to the payments, each one every row of that table belonging to that person (the
scenes of La Ville and the payments were added on 2026-11-14; the copy had been missing them).

What it deliberately leaves out: no audio, because there is none to give back; the other person's
identifier and the invitation token of a duel, because the first is theirs and the second would
let whoever holds the file answer an open duel; and which voice someone preferred in the Arena,
because anonymity there holds for the people they compared. The file says all of this at the top,
in French, so the person reading it knows what they have.

Deleting an account is the other side of the same obligation and has its own script,
`supprimer-compte.mjs`.

## Making an administrator

`node supabase/tests/creer-admin.mjs <email> <mot-de-passe> [prenom]` creates the auth user
(e-mail already confirmed), sets the password, writes the first name and puts `admin` on the
profile in one go. It needs `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PROJECT_REF` and
`SUPABASE_DB_PASSWORD`. Run again with the same address to reset a password.

To correct a mistyped address, add `--nouvel-email=<adresse>`: the account keeps its id, its role
and everything attached to it, which is what makes this better than deleting and starting again.

The role reaches the token at the next sign-in, so sign out and back in if the space says the
access is reserved.

Administrators so far: Roch (`rapetohsenyo@gmail.com`) and Rebecca (`beccalieben@gmail.com`).
created 2026-09-12 with the address exactly as given; `gmmail.com` looks like a typo for
`gmail.com` and is waiting on Roch to confirm).

## Lifting the daily limits for a testing build

`node supabase/tests/activer-essai.mjs` lifts, in one transaction, what stops a day of testing
after a few minutes (2026-09-19): the rows of `formules` (`etapes_par_jour` and
`scenes_parlees_par_jour` to 0, which means no limit), the configuration keys
`etapes_par_jour_gratuit`, `essais_max_etape_par_jour` and `prises_ecoutees_par_jour`, a step
validating while no grid can score it (`validation_sans_grille`), and the whole of La Ville open
to everyone (`ville_tout_ouvert`).

**`node supabase/tests/activer-essai.mjs --eteindre` puts every one of them back to what the
application ships with, and it has to be run before the store**: Gratuit at one step and three
spoken scenes of La Ville a day, Complet without a daily limit, three tries on a step, six
passages listened to a day, no step validated without a grid, and a new person starting La Ville
with three places and their door.

It never touches the feature flags (Rebecca switches them in `/drapeaux`) nor the face-à-face a
month and their length, which are Rebecca's per formule in the admin; the two
`quota_face_a_face_*` keys, which nothing reads any more, are copied from her numbers. Until
2026-12-23 it did both, and `--eteindre` would have switched the duels and the face-à-face off and
replaced her 4 and 10 debates with 0 and 8.

The banks of Arena subjects and debate theses are seeded provisional (`provisoire = true`, shown
with a badge in the admin), the same way the path and the shop are. They exist so the flows can
be walked through before Rebecca's own content arrives, and they are meant to be replaced.

## Deploy the server

`apps/serveur` is one Docker image with two process groups (`worker`, `temps-reel`) declared in `apps/serveur/fly.toml`, region `cdg`. The build context is the repository root because the image needs `packages/domaine`, `packages/moteur` and `apps/web`.

The image also carries the public pages of `apps/web` (ADR-010): `temps-reel` is the only process reachable from the internet, so it serves the duel invitation, the privacy page and the terms. `DOSSIER_WEB=apps/web/dist` is set in the image; unset it and the process serves no pages, which is what a local worker wants.

First time:

```bash
fly auth login
fly apps create leq-serveur                     # name as in fly.toml
fly secrets set -a leq-serveur \
  DATABASE_URL='postgresql://...' \
  SUPABASE_URL='https://<ref>.supabase.co' \
  SUPABASE_SECRET_KEY='sb_secret_...' \
  TRANSCRIPTEUR=stub
```

Every deploy:

```bash
fly deploy --config apps/serveur/fly.toml --dockerfile apps/serveur/Dockerfile --remote-only --ha=false \
  --build-arg VITE_SUPABASE_URL='https://<ref>.supabase.co' \
  --build-arg VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_...' .
fly status -a leq-serveur
fly logs -a leq-serveur
```

The two build arguments are what the browser needs to reach Supabase from the public pages. Both are public by design and are the same values as `apps/mobile/.env`; forget them and the pages load but refuse to work, saying the configuration is missing. Add `--build-arg VITE_LIEN_APPLICATION='https://apps.apple.com/app/id6809261668'` once the app is published, and the end of a duel offers an install button.

`--remote-only` builds on Fly's builders, so Docker is not needed locally. Add `--ha=false`: without it Fly creates two `temps-reel` machines and a standby `worker`, and `fly scale count worker=1` may keep the standby (which stays stopped) instead of the running one; that happened on the first deploy and was fixed with `fly machine destroy <standby> --force` then `fly scale count worker=1`. First deploy done on 2026-09-06 (Roch's Fly account `rochapetoh@hotmail.com`, org personal). Before any deploy, `fly auth whoami` must print that address: his Gmail also has a Fly account, empty and with its trial over, and a login made through the browser can land on it (2026-11-12). That account answers « trial has ended » and « Could not find App "leq-serveur" », which reads like a billing problem and is not one. `fly scale count worker=1 temps-reel=1 -a leq-serveur` sets one machine per group; `min_machines_running = 1` in `fly.toml` keeps them up. `fly ssh console -a leq-serveur` opens a shell in a machine (useful to run `ffmpeg -version` and `python3 -c "import parselmouth"`).

Both browser surfaces live on the same host as the real-time process (ADR-010): the public pages
at the root (`/duel/:jeton`, `/confidentialite`, `/conditions`) and Rebecca's space under
`/admin`. Everything the space shows is behind a sign-in and the admin role in row-level
security, so serving its bundle publicly gives nothing away. `apps/admin` builds with
`base: '/admin/'` and its router strips the trailing slash: with it kept, the bare `/admin`
matches no route and the page renders empty, which is exactly what happened on the first deploy.

Verify after a deploy: every one of `/sante`, `/confidentialite`, `/conditions`, `/duel/test`, `/admin` and `/admin/theses` answers `200`, and both `/admin` and `/admin/` actually render the sign-in form rather than an empty page. A 200 on the bundle proves nothing: the router can still match no route. A duel link made by the app reads `https://app.liebeneloquence.com/duel/<jeton>` (Rebecca's domain, a CNAME to this app since 2026-12-03); `EXPO_PUBLIC_LIEN_DUEL` in `apps/mobile/.env` overrides the base. The same paths answer on `leq-serveur.fly.dev`, so links already sent keep working; verify both hosts after a deploy.

The worker sends one e-mail on its own: to an invitee who answered a duel by the link and gave their address, at the end of the duel (`notifier_duel`). It goes through the same Gmail account as the sign-in codes: `fly secrets set -a leq-serveur SMTP_HOST=smtp.gmail.com SMTP_PORT=587 SMTP_USER=join.leq@gmail.com SMTP_SENDER=join.leq@gmail.com SMTP_PASS=<the app password of .env>` (set on 2026-09-18). Without them the job logs « aucun serveur SMTP configuré » and the push still leaves. `URL_PUBLIQUE` (default `https://app.liebeneloquence.com`) is the base of the duel link in that e-mail.

Verify a deploy: `curl https://leq-serveur.fly.dev/sante` answers, then insert a job in the dashboard SQL editor (`insert into public.jobs (type, charge, cle_idempotence) values ('balayer_audio', '{}', 'test:' || now())`) and watch `fly logs` show it claimed and finished.

Database connection from Fly: use the direct connection string (port 5432, not the pooler on 6543). Supabase direct connections are IPv6; Fly machines have IPv6 egress. If a connection error mentions the address family, either add the IPv4 add-on on the Supabase project or use the pooler in session mode, then note it in docs/STATUS.md.

## Build the mobile app

Checking one screen on the simulator without tapping through the onboarding: start Metro with `EXPO_PUBLIC_ECRAN_INITIAL="/(onglets)/defis" npx expo start --port 8082 --dev-client --clear` from `apps/mobile`, then `xcrun simctl launch booted com.leqapp.mobile` and `xcrun simctl io booted screenshot <file>`. The variable is read in development builds only (`src/app/index.tsx`). Deep links through `simctl openurl` do not work for this: iOS asks "Open in LEQ?" and the alert cannot be answered from the command line.

TestFlight (first done on 2026-09-06): the App Store build runs on Expo's servers from `apps/mobile` with `npx eas-cli build --platform ios --profile production --auto-submit`. Three things make it work in this monorepo: `eas.json` has a `production` profile with `distribution: store`; `apps/mobile/package.json` has an `eas-build-post-install` hook that compiles `packages/domaine` (its `dist/` is git-ignored, so the cloud build must produce it); the two public variables `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` live as EAS environment variables (`npx eas-cli env:list --environment production`), because the local `.env` is not uploaded and Metro inlines them at bundle time. The first build needs one interactive run by Roch (Apple login and two-factor code) so EAS can create the distribution certificate; after that the command runs non-interactively. Before a cloud build, `npx expo export --platform ios --output-dir /tmp/leq-export` from `apps/mobile` checks the bundle in a minute.

Simulator (local, free):

```bash
cd apps/mobile
npx expo run:ios --device "iPhone 17" --port 8082   # first time: prebuild + pod install, then the app opens against the bundler
npx expo prebuild --clean --platform ios             # regenerate ios/ from app.json when native config changed
```

Port 8082 because the Money App's bundler often holds 8081 on this Mac; Expo refuses to reuse a port held by another project. If a prebuild fails halfway, run `prebuild --clean` before the next build, otherwise the half-generated project (template bundle identifier `org.name.LEQ`) is reused. To open a screen by deep link on the simulator, use the app itself: a `leq://` link sent with `simctl openurl` raises an iOS confirmation that cannot be answered from the command line.

`ios/` and `android/` are generated (Continuous Native Generation) and git-ignored. Native configuration lives in `app.json` and Expo config plugins, never by hand in the generated folders.

Physical iPhone: `npx expo run:ios --device` with the phone plugged in; needs a free Apple ID for development signing, and the Apple Developer Program for TestFlight.

Store builds, two ways. EAS cloud, which holds the signing credentials and also builds Android:

```bash
cd apps/mobile
npx eas-cli build --platform ios --profile production
npx eas-cli build --platform android --profile production
npx eas-cli submit --platform ios
```

The free EAS plan includes 15 iOS and 15 Android builds a month; they were used up on 2026-09-12 and come back on 1 October 2026 (`eas billing:subscribe starter` lifts the limit sooner). Builds are started by hand, never from CI. Profiles live in `apps/mobile/eas.json`; `appVersionSource: remote` means EAS numbers the builds itself (15 was the last), so a local build sets `ios.buildNumber` in `app.json` above that.

Or this Mac, which is how build 16 reached TestFlight on 2026-09-13. Two facts about this machine: macOS 27 beta refuses to open the window of the released Xcode 26.6 ("isn't supported in this version of macOS") but runs its build tools, and Xcode keeps Apple accounts in the user's keychain, shared by every Xcode installed. So the account is signed in once through the window of the Xcode 27 beta that sits next to it (Settings > Apple Accounts > Sign In), and the 26.6 tools use it. Then, from `apps/mobile`:

```bash
npx expo prebuild --platform ios                      # after any change to app.json or a config plugin
xcodebuild -workspace ios/LEQ.xcworkspace -scheme LEQ -configuration Release \
  -destination 'generic/platform=iOS' -archivePath ios/build/LEQ.xcarchive archive \
  -allowProvisioningUpdates DEVELOPMENT_TEAM=47WU47J52M CODE_SIGN_STYLE=Automatic
xcodebuild -exportArchive -archivePath ios/build/LEQ.xcarchive -exportPath ios/build/export \
  -exportOptionsPlist exportOptions.plist -allowProvisioningUpdates
```

`exportOptions.plist` (committed) says `app-store-connect`, destination `upload`, automatic signing. `-allowProvisioningUpdates` let Xcode create the distribution certificate and the App Store profile on the first run. That certificate is cloud-managed: its private key lives behind the signed-in account, and two hours after build 16 the account had gone from the build tools' view (`DVTDeveloperAccountManagerAppleIDLists` empty) and build 17's export failed with "Failed to Use Accounts". An App Store Connect API key (App Store Connect > Users and Access > Integrations > Team Keys, role Admin, the `.p8` downloaded once and kept at the repo root, git-ignored) does not evaporate: pass `-authenticationKeyPath <.p8> -authenticationKeyID <id> -authenticationKeyIssuerID <issuer>` to both commands and no Xcode window is involved at all. Build 19 (2026-09-16) exported and uploaded from the command line again, the day after the account was signed into the released Xcode 27.0, so the failure is the account dropping out of the keychain view, not the tooling. Until the key exists, the way that worked for build 17 and 18 when the command line refused: `open -a /Applications/Xcode.app ios/build/LEQ.xcarchive` opens the archive in the Organizer that sees the account (since Xcode 27.0 was installed on 2026-09-14 that is the released `Xcode.app`; the `Xcode-27-beta6.app` Organizer answers « No Accounts » on the upload sheet, as it did for build 28 on 2026-09-18, while the command-line export still fails with « Failed to Use Accounts »); « Distribute App », « App Store Connect », « Distribute » uploads it with the recommended settings. The clicks are better driven through the accessibility API than with the mouse (2026-09-18): `osascript -e 'tell application "System Events" to tell process "Xcode" to click button "Distribute App" of window "Archives"'`, then the method sheet's `Distribute`, then `click button "Done" of sheet 1 of window "Archives"`. It needs no coordinates, does not depend on which display is attached, works while the window sits behind another app, and can run while Roch is using the Mac. The button lives inside the detail pane, so the path is `button "Distribute App" of scroll area 2 of splitter group 1 of window "Archives"`; the method sheet is remembered from the last upload, so the next click is `button "Distribute" of sheet 1` (or `"Next"` when the sheet reopens on its progress). The same interface reads the progress without a screenshot: `get name of every UI element of sheet 1 of window "Archives"` walks from « Creating LEQ.ipa… » to « Upload completed with warnings » or « Upload failed with errors ». **The Organizer renumbers a build whose number is already taken on App Store Connect** (build 55 went out as 56 on 2026-11-01): the number TestFlight shows is `uploadedBuildNumber` in the archive's `Distributions`, and `ios.buildNumber` in `app.json` is set to it afterwards. **The archive itself records the outcome**, which is the check that does not depend on a window being visible: `/usr/libexec/PlistBuddy -c Print ~/Library/Developer/Xcode/Archives/<date>/<nom>.xcarchive/Info.plist` holds a `Distributions` array whose `uploadEvent` carries `shortTitle = Uploaded` and an `errors` array, next to the `CFBundleVersion` it was. Apple's side fails transiently (build 31 died on « xcodebuild encountered an error (69) » after « Checking completion status », then went through unchanged on the next attempt), so read that record before concluding anything and retry once before looking further. `cliclick` from a `screencapture -x` still works as a fallback and is what earlier builds used. One trap: a result sheet left open blocks the next distribution and stops answering both clicks and keystrokes after a while (one sat for nine hours and swallowed everything until Xcode was restarted), so dismiss it in the same session as the upload. Two details learned on builds 20 and 21: click the archive row first, because the Organizer window is not key when Xcode opens it and the first click on « Distribute App » is swallowed; and send the clicks as a move, a pause, a press and a release (`cliclick m:x,y w:300 dd:x,y w:120 du:x,y`), because a plain `c:` click did not always register on those buttons. With the Organizer at its default place on this display, « Distribute App » sits at (1338, 262), « Distribute » in the sheet at (1271, 747) and « Done » at (1273, 747); the upload takes about two minutes and ends on « Upload completed with warnings », the dSYM warnings for the prebuilt React, Hermes and ffmpeg frameworks. Three more from build 26: those positions hold only on the 1920 × 1080 virtual display that Chrome Remote Desktop adds when Roch drives the Mac from another device (`system_profiler SPDisplaysDataType` lists it next to the built-in Retina panel), and the point width can change between two commands, so move the pointer and `screencapture -C -x` to see where it lands before clicking; a click that falls on the wallpaper hides every window (macOS « click wallpaper to reveal desktop »), and the window comes back with the next `open`; and each `open` of the `.xcarchive` registers one more copy of it in the Organizer, so open it once per build. The archive takes about ten minutes, the upload one; the build number comes from `ios.buildNumber` in `app.json` and must exceed the last one on App Store Connect. Before any build that touches audio, open `leq://diagnostic` on the simulator (development client on Metro 8082) and read its lines: it runs the recording chain and the face-à-face's audio start; build 27 exists because that path had never been executed on iOS. When another session has uncommitted files in the working tree, archive from a worktree at the commit to ship: `git worktree add /Users/roch/Desktop/LEQ-build<N> HEAD`, symlink the root `node_modules` (and each workspace's, where present) into it, copy each `dist/` of `packages/*`, the two `.env` files and `apps/mobile/.env.sentry-build-plugin` (without it the bundle phase stops on « Auth token is required », build 76), then prebuild and archive there; remove the worktree afterwards with `git worktree remove`. The export prints "Upload Symbols Failed" warnings for the prebuilt React, Hermes and ffmpeg frameworks, which ship without dSYMs; that only affects crash symbolication inside those frameworks. Metro inlines `apps/mobile/.env` at archive time, so a local build carries the Google client ids and the PostHog key without any EAS environment variable. With an App Store Connect API key instead of a signed-in account, add `-authenticationKeyPath`, `-authenticationKeyID` and `-authenticationKeyIssuerID` to both commands.

**« Failed to Use Accounts » and the locked screen (2026-09-19).** Build 35 exported and uploaded
from the command line at 13:16. Ten minutes later, with nothing changed in the repo or in Xcode,
the same command refused build 36 twice with « Failed to Use Accounts », and the Mac was locked
with its screensaver running. The signing identity is cloud-managed and its private key lives in
the login keychain, which locks with the session, so the account is invisible to the build tools
exactly while the screen is locked. That fits every earlier occurrence, all of them in the evening
or with Roch away. So the first thing to check when the export refuses the account is not Xcode
but the lock:

```bash
python3 -c "import subprocess, plistlib; d=plistlib.loads(subprocess.run(['ioreg','-n','Root','-d1','-a'],capture_output=True).stdout); print(d[0].get('IOConsoleLocked'))"
```

`true` means the upload cannot go out by any path: the Organizer is no help either, because System
Events reports zero windows for Xcode while the session is locked (and `tell application "Xcode"`
answers « AppleEvent timed out »), which looks exactly like a wedged Xcode and is not one. Waiting
for the unlock is the whole fix: poll that value every thirty seconds in the background and run the
export the moment it turns false, rather than asking Roch to announce himself.

The account does not come back at the instant of the unlock, and that is the part worth knowing:
a retry one second after `IOConsoleLocked` turned false still failed, and so did the Organizer four
minutes later, whose sheet said « App Store Connect access for <name> is required. Ensure that your
Apple Account usernames and passwords are correct in Accounts settings. » Meanwhile
`DVTDeveloperAccountManagerAppleIDLists` read as an empty list. Eight minutes after the unlock, with
Xcode running and nothing else done, the same command line answered « Upload succeeded » and the
list carried an identifier again. So the sentence about the passwords is not about passwords, an
empty account list is not proof that the account is gone, and a refusal within a few minutes of an
unlock is worth one retry before concluding anything.

Development builds for a device without Xcode on the tester's side: `npx eas-cli build --platform ios --profile development`, install through the link EAS prints.

## Read the screens as a person sees them

A string is never reviewed alone. Read by itself in `fr.ts` a sentence looks fine; the faults are
in what sits beside it. Every one Roch has caught was of that kind, and every one was readable in
the code:

- a card whose footer repeated its own body ("La formule Gratuit donne un défi par jour" above
  "Formule Gratuit · un défi par jour");
- an account step whose title was also its field label ("Ton adresse e-mail", twice);
- one shared line that agreed with one title and not the other ("Se réservent chez Rebecca" under
  "Une heure en tête-à-tête").

So the review is a code read, and it needs no simulator:

```bash
npm run ecrans              # every screen, with the strings it renders, in render order
npm run ecrans -- compte    # only screens whose path matches
```

It prints; it does not judge. A check that fails the build on repetition was written and thrown
away on 2026-09-16, and the reason is worth keeping: render order inside a file is not adjacency
on a screen. A success toast sits beside its error toast, a field label beside its own help text,
a unit beside the sentence explaining it, and none of those pairs is ever read together, while
they are structurally identical to the pairs that are faults. Tuned to spare them it caught
nothing; tuned to catch them it failed on correct French. So the judgement stays with whoever
reads the output.

What to look for, in order: the same fact twice on one screen, in any two of title, subtitle,
status line and footnote; a line that explains a rule of the product instead of saying what
happens to the person; a shared key under two titles where number or gender stops agreeing.
`npm run strings` refuses known bad shapes, and this shows composition, which no regular
expression can judge.

A screen that renders nothing but groups or formatted values is not listed, which is why the
count is lower than the number of files.

### When the simulator build will not start (2026-10-10)

Three traps met in one evening, each looking like an app crash:

- **A Debug build after a Release archive links against the wrong React core** (« Undefined
  symbols: facebook::react::Sealable::Sealable() »). The archive swaps the prebuilt React core to
  its Release flavour and leaves no `Pods/React-Core-prebuilt/.last_build_configuration`, so the
  next Debug build assumes Debug and keeps Release. Write `Release` into that file and rebuild:
  the build phase then swaps back.
- **Xcode 27.1 (Swift 6.4) refuses Expo 57.0.27** (« cannot find type '__ObjC::expo' in scope »
  in `ExpoModulesJSI.swiftinterface`, then every Swift file importing `ExpoModulesCore`). Fixed by
  Expo 57.0.31 with `expo-modules-jsi` 57.1.3 (2026-10-24). Simulator builds still use
  `EXPO_USE_PRECOMPILED_MODULES=0` as below.
- **The words of the games on the simulator.** SpeechAnalyzer is never available there, so the
  module falls back to SFSpeechRecognizer, whose permission `simctl privacy` cannot grant: tap
  « Allow » with `idb ui tap` (`~/Library/Python/3.9/bin/idb`). A voice played by the Mac's
  speaker (`afplay`) reaches the simulator's microphone well enough for every check:
  `say -v Jacques -r 165 -o /tmp/x.aiff "…"` makes the French speech. The microphone also hears
  the room, so only when nobody is talking near the Mac, and the Mac's volume is the speaker's.
  On 2026-11-27 the iPhone 18 Pro simulator's French recogniser broke after one good run
  (`kLSRErrorDomain` 300, « Failed to create recognizer from … mini.json », then 102 « Failed to
  access assets »: the on-device fr_FR asset is a cryptex the simulator cannot mount); a reboot did
  not help, a fresh device did (« LEQ voix »: `simctl create`, `simctl install` of the dev client's
  `LEQ.app` from the other device, `leq://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`,
  sign in with `compte-ecrans.mjs --code`). The development console prints `garde: micro ouvert`,
  `micro coupé`, `micro refusé` (src/services/gardeMicro.ts): leaving a step and reading no
  `micro ouvert` afterwards is the check that the microphone stayed shut.
- **Expo's precompiled Debug modules crash at launch** in `ExpoViewProps` (`EXC_BAD_ACCESS` in
  `Props::Props()`). For the simulator, compile them from source:
  `cd ios && EXPO_USE_PRECOMPILED_MODULES=0 pod install`, then
  `EXPO_USE_PRECOMPILED_MODULES=0 npx expo run:ios --no-install ...`. Release archives keep the
  precompiled modules; they run on the phone.
- **After a macOS update, no app launches on the simulator** (« Library not loaded:
  /usr/lib/libSystem.B.dylib … no dyld cache »): the runtime's shared cache is keyed by the host
  build. `xcrun simctl runtime dyld_shared_cache update com.apple.CoreSimulator.SimRuntime.iOS-27-0`,
  then shut the device down and boot it again. Each failed launch opens a « LEQ quit
  unexpectedly » window on the Mac's screen, so stop launching until it is fixed.

### An account with data, for the simulator

`node supabase/tests/compte-ecrans.mjs` creates (or tops up) `ecrans.simulateur@example.com`:
onboarding answers, a first recording and one challenge recording, spoken by the Mac's French
voice and analysed by the deployed server. On the simulator, « J'ai déjà un compte », that address,
then the six digits printed by `node supabase/tests/compte-ecrans.mjs --code` (the address
receives no e-mail; the code comes from the admin API). `--supprimer` deletes the account.
`--debats` adds two face-à-face held in text (one the person wins, one Rétor wins), closed as the
server closes them and debriefed by the deployed worker, so E4 can be looked at without a microphone.

### Seeing it rendered, when layout is in question

Taps without touching the Mac's screen (Roch may be using it): `idb` drives the simulator headless.
`brew install facebook/fb/idb-companion`, then `fb-idb` in a Python venv; `idb ui describe-all
--udid <UDID>` lists every element with its label and frame, `idb ui tap --udid <UDID> x y` taps
(integers, in points), `idb ui text` types (it drops « @ »: tap the key instead), `idb ui swipe`
scrolls, and a swipe from x = 2 goes back. The « Open in LEQ? » sheet of a dev-client link is an
element like any other, so `leq://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8082`
reloads the app on a fresh bundler without a click on the screen.

Only layout faults need pixels: truncation, overflow, a line clamped mid-word. `simctl` does it
without the GUI session, so it works while the Mac is locked:

```bash
xcrun simctl boot <UDID>                                   # a locked screen is fine
xcrun simctl install booted <path>/LEQ.app                 # the Debug-iphonesimulator build
xcrun simctl launch <UDID> com.leqapp.mobile
xcrun simctl io <UDID> screenshot /tmp/ecran.png
```

Two limits. There is no tap: `idb` is not installed and a `leq://` link raises an iOS
confirmation the command line cannot answer, so only the screen the app opens on can be read; to
reach another, Metro has to be started with `EXPO_PUBLIC_ECRAN_INITIAL="/(onglets)/moi"` (read in
`src/app/index.tsx`, development only, inlined at bundle time, so it needs its own bundler on a
free port). And an empty account hides most faults, because the strings that go wrong are the ones
that only render when there is data.

## La Ville: content, migrations and the 3D page (2026-11-01)

- **Content.** The provisional places, characters, activities and scenes live in
  `supabase/contenu/ville/*.json` (one scene file per place, characters split by group under
  `personnages/`). `node supabase/contenu/ville/generer.mjs --verifier` checks everything (schemas,
  the places each decor offers, the writing rules of STRINGS.md, French typography) and is part of
  `npm run strings`; without `--verifier` it writes the content migration named in `generer.mjs` (`MIGRATION`; a pushed one is never rewritten, the next change takes a new stamp),
  which inserts only the rows that do not exist. A change to a row already pushed ships as a new
  data migration guarded by `provisoire = true`, never by regenerating that file.
- **Faces hidden by the decor.** `node packages/ville/outils/visages.mjs` builds every scene of the
  bank with its cast, from the view it opens on, and lists the faces a piece of decor stands in front
  of (glass and light beams do not count); it exits 1 when there is one. Run it after changing a
  decor, a place or a view. It needs the Chrome playwright installs and is not in `npm run check`.
- **Migrations without Docker.** `node supabase/tests/rejouer-pglite.mjs [checks.sql]` replays
  every migration on an in-memory Postgres (PGlite) with stand-ins for Supabase's schemas and
  roles, then runs the checks file and prints its selects. `supabase/tests/ville-pglite.sql` checks
  the city on its real content: visibility, a private scene, points paid once per difficulty,
  places opened, the streak. Given a pgTAP suite (one that calls `no_plan()`), it runs the suite on
  stand-ins for `ok`, `is`, `isnt`, `throws_ok`, `lives_ok` and `finish`, prints the assertions
  that fail and exits 1 on any: `node supabase/tests/rejouer-pglite.mjs supabase/tests/quartier.sql`.
  A suite written for the hosted project may assume its flags are on (`arene.sql` needs `arene` and
  `duels`); a scratch copy with an `insert into public.drapeaux ... on conflict do update` first
  runs it here.
- **The 3D page.** `npm run build -w @leq/ville` writes `packages/ville/dist/page.html` and
  `page.js` (the page as a string, which the app's web view loads). `node packages/ville/outils/rendre.mjs
out.png 402 874 '<commands JSON>' 2500` opens it in headless Chrome at a phone's size, sends
  the commands an app would, and saves what it draws: the way to look at a decor's framing
  without a phone. Rebuilding the page while the app runs on Metro reloads the web view. The list
  also takes what a finger does: `{ "attendre": ms }`, `{ "toucher": [x, y] }` (a tap, whose
  `lieu` event is printed with the others) and `{ "pincer": [x, y, facteur] }` (two fingers
  spreading, above 1 to zoom in). With `MESURE=1` it prints the draw calls, triangles and script
  time of the last 120 images (median, p95, max), counted from outside the page.
- **Walking it on the simulator.** `idb ui tap` presses for longer than a finger by default;
  pass `--duration 0.05`, or the map takes the press for a drag. Spoken steps cannot be walked
  there: the simulator's recogniser fails to start (« Failed to initialize recognizer »), which
  the step now reports instead of judging; they are checked on a phone.

## Continuous integration

`.github/workflows/check.yml` runs on every push to `main` and on pull requests: Node from `.nvmrc`, `npm ci`, build of `@leq/domaine` and `@leq/moteur` if they declare a build script, `npm run check`, `npm run format:check`, and a separate job on Python 3.12 running `pytest apps/serveur/prosodie`. Nothing deploys from CI; deploys and EAS builds are manual.

## Read the file back after a scripted edit

An exact-match replacement that finds nothing changes nothing, and says nothing. This cost three
evenings in one week: a sentence prettier had wrapped onto its own line, a helper that matched the
wrong import block, and a helper script cleared out of /tmp between two runs. Every time, the guard,
the formatter and the tests ran afterwards and reported green, because they were reading files that
had never changed.

So a script that edits a string counts its matches and refuses to continue when the count is not
what it expected, and whoever ran it reads the line back out of the file before believing any check
that follows:

```bash
grep -n "la nouvelle phrase" apps/mobile/src/i18n/fr.ts
```

A green `npm run check` after a failed edit is not evidence of anything.

## Everyday checks

```bash
npm run check
npm run format
grep -rn --include='*.ts' --include='*.tsx' --include='*.md' --include='*.sql' --include='*.py' -e '—' -e '–' . | grep -v node_modules   # must print nothing
```

## Troubleshooting

- Metro cannot resolve a package installed at the root: the mobile workspace's `metro.config.js` must list the root `node_modules` in `watchFolders` and `nodeModulesPaths`. Run `npx expo-doctor` in `apps/mobile`.
- `pod install` fails after an SDK change: `cd apps/mobile && npx expo prebuild --clean`.
- `npx supabase link` refuses the password: reset it in Project Settings > Database; it is not the account password.
- `db push` says a migration is already applied but the tables are missing: `npx supabase migration list`, then `npx supabase migration repair` as the CLI suggests.
- `fly deploy` cannot find `packages/`: the build context is wrong; run the command from the repository root with the `--config` and `--dockerfile` flags above.
- The worker claims nothing: check `PROCESS=worker`, check `DATABASE_URL` is the direct connection, check that `reclamer_job` exists and is executable by the service role (`select proname from pg_proc where proname = 'reclamer_job'`).
