# @leq/mobile

The LEQ app: Expo SDK 57, Expo Router, React Native, TypeScript. Every string is French and lives in `src/i18n/fr.ts`.

## What exists (Phase 0 shell)

- Design tokens from the validated mockup (`src/theme/tokens.ts`): bleu nuit, bleu, or, orange, warm neutrals, Manrope 500 to 800, radii, a light and a dark theme.
- Bulle, the mascot, as a breathing placeholder (`src/components/Bulle.tsx`), and the UI primitives (button, card, title, icon, state screens).
- The tab bar with Aujourd'hui, Défis, Progrès, Moi, and L'Arène inserted only when the `arene` flag is on (mockup C0: no ghost tab).
- Screens A1 (welcome) and A2 (the microphone contract) implemented; the four tabs as real shells with placeholder cards where later phases bring content; X1 (empty progress) implemented.
- Supabase client with anonymous sign-in on first launch and session persistence in AsyncStorage; configuration and flags loaded with TanStack Query and cached on the phone so the app opens offline.

## Run

```bash
cp apps/mobile/.env.example apps/mobile/.env     # EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run ios --workspace @leq/mobile              # Expo dev server, then the iOS simulator
npm run typecheck --workspace @leq/mobile
npm run lint --workspace @leq/mobile
npm test --workspace @leq/mobile                 # jest-expo: tab bar flag behaviour, string interpolation
```

The app needs a Supabase project to start (the shell blocks on the first configuration load, then works from cache). Until the project exists, the tab bar and screens can be reviewed in code and in the test renderer only.

Typed routes (`experiments.typedRoutes`) are off: the generator in Expo's CLI cannot find `expo-router` while npm keeps it nested under this workspace (docs/STATUS.md explains). Route strings are plain strings.

Store builds go through EAS cloud, never this Mac (macOS beta, see docs/RUNBOOK.md). Bundle identifier `com.leqapp.mobile`, awaiting confirmation before the first store upload (docs/OPEN-INPUTS.md).

## Flow A (Phase 1, in progress)

- `src/services/enregistrement.ts`: the recorder over `react-native-audio-api` (session in measurement mode, 16 kHz mono M4A in the cache, level meter, interruption ends the take).
- `src/services/fileMachine.ts` and `file.ts`: the local queue of takes (phone-only states, backoff, expiry), wired in `prises.ts` with AsyncStorage, the cache directory and `expo-network`; `tentatives.ts` uploads and inserts idempotently by attempt id.
- `src/hooks/useSuiviPrise.ts`: follows a take to the server statuses (Realtime, polling fallback).
- Screens A3 to A7 under `src/app/accueil/`, with X2, X3 and X4 as states.

- `src/services/notifications.ts`: push permission and token registration (`jetons_push`), tap handling; `src/app/reglages.tsx`: G3 with the voice statement, export request, account deletion, notification switches, night mode.

## Sign-in and usage (2026-09-13)

- `src/services/identite.ts`: Sign in with Apple (`expo-apple-authentication`, a hashed nonce) and Google (`@react-native-google-signin/google-signin`), both native sheets, both ending in `supabase.auth.signInWithIdToken`. The Google client ids come from `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; without the web id the Google button is not rendered.
- `src/services/usage.ts`: PostHog. A closed list of product events (`compter`), the person identified by their Supabase id from the root layout (`useIdentiteUsage`), nothing about the voice ever sent. Without `EXPO_PUBLIC_POSTHOG_KEY` every call is a no-op, which is the state of a test and of a fresh checkout.

## The voice games (2026-10-24)

The live listening of the games (`docs/JEUX.md`): `src/services/ecoute.ts` (speech, silences,
volume, pitch, on every 10 ms of the microphone), `src/services/mots.ts` (the words, the
expressions to catch, the prompter) and `src/services/microJeu.ts` (the game's microphone).
The words come from a local native module, `modules/leq-ecoute`: Apple's SpeechAnalyzer on iOS 26
and later, SFSpeechRecognizer on the device otherwise and on the simulator. A build made before
the module exists has no words and the games say so; `leq://diagnostic` checks the whole chain.

## Nothing outlives its screen (2026-11-27)

Two rules, both enforced by `eslint.config.js`, since the microphone opened on the city's map
after a step was left during its countdown:

- **The microphone** opens only through `microJeu`, `enregistrement` or `debatAudio`, and each
  passes `src/services/gardeMicro.ts` when its native recorder starts. A screen that records calls
  `usePorteMicro()` first thing; without a focused screen holding a door, a recorder is refused,
  and leaving, covering or backgrounding the screen stops (or pauses) it.
- **Timers** in `src/app`, `src/components` and `src/hooks` go through `useMinuteries()`
  (`apres`, `chaque`, `attendre`, `vivant`): they die with the component, and an async sequence
  waiting on `attendre` stops there. After any other await that leads to sound, the microphone, a
  write or a navigation, check `vivant()` (or `useEcranDevant()` before navigating). A take plays
  with `lecteur.jouer(promesseDAdresse)` on a screen that calls `useLectureDeLEcran()`.

A third rule since the same day: a tab is reached through `allerAOnglet` or `allerVers`
(`src/services/onglets.ts`), never a `/(onglets)/…` path given to the router. Those paths stacked a
second copy of the tabs, and iOS 26's back swipe from anywhere on the screen took a drag on the
city map back to the old copy. `eslint.config.js` refuses them.

## Le quartier (2026-11-27)

The other players of La Ville, each in a house (docs/VILLE.md, « Le quartier »), with the flags
`ville` and `quartier` on. `src/services/ville/quartier.ts` reads `voisins_ville()` (`useVoisins`,
refreshed when the city tab comes back in front), names a house (`libelleVoisin`: the first name,
else « 14 rue des Tilleuls » from `adresseDe` of `packages/domaine`) and holds the three gestures
(`defierJoueur`, `bloquerJoueur`, `signalerJoueur`). The city tab sends the houses inside `carte`
and alone (`voisins`) when they change; a tap on a house walks there and opens
`components/ville/FicheVoisin.tsx`, in the same sheet as a place (`FeuilleVille.tsx`). A duel from a
house (`/duel/nouveau?adversaire=…&nom=…`) has its opponent from the start. Réglages holds
« Apparaître dans la ville ». The RPCs come with migration `20261127100000_le_quartier`; the tests
mock them.

## Not here yet

RevenueCat and the offers screen's real prices (account awaited), crash reporting. The `CLAUDE.md` and `AGENTS.md` files come from the Expo template and document SDK 57 conventions; the LEQ rules are in `docs/`.
