# Store listing, privacy labels and review notes

Everything the two stores ask for before LEQ can be published, written from what the application
actually does. The privacy answers are not a guess: each line below names the table or the bucket
it comes from, so anyone can check it against `docs/DATA-MODEL.md` and the migrations.

Status: drafted 2026-09-12, listing rewritten 2026-12-06 for the product as it ships (La Ville,
duels, face-à-face; the daily challenge path is hidden while La Ville is on), **not yet
submitted**. The lines marked **Roch** need a decision or an account he holds.

## 1. Identity

| Field                    | Value                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| Name                     | LEQ                                                                                          |
| Bundle id / package      | `com.leqapp.mobile`                                                                          |
| App Store Connect id     | 6809261668                                                                                   |
| Primary language         | French (France)                                                                              |
| Category                 | Education, secondary Productivity                                                            |
| Age rating               | 9+ (12+ in Vietnam, Brazil and Korea), set in App Store Connect on 2026-12-23                |
| Support e-mail           | join.leq@gmail.com                                                                           |
| Support and privacy URLs | `https://app.liebeneloquence.com/confidentialite` and `/conditions` (domain live 2026-12-06) |

## 2. Listing text (French)

**Subtitle, 30 characters max**

> Parler en public, chaque jour

**Promotional text, 170 characters max**

> Entretien d'embauche, plaidoirie, discours de mariage : entraîne-toi à voix haute dans des
> scènes de la vie réelle. Après chaque prise, tu sais quoi travailler.

**Description**

> LEQ t'entraîne à parler en public, quelques minutes par jour.
>
> **La Ville**
> Plus de 500 scènes de la vie réelle : un entretien à la banque, une plaidoirie au tribunal, un
> toast à la salle des fêtes, une chronique à la radio. Tu parles à voix haute, les personnages te
> répondent, et tu gagnes la scène en convainquant.
>
> **Un retour après chaque prise**
> LEQ mesure ton débit, tes silences et tes mots béquilles, puis te dit ce qui a marché et quoi
> travailler ensuite.
>
> **Les duels**
> Défie un proche sur un même sujet. Chacun répond de son côté, sous 48 h. La personne invitée peut
> répondre sans installer l'application.
>
> **Le face-à-face**
> Débats contre Rétor : il défend une thèse, tu la contredis, il répond à ce que tu viens de dire.
> À la fin, tu reçois un débrief écrit.
>
> **Ta voix**
> Chaque prise est analysée puis effacée, celle d'un duel à la fin du duel. Seuls tes résultats
> sont conservés.
>
> **Ta série et tes points**
> Parle chaque jour pour faire grandir ta série, et échange tes points contre les contenus de
> Rebecca, coach en prise de parole.
>
> **Complet**
> Avec Complet, les scènes à voix haute sont sans limite et les face-à-face plus nombreux et plus
> longs. Abonnement au mois ou à l'année, 7 jours offerts, renouvellement automatique, résiliable
> à tout moment dans les réglages de ton compte Apple.
>
> Conditions d'utilisation : https://app.liebeneloquence.com/conditions
> Confidentialité : https://app.liebeneloquence.com/confidentialite

**Keywords, 100 characters** (no spaces after commas, Apple counts them)

> parler,oral,prise de parole,éloquence,discours,coach,voix,trac,débat,entretien,confiance

**What's new, first version**

> La première version de LEQ : La Ville, les duels, le face-à-face et un retour après chaque prise.

## 3. App Store privacy labels

Answer per data type. "Linked to you" means tied to the account; "tracking" is Apple's own sense
(sharing with a data broker or cross-app advertising), and LEQ does none of it.

| Data type                | Collected | Linked | Tracking | Purpose           | Where it lives                                                                                                              |
| ------------------------ | --------- | ------ | -------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------- |
| E-mail address           | Yes       | Yes    | No       | App functionality | `auth.users`, for signing in                                                                                                |
| Name (first name only)   | Yes       | Yes    | No       | App functionality | `profils.prenom`, optional, shown only if opted in                                                                          |
| Audio data               | Yes       | Yes    | No       | App functionality | `audio-tentatives`, **deleted after analysis**; an Arena or duel take lives in `audio-public` for the contest, then goes    |
| Coarse location (region) | Yes       | Yes    | No       | App functionality | `profils.region`, a chosen region from a fixed list, never GPS                                                              |
| Product interaction      | Yes       | Yes    | No       | App functionality | `tentatives`, `evaluations`, streak and points ledgers                                                                      |
| Device id (push token)   | Yes       | Yes    | No       | App functionality | `jetons_push`, only to deliver the notifications the person switched on                                                     |
| Photos                   | Yes       | Yes    | No       | App functionality | The profile photo, optional, in its own bucket; shown to the people the person plays with                                   |
| Product interaction      | Yes       | Yes    | No       | Analytics         | PostHog (`apps/mobile/src/services/usage.ts`): screen and event names only, never audio, transcript or measures             |
| Diagnostics (crash data) | Yes       | No     | No       | App functionality | Sentry (`apps/mobile/src/services/suivi.ts`), release builds only: stack trace, device model, OS and app version, no person |
| Purchase history         | Yes       | Yes    | No       | App functionality | The Complet subscription: RevenueCat under the account's id, `abonnements` and the `paiements` ledger (ADR-013)             |

Not collected, and worth stating because reviewers look for it: no contacts, no precise location,
no browsing history, no advertising identifier. Until 2026-12-06 this line also said "no photos" and "no third-party
analytics", both wrong since the profile photo and PostHog shipped.

**The sentence that explains the audio line**, for the reviewer and for the label's description:

> La voix est enregistrée, envoyée pour analyse, puis supprimée. Seuls les résultats de l'analyse
> sont conservés. Une prise envoyée dans l'Arène ou en duel reste en ligne jusqu'à la fin du sujet
> ou du duel, puis elle est supprimée.

## 4. Play Data safety

Same content, in Google's shape.

| Section                    | Answer                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Data collected             | E-mail, first name, profile photo, audio, approximate location (region), app activity, device id (push token) |
| Data shared                | With processors only (hosting, transcription, model, voice, push, analytics), never sold, never brokered      |
| Encrypted in transit       | Yes, everywhere                                                                                               |
| Deletion                   | Yes, from the app: Réglages → Supprimer mon compte, and by e-mail at join.leq@gmail.com                       |
| Data collected is optional | First name and region are optional; audio is required to use the app at all                                   |

## 5. Notes for the reviewer

In English, as App Review reads it (saved in App Store Connect on 2026-12-23):

> LEQ is in French. To test:
>
> 1. The first screen offers a speaking diagnostic without an account: tap « C'est parti », go through the three short intro screens (or tap « Passer »), allow the microphone, answer three questions and speak for 60 to 90 seconds. The feedback arrives within a minute.
> 2. An account is asked for only afterwards, to keep the result. « Continuer avec Apple » works with any Apple ID, so no demo account is needed.
> 3. La Ville (the city tab) holds the spoken scenes. Duels and the face-à-face debate are in the « L'Arène » tab (flame icon).
> 4. The Complet subscription opens from Moi > Mon abonnement, and whenever a limit is reached (spoken scenes of the day, face-à-face of the month).
>
> Recordings are deleted after analysis, except a duel's, which is deleted when the duel ends. The privacy policy says the same.

No demo account (2026-12-23): sign-in is Apple, Google or a code sent by e-mail, there is no
password to hand over, and Sign in with Apple works with the reviewer's own Apple ID, which is what
line 2 tells them. The English (U.S.) page was removed on 2026-12-23: LEQ is French only and an
empty second page blocks the submission. Content Rights: third-party content, rights held
(Rebecca's photos and texts, Kenney CC0 sounds, OFL fonts, images generated for the project).

## 6. Screenshots

App Store Connect asks one size for an iPhone-only app since 2026, « iPhone with Dynamic Island
(medium display) », 1206 × 2622, and scales it to the others. The captures are the simulator's,
taken on 2026-12-23 against production with the screens' account (« Camille »), in
`apps/mobile/store/captures/`; the status icons of `07-gagne` (no service, battery not charging)
were redrawn from `06`'s so the seven match. `node apps/mobile/store/cadrer.mjs` frames them in this order with
these captions (it reads this table), into `apps/mobile/store/sortie/`, which is not committed.

| Order | Capture                  | Caption                                 |
| ----- | ------------------------ | --------------------------------------- |
| 1     | `06-scene-en-direct.jpg` | Parle, les personnages te répondent     |
| 2     | `03-toute-la-ville.jpg`  | Plus de 500 scènes de la vie réelle     |
| 3     | `07-gagne.jpg`           | Convaincs et gagne la scène             |
| 4     | `04-scene.jpg`           | Quatre niveaux, de Facile à Expert      |
| 5     | `05-dossier.jpg`         | Plaide avec les pièces du dossier       |
| 6     | `01-aujourdhui.jpg`      | Quelques minutes par jour, à voix haute |
| 7     | `02-ville.jpg`           | Chaque lieu a ses scènes                |

The first three are the ones search results show, so they carry what LEQ is: speaking to
characters who answer, a city of real situations, a scene won by convincing.

## 7. What is still open

| Item                                            | Who                | Note                                            |
| ----------------------------------------------- | ------------------ | ----------------------------------------------- |
| Provider DPAs                                   | **Roch**           | One per processor (`docs/EXTERNAL-SERVICES.md`) |
| The sentence that defines "version one is done" | **Roch** + Rebecca | Chapter 18                                      |
