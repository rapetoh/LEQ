# Data model (contract for all workspaces)

This file is the contract. `packages/domaine` (Zod schemas), `supabase/migrations` (SQL), `apps/serveur` (worker) and `apps/admin` all implement exactly these names. Change the name here first, then everywhere.

Conventions: schema `public`, snake_case, French domain nouns, English plumbing. Every table has `cree_le timestamptz not null default now()`; mutable tables also have `modifie_le timestamptz not null default now()` maintained by a trigger. Primary keys are `uuid` (`gen_random_uuid()`) unless stated. Times are `timestamptz`. Row Level Security is enabled on every table; the service role bypasses it.

## Roles and helpers

- `profils.role text not null default 'utilisateur' check (role in ('utilisateur','admin'))`. Only the service role can change it.
- Custom access token hook `public.hook_jeton_acces(event jsonb) returns jsonb` copies `profils.role` into `claims.app_metadata.role`. Registered in Auth settings.
- `public.est_admin() returns boolean`: `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`.
- `public.est_anonyme() returns boolean`: `coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)`.
- Anonymous users (Supabase anonymous sign-in) may only use: `profils` (own), `configuration` (read), `drapeaux` (read), `tentatives` of type `diagnostic` (own), `analyses`/`evaluations` (own, read). Everything else requires `not est_anonyme()`.

## Phase 0 tables

### profils

- `avatar_chemin` (text, nullable, 2026-09-17): the person's picture, a path in the public bucket `avatars` shaped `<uid>/<horodatage>.jpg`. A new object per change and the previous one deleted by the phone, so a cached picture never outlives a change. Shown on Moi and Mon compte, and next to the name wherever the name is shown (the ranking, the podium): `classement_arene()` gates `avatar` on exactly the condition that gates `nom`, so the opt-in `publier_sous_prenom` governs the face as it governs the first name, and a pseudonym never carries a face. The switch in Réglages reads « Publier sous mon prénom et ma photo ».
  One row per `auth.users` row, created by trigger `on auth.users insert`.

- `id uuid pk references auth.users(id) on delete cascade`
- `prenom text`
- `region text` (code from a fixed list, nullable)
- `fuseau_horaire text` (IANA, e.g. `Europe/Paris`, nullable until the app reports it)
- `publier_sous_prenom boolean not null default false`
- `role text` (see above)
- `suspendu_le timestamptz` (null = active)
- RLS: user selects and updates own row (never `role`, never `suspendu_le`; enforce with a trigger that rejects changes to those columns unless `auth.role() = 'service_role'`); admin selects all.

### configuration

Typed key/value edited by Rebecca, read by the app at startup.

- `cle text pk`
- `valeur jsonb not null`
- `type text not null check (type in ('nombre','texte','booleen','json'))`
- `description text not null` (French, for the admin UI)
- `modifie_par uuid references profils(id)`
- RLS: any authenticated user (including anonymous) selects; only admin updates; no client insert/delete (seeded by migration).
- Seed keys and defaults (all decided by me, all changeable by Rebecca):

| cle                           | type    | valeur                       | description                                                                                                            |
| ----------------------------- | ------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| points_par_defi               | nombre  | 25                           | Points gagnés pour un défi réussi                                                                                      |
| points_par_vote               | nombre  | 5                            | Points gagnés pour un vote dans l'Arène                                                                                |
| points_par_partie_ville       | nombre  | 25                           | Points gagnés pour la première victoire sur une scène de la ville, à un rang donné                                     |
| ville_tout_ouvert             | booleen | false (true en essai)        | Tous les lieux de la ville ouverts pour tout le monde, pour essayer (`activer-essai.mjs`)                              |
| points_podium_arene_1         | nombre  | 100                          | Points gagnés en finissant premier d'une semaine de l'Arène                                                            |
| points_podium_arene_2         | nombre  | 50                           | Points gagnés en finissant deuxième d'une semaine de l'Arène                                                           |
| points_podium_arene_3         | nombre  | 25                           | Points gagnés en finissant troisième d'une semaine de l'Arène                                                          |
| duree_diagnostic_min_s        | nombre  | 60                           | Durée minimale de la prise de diagnostic                                                                               |
| duree_diagnostic_max_s        | nombre  | 90                           | Durée maximale de la prise de diagnostic                                                                               |
| etapes_par_jour_gratuit       | nombre  | 1                            | Étapes validables par jour en formule Gratuit                                                                          |
| etapes_par_jour_complet       | nombre  | 0                            | Étapes validables par jour en formule Complet (0 = sans limite)                                                        |
| essais_max_etape_par_jour     | nombre  | 3                            | Essais sur une même étape par jour                                                                                     |
| duree_etape_min_s             | nombre  | 20                           | Durée minimale d'une prise de défi                                                                                     |
| heure_alerte_serie            | nombre  | 20                           | Heure locale de l'alerte quand la série est en danger                                                                  |
| mots_bequilles                | json    | liste v1                     | Mots béquilles repérés par l'analyse (liste, minuscules)                                                               |
| quota_face_a_face_complet     | nombre  | 8                            | Face-à-face par mois en formule Complet                                                                                |
| plafond_annonces_par_mois     | nombre  | 2                            | Annonces de Rebecca envoyées par mois, maximum                                                                         |
| purge_anonymes_heures         | nombre  | 720                          | Hours without a take or a sign-in before an anonymous account is deleted (thirty days, from the last take, 2026-09-17) |
| expiration_file_locale_jours  | nombre  | 7                            | Délai avant suppression d'une prise jamais envoyée                                                                     |
| balayage_audio_heures         | nombre  | 6                            | Âge à partir duquel un audio non public est supprimé par sécurité                                                      |
| recuperations_serie_par_mois  | nombre  | 1                            | Récupérations de série par mois                                                                                        |
| duree_duel_heures             | nombre  | 48                           | Délai pour répondre à un duel                                                                                          |
| defis_quartier_en_attente_max | nombre  | 5                            | Défis lancés depuis une maison qui attendent une réponse en même temps, par personne (2026-11-27)                      |
| duree_sujet_arene_jours       | nombre  | 7                            | Durée d'un sujet dans l'Arène                                                                                          |
| plafond_duree_duel_gratuit_s  | nombre  | 90                           | Durée maximale d'une prise de duel (Gratuit)                                                                           |
| plafond_duree_duel_complet_s  | nombre  | 180                          | Durée maximale d'une prise de duel (Complet)                                                                           |
| duree_face_a_face_gratuit_s   | nombre  | 180                          | Durée maximale d'un face-à-face (Gratuit)                                                                              |
| duree_face_a_face_complet_s   | nombre  | 480                          | Durée maximale d'un face-à-face (Complet)                                                                              |
| silence_fin_tour_debat_ms     | nombre  | 2200                         | Silence qui donne la parole à Rétor dans un face-à-face, en millisecondes                                              |
| reprise_debat_minutes         | nombre  | 30                           | Fenêtre de reprise d'un débat interrompu                                                                               |
| lien_reservation_rebecca      | texte   | https://liebeneloquence.com/ | Adresse où l'on réserve une heure en tête-à-tête avec Rebecca ; vide, la carte disparaît de l'application (2026-10-10) |
| reglement_concours            | texte   | (vide)                       | Le règlement des semaines de l'Arène qui ont un prix ; vide, aucun prix n'est affiché (2026-10-11)                     |

### drapeaux

Feature flags. Shipped off.

- `cle text pk check (cle in ('arene','duels','face_a_face'))`
- `actif boolean not null default false`
- `modifie_par uuid references profils(id)`
- RLS: any authenticated user selects; only admin updates.

### tentatives

One recording sent for analysis. The id is generated on the phone before upload so retries are idempotent. Only server-side states exist here; phone-only states (enregistrement, en attente réseau, annulée, expirée) live in the phone's local queue.

- `id uuid pk` (client-generated)
- `utilisateur_id uuid not null references profils(id) on delete cascade`
- `type text not null check (type in ('diagnostic','etape','arene','duel'))`
- `etape_id uuid` (Phase 4, nullable now)
- `enregistre_le timestamptz not null` (when the person spoke)
- `fuseau_horaire text not null` (IANA)
- `decalage_minutes integer not null` (UTC offset at recording time)
- `duree_s numeric(6,2)`
- `chemin_audio text` (object path in bucket `audio-tentatives`: `{utilisateur_id}/{id}.m4a`; null once deleted)
- `statut text not null check (statut in ('envoyee','en_transcription','en_mesure','en_evaluation','audio_supprime','retour_disponible','echec_technique','abandon_technique'))`
- `resultat text check (resultat in ('etape_validee','etape_echouee'))` (set with `retour_disponible` for type `etape`)
- `essais_techniques integer not null default 0`
- `derniere_erreur text`
- `audio_supprime_le timestamptz`
- `jeu jsonb` (2026-10-11): `{reponses, resultat}` (`JeuTentativeSchema`). A game played by tapping inserts a row with `jeu.reponses` and **no audio**; the insert trigger then queues `evaluer_jeu` instead of `analyser_tentative`, and the worker scores the answers with `evaluerJeuTactile()` (the function the phone used), writes `jeu.resultat` and `retour_disponible`, and applies it, in one transaction. A game played out loud is a take like any other, with `jeu.reponses` saying which subject was drawn; the pipeline scores it with `evaluerJeuVocal()` on what the analysis heard and writes `jeu.resultat` in the transaction that writes the analysis. Either way the row counts for the streak like any attempt.
- Constraints: `enregistre_le <= now() + interval '5 minutes'` and `enregistre_le >= now() - interval '8 days'` checked on insert.
- RLS: user selects own; user inserts own with `statut = 'envoyee'` only, `utilisateur_id = auth.uid()`; anonymous users may only insert `type = 'diagnostic'`; no client update or delete.
- Trigger `after insert`: insert a job `analyser_tentative` with `charge = {"tentative_id": id}` and `cle_idempotence = 'analyser:' || id`; for a row with `jeu` and no `chemin_audio` (a game played by tapping), `evaluer_jeu` with key `'jeu:' || id` instead.

### analyses

- `moderation` (jsonb, nullable, 2026-09-17): the verdict of the automatic screening of the transcript of an Arena or duel take, `{version: 1, signalee, categories[], fournisseur, evalue_le}`. The categories are the six of chapter 11 (sexuel, harcelement, haine, violence, automutilation, illicite); politics, religion and ethics have none and pass. Null for a private take and when the screening did not run.
  Measures and transcript, the only thing kept from the voice.

- `tentative_id uuid pk references tentatives(id) on delete cascade`
- `version_schema integer not null default 1`
- `mesures jsonb not null` (shape below)
- `transcription jsonb not null` (`{ "texte": string, "mots": [{ "mot": string, "debut_s": number, "fin_s": number, "confiance": number }] }`)
- `fournisseur_transcription text not null` (`'stub'` until the bench decides)
- RLS: user selects own (join on tentatives); service role writes.

### grilles and criteres_grille

Rebecca's grid, versioned. Empty until she provides it. A dev fixture exists only in tests.

- `grilles`: `id uuid pk`, `version integer not null unique`, `publiee_le timestamptz` (null = draft), `notes text`, `cree_par uuid references profils(id)`. A published version no longer moves on the signed-in path (`grille_publiee_figee`, 2026-12-06): its criteria cannot be added, changed or deleted, and it cannot be unpublished, renumbered or deleted; its `notes` stay writable. Every note records the version it was scored with, so a version that moved would leave notes nobody can explain. Maintenance as the owner is not blocked.
- `criteres_grille`: `id uuid pk`, `grille_id uuid not null references grilles(id) on delete cascade`, `cle text not null`, `nom text not null`, `definition text not null` (what it means, in French), `regle jsonb not null` (declarative rule, see below), `ordre integer not null`, `unique (grille_id, cle)`.
- **La note se fabrique de deux mains** (chapter 5, rewritten after the meeting of 12 September 2026). `criteres_grille.source` is `mesure` or `jugement`: four axes are computed from what the machine hears (débit, mots béquilles, silences, énergie de la voix), two are judged by the model against Rebecca's reference (structure du propos, conviction). That is the starting point, not a limit: a version Rebecca writes may hold more or fewer axes, and a dictation on her version keeps them (2026-12-06). A judged axis carries no bands and cannot be published without `exemple_cinq` and `exemple_deux`: `publier_grille()` refuses the grid and names the axes that are missing them, because without those two worked examples the model scores against its own idea of a good speaker and the same take drifts from one week to the next.
- The balance between the halves is `poids_mesure` (0,65) and `poids_jugement` (0,35) in `configuration`, out of `note_max_prestation` (30), with `seuil_reussite_defaut` (18). It is a setting and not an accident of how many axes sit in each group: adding a fifth measured axis must not quietly move it. When one half has no axis at all the other carries the whole note, so a note out of thirty never silently becomes a note out of twenty and fails every threshold for a reason nobody can see.
- `evaluations.note_mesure` and `note_jugement` keep the two halves, between 0 and 1, so a note can be read rather than taken on faith. `evaluations.hors_grille` keeps what the model noticed and no criterion covers: it never enters the note, it always reaches the person, and it is how the grid grows from what the application actually hears rather than staying frozen on its first version.
- RLS: any non-anonymous authenticated user selects published grids; admin selects and writes all.
- `regle` shape v1: `{ "version": 1, "score_max": 10, "elements": [ { "mesure": "<dotted path into mesures>", "bandes": [ { "min": number|null, "max": number|null, "score": number } ], "poids": number } ] }`. Score = weighted sum of band scores, normalised to `score_max`. Rebecca may express pure bands (one element, weight 1) or weighted sums.

### evaluations

Sub-scores and feedback fields, computed from `analyses` with the grid version active at that time. Never rescored.

- `tentative_id uuid pk references tentatives(id) on delete cascade`
- `grille_id uuid references grilles(id)` (null while no grid exists)
- `version_grille integer`
- `sous_notes jsonb not null default '{}'` (`{ "<cle critere>": { "score": number, "max": number } }`)
- `note_totale numeric(5,2)` (the two halves composed with `poids_mesure` and `poids_jugement`, out of `note_max`; null while no grid)
- `note_max numeric(5,2)` (what `note_totale` is out of: `note_max_prestation` at evaluation time; null while no grid). Every screen prints the note over this number, never over the sum of `sous_notes` maxima: with six axes of five points both are 30, with any other grid they differ (2026-12-06)
- `seuil_reussite numeric(5,2)` (copied from the step at evaluation time)
- `points_forts jsonb not null default '[]'` (`[{ "critere": string, "mesure": string, "valeur": number }]`, may be empty)
- `axes_travail jsonb not null default '[]'` (same shape)
- `exercice_court jsonb` (`{ "duree_s": number, "consigne": string }`)
- `note_modele smallint` (nullable, 0 to 100, 2026-12-27): **a duel take's score by the analysis alone**, without the grid: the worker asks the judge model (`noterPriseDuel` in `apps/serveur/src/openai/juge.ts`, temperature 0) for one integer from the duel's subject, the transcript and the measures (answering the subject 30, arguing 30, building 20, saying it 20). It decides the duel while the grid cannot (`cloturer_duel`), never enters `note_totale` and is never shown. Written for duel takes only, beside the written feedback; null without a judge, or when the call failed or ran past 60 s. A retry that gets none never erases one already written.
- `redaction jsonb` (nullable): **the written feedback of the take** (2026-11-12, `RetourEcritSchema` in `@leq/domaine`), `{ "version": 1, "bilan": string, "forces": [{ "titre", "citation", "t", "explication" }] (0 to 2), "a_reprendre": [same] (0 to 2), "levier": { "titre", "conseil" } | null, "focus"?: string, "modele": string, "genere_le": timestamptz }`. Written by the worker (`apps/serveur/src/openai/redacteur.ts`, gpt-4.1) after the measures and the grid step, from the timed transcript, the measures with their times and what the take answered (the défi's title, consigne, `focus` and text read aloud, the game and its subject drawn, the duel's subject, the week's Arena subject). `citation` is the person's own words as the transcript writes them, checked word for word before it is written, and `t` the second they start at, from the word times and never from the model; `focus` answers the défi's `focus` and exists only when the défi has one; `bilan` is empty when it did not survive the checks. It carries no score and no verdict, is never read by logic, and can be written again at any time from `analyses`. Null when the take has fewer than fifteen words, when no model is wired (`REDACTEUR=aucun` or no key), or when the call failed or ran past its budget: the take reaches `retour_disponible` without it. A retry of the job never erases one already written. The shape named here before (`accroche`, `note_mesures`) was never written by anything.
- RLS: user selects own; service role writes.

### jobs

The work queue. pg_cron only inserts jobs; the worker executes them.

- `id bigint generated always as identity pk`
- `type text not null` (Phase 0 types: `analyser_tentative`, `supprimer_compte`, `balayer_audio`, `purger_anonymes`)
- `charge jsonb not null default '{}'`
- `statut text not null default 'en_attente' check (statut in ('en_attente','en_cours','termine','echoue'))`
- `essais integer not null default 0`
- `essais_max integer not null default 5`
- `disponible_a timestamptz not null default now()`
- `verrouille_a timestamptz`, `verrouille_par text`
- `erreur text`
- `cle_idempotence text unique`
- `termine_le timestamptz`
- Functions (security definer, executable by service role only, revoked from anon/authenticated):
  - `reclamer_job(p_worker text, p_types text[]) returns setof jobs`: one row, `FOR UPDATE SKIP LOCKED`, `statut = 'en_attente' and disponible_a <= now()`, sets `en_cours`, `verrouille_a = now()`, `verrouille_par`, `essais = essais + 1`.
  - `terminer_job(p_id bigint)`: `statut = 'termine'`, `termine_le = now()`.
  - `echouer_job(p_id bigint, p_erreur text)`: if `essais >= essais_max` then `statut = 'echoue'` else `statut = 'en_attente'`, `disponible_a = now() + (interval '30 seconds' * power(2, essais))`.
  - `liberer_jobs_bloques(p_timeout interval)`: any `en_cours` older than the timeout goes back to `en_attente`.
- RLS: no client access at all (admin reads through a view `jobs_admin` later).

### Storage

- Bucket `audio-tentatives` (private). Policy: authenticated users insert only at `{auth.uid()}/{uuid}.m4a`; no client select, update or delete; service role does everything. The worker deletes the object after `evaluations` is committed and sets `tentatives.statut = 'audio_supprime'` then `retour_disponible`.
- Bucket `audio-public` (private, served by signed URL). Phase 7 (Arena and duels), with `date_suppression` on the owning row.

### Scheduled jobs (pg_cron, Phase 0 definitions)

- every 30 min: insert job `balayer_audio` (idempotence key `balayer:` || date_trunc('hour', now())).
- every hour: insert job `purger_anonymes`.
- every 5 min: `select liberer_jobs_bloques(interval '15 minutes')`.

## Measures shape (`analyses.mesures`, version 1)

All numbers are computed deterministically by `packages/moteur` from PCM plus the timed transcript. Nulls are allowed when a measure cannot be computed (for example pitch on a silent take).

```json
{
  "version": 1,
  "duree_totale_s": 82.4,
  "duree_parole_s": 71.9,
  "temps_avant_demarrage_s": 1.8,
  "debit": {
    "mots_par_minute": 142,
    "stabilite": 0.12,
    "fenetres": [{ "debut_s": 0, "fin_s": 10, "mots_par_minute": 138 }]
  },
  "mots_bequilles": {
    "total": 4,
    "par_minute": 3.3,
    "par_type": { "du coup": 3, "euh": 1 },
    "occurrences": [{ "mot": "du coup", "debut_s": 12.4 }]
  },
  "silences": {
    "total": 6,
    "tenus": 2,
    "tenus_par_minute": 1.67,
    "hesitations": 1,
    "hesitations_par_minute": 0.83,
    "duree_moyenne_s": 0.9,
    "duree_max_s": 1.6,
    "positions": [{ "debut_s": 20.1, "duree_s": 1.2, "place": "fin_de_phrase" }]
  },
  "souffle": {
    "segments_sans_pause": [{ "debut_s": 0, "fin_s": 14.2, "mots": 31 }],
    "longueur_max_s": 14.2
  },
  "volume": {
    "moyen_db": -22.1,
    "ecart_type_db": 4.3,
    "chutes_fin_phrase": 3,
    "ratio_chutes": 0.4
  },
  "hauteur": {
    "f0_median_hz": 118,
    "f0_ecart_type_demi_tons": 2.1,
    "plage_demi_tons": 9.5,
    "ratio_voise": 0.71
  },
  "repetitions": {
    "total": 2,
    "reprises": 1,
    "par_minute": 1.67,
    "occurrences": [{ "texte": "je je", "debut_s": 33.0 }]
  },
  "phrases": {
    "nombre": 11,
    "longueur_moyenne_mots": 15.2,
    "longueur_max_mots": 31
  }
}
```

`stabilite` is the coefficient of variation of `mots_par_minute` across 10 s windows. `silences.tenus` counts pauses of at least 1.0 s; `silences.hesitations` counts those that sit in the middle of a sentence. `silences.tenus_par_minute`, `silences.hesitations_par_minute` and `repetitions.par_minute` divide by `duree_parole_s` like `mots_bequilles.par_minute`, so a grid judges a long take and a short one on the same scale; they are null when nothing was said, and on takes measured before 2026-10-11, when they were added. `place` is `debut`, `fin_de_phrase` or `milieu_de_phrase`, decided from transcript punctuation and pause length. `volume.chutes_fin_phrase` counts sentence endings where the last 400 ms are at least 6 dB below the sentence mean. Filler word list v1 (French): `euh`, `du coup`, `en fait`, `genre`, `voilà`, `donc`, `bah`, `ben`, `hein`, `tu vois`, `en gros`, `enfin`; Rebecca edits it in Phase 6.

## Phase 1 additions (migration `0002_socle_phase1`)

### reponses_accueil

The three onboarding answers (cahier chapter 3: context, what to improve first, what blocks the most; answered by touch, never typed). One row per user, anonymous users included since the diagnostic needs it. Codes are fixed here; the French labels live in `@leq/domaine` and in the app's `fr.ts` (Rebecca may reword labels in Phase 6, never codes).

- `utilisateur_id uuid pk references profils(id) on delete cascade`
- `contexte text not null check (contexte in ('travail','etudes','public','quotidien'))`
- `blocage text not null check (blocage in ('trac','mots','regard','notes'))`
- `objectif text not null check (objectif in ('stress','clarte','rythme','presence'))`
- RLS: user selects, inserts and updates own row; admin selects all; no client delete (cascade only).

Question order in the app follows the mockup: contexte (1 of 3), blocage (2 of 3), objectif (3 of 3). The optional region question of chapter 3 is asked later, in settings, when announcements exist (Phase 6).

### jetons_push

Expo push tokens, one row per device. Used for the transactional "Ton retour est prêt" notification (always on: it answers the person's own action) and, from Phase 5, for the four categories of chapter 12.

- `id uuid pk`
- `utilisateur_id uuid not null references profils(id) on delete cascade`
- `jeton text not null unique` (an `ExponentPushToken[...]`)
- `plateforme text not null check (plateforme in ('ios','android'))`
- `derniere_erreur text`
- `desactive_le timestamptz` (set by the worker when Expo answers `DeviceNotRegistered`; the row is kept so a re-registration reactivates it)
- Index on `utilisateur_id`.
- RLS: user selects, inserts, updates and deletes own rows (upsert on `jeton`); service role writes `desactive_le`.

### profils, added columns

- `notif_rappel boolean not null default true`, `notif_serie boolean not null default true`, `notif_social boolean not null default true`, `notif_annonces boolean not null default true`: the four independent switches of chapter 12, stored now, used from Phase 5.
- `heure_rappel time not null default '21:30'`: the daily reminder time the person chooses (local notification, timezone from the phone).
- `suppression_demandee_le timestamptz`: set by the RPC below; protected like `role` (only a privileged connection may change it).

### demander_suppression_compte()

`security definer`, executable by `authenticated` (anonymous included). For `auth.uid()`: sets `profils.suppression_demandee_le = now()` and inserts a `supprimer_compte` job with `cle_idempotence = 'supprimer:' || uid` (`on conflict do nothing`). The worker then removes the storage objects and the auth user (cascade removes every row). The phone signs out and wipes its queue and caches right after the call.

### Realtime

`tentatives` is added to the `supabase_realtime` publication so the phone can follow its own rows (RLS applies): the feedback screen refreshes itself when `statut` reaches `retour_disponible`. Polling every 15 s is the fallback.

### Push message

Sent by the worker right after `retour_disponible`, to every active token of the user: title "Ton retour est prêt", body "Ta prise a été analysée. Ouvre LEQ pour lire ce que Bulle a entendu.", data `{ "tentative_id": "<uuid>" }`. One attempt, errors logged on the token row, never retried in a loop.

### demandes_export (migration `0003_demandes_export`)

Screen G3 "Recevoir une copie de mes données" files a request; Rebecca answers by hand while volume is low (chapter 2). The Phase 6 admin inbox lists open requests.

- `id uuid pk`, `utilisateur_id uuid not null references profils(id) on delete cascade`, `email text` (the address at the time of the request), `traitee_le timestamptz`, `traitee_par uuid references profils(id)`.
- RLS: a non-anonymous user inserts for themselves and reads their own; admin reads and updates all.

## Phase 4 additions (migration `0004_parcours`)

The path (cahier chapter 4): acts and steps, three challenge formats, per-step thresholds, the daily rhythm by offer, remediation after two failures. The generator is not part of this migration; a static path built from the banks stands in until its rules exist.

### modeles_actes

The acts of the path, in order. Seeded from the mockup, editable by Rebecca.

- `ordre integer pk`, `titre text not null`, `sous_titre text` (the "contrée" name shown on the map), `objectif text` (the goal stated up front; set, the act is a long-form arc: the app shows the goal before the first step and, on the closing screen, reads the way from the first validated take to the last: rate, fillers, score), `cree_le`, `modifie_le`.
- RLS: authenticated read; admin write.

### defis

The challenge bank. Every step of a path points at one défi.

- `id uuid pk`, `cle text not null unique` (slug), `ordre_acte integer not null references modeles_actes(ordre)`, `ordre integer not null` (position in the act; `unique (ordre_acte, ordre)`)
- `format text not null check (format in ('standard','texte','long','jeu'))` (`jeu` since 2026-10-11)
- `titre text not null` (short, on the card), `consigne text not null` (Rebecca's words, quoted as such), `focus text` ("tes silences": what the feedback looks at), `plan jsonb not null default '[]'` (the three supports of a brief, `[{ "titre": string, "detail": string }]`)
- `texte_a_lire text`, `duree_lecture_s integer` (format texte), `duree_preparation_s integer` (format long)
- `duree_max_s integer not null`, `points integer not null`, `competence text not null` (the skill code the step introduces), `seuil_reussite numeric(5,2) not null` (the score of the grid that validates the step; rises along the path)
- `provisoire boolean not null default true` (content from the mockup, awaiting Rebecca; the admin turns it off), `actif boolean not null default true`
- `obligatoire boolean not null default true` (for everyone; false: the défi enters a path only when a path rule brings it in. Migration `20261010000000_les_regles_du_parcours`)
- `jeu jsonb` (2026-10-11, migration `20261011130000_les_jeux`): the game of a défi of format `jeu`, `JeuSchema` in `@leq/domaine` (`packages/domaine/src/jeux.ts`), null for every other format (`check ((format = 'jeu') = (jeu is not null))`). Five mechanics, each `{version: 1, mecanique, ...content}`: `mots_tombants` {bons[], pieges[], vies, duree_s, min_attrapes}, `phrase_a_trou` {questions[{phrase with ___, choix[2..4], bonne, explication}], min_bonnes, secondes_par_question}, `bon_ordre` {situation, morceaux[{role, texte}] in the right order, max_erreurs}, played by tapping; `sans_euh` {sujets[], duree_s, vies} and `mots_imposes` {series[{sujet, mots[3]}], duree_s}, played out loud. A game's `seuil_reussite` is 0 and unused: it is won on its own rule. Six provisional games are seeded by the migration, interleaved in acts I and II.
- **Games reach a path only with the flag `jeux` on** (`drapeaux`, off by default): a build that predates them cannot read a défi of format `jeu`, so the flag goes on once the build that plays them is installed.
- RLS: authenticated read where `actif`; admin read and write everything.

### regles_parcours

Rebecca's path rules (cahier chapter 4), written in the admin (`/parcours`). A rule reads one onboarding answer or one diagnostic measure and brings one défi into the path, or brings it in and puts it first in its act.

- `id uuid pk`, `defi_id uuid not null references defis(id) on delete cascade`
- `source text not null check (source in ('reponse','mesure'))`
- answer rule: `question text check (question in ('contexte','blocage','objectif'))`, `valeur text` (one of the codes of `reponses_accueil` for that question, checked)
- measure rule: `mesure text` (one of `debit.mots_par_minute`, `debit.stabilite`, `mots_bequilles.par_minute`, `silences.tenus`, `volume.ratio_chutes`, `hauteur.plage_demi_tons`, `repetitions.total`, `phrases.longueur_moyenne_mots`, `temps_avant_demarrage_s`; a path into `analyses.mesures`), `comparaison text check (comparaison in ('au_dessus','en_dessous'))`, `seuil numeric`
- `effet text not null check (effet in ('inclure','avancer'))`, `actif boolean not null default true`, `cree_le`, `modifie_le`
- Checks: an answer rule carries no measure field and the reverse.
- RLS: admin only.

### exercices

Remediation bank (screen X5): a shorter exercise proposed after two failures on a step, matched by `competence`. `competence` is the French word Rebecca reads (« Débit », « Présence »), the same column on `defis`; the admin picks it from the values already in use, and the match is an exact equality (since `20261011120000_les_competences_en_francais`). `cle` is never shown: the admin derives it from the title at creation.

- `id uuid pk`, `cle text not null unique`, `titre text not null`, `consigne text not null`, `duree_s integer not null`, `competence text not null`, `provisoire boolean not null default true`, `actif boolean not null default true`.
- RLS: authenticated read where `actif`; admin write.

### parcours, actes, etapes

One path per person, built once (`obtenir_parcours()`). **The part not yet walked follows the bank (2026-10-11)**: `completer_parcours(parcours, reponses, mesures)`, called by `obtenir_parcours()` on every existing path, adds each défi the composition now gives the person and the path does not hold, in its act unless the act is crossed, after the steps that precede it in the bank and never before the step the person is on; the global order is rebuilt. Steps validated or available never move, and nothing is removed. Before, a path was never touched after it was built, so a défi Rebecca added, and the games, reached nobody already on the path. Since `20261010000000_les_regles_du_parcours` new paths are `source = 'genere'`, composed from the rules; `version_regles` holds `{"regles": [rule ids that fired], "diagnostic": bool}`. Paths built before stay `statique`.

- `parcours`: `id uuid pk`, `utilisateur_id uuid not null unique references profils(id) on delete cascade`, `source text not null check (source in ('statique','genere'))`, `version_regles text`, `genere_le timestamptz not null default now()`.
- `actes`: `id uuid pk`, `parcours_id uuid not null references parcours(id) on delete cascade`, `ordre integer not null`, `titre text not null`, `sous_titre text`, `statut text not null check (statut in ('a_venir','en_cours','traverse'))`, `traverse_le timestamptz`, `unique (parcours_id, ordre)`.
- `etapes`: `id uuid pk`, `parcours_id uuid not null references parcours(id) on delete cascade`, `acte_id uuid not null references actes(id) on delete cascade`, `ordre_global integer not null`, `ordre integer not null`, `defi_id uuid not null references defis(id)`, `seuil_reussite numeric(5,2) not null` (copied from the défi at creation, so a later edit of the bank does not move a person's threshold), `statut text not null check (statut in ('verrouillee','disponible','validee'))`, `nombre_echecs integer not null default 0`, `rattrapage_propose boolean not null default false`, `validee_le timestamptz`, `tentative_validante_id uuid references tentatives(id)`, `unique (parcours_id, ordre_global)`.
- `tentatives.etape_id` now references `etapes(id)`; a step attempt is `type = 'etape'` with its `etape_id`. Anonymous users may create a path and step attempts too (the mockup's "Plus tard" leads to the daily challenge); the purge removes everything.
- RLS: the person reads own rows; no client write on any of the three (functions only).

### abonnements

The offer a person is on, one row per source: a plan Rebecca offers (`manuel`) and the store subscription (`revenuecat`, written by the server from RevenueCat since 2026-12-23, ADR-013), side by side. No row in force means the first active tier, Gratuit.

- `utilisateur_id uuid references profils(id) on delete cascade`, `formule text not null references formules(cle) on update cascade`, `source text not null check (source in ('manuel','revenuecat'))`, `actif_jusqu_a timestamptz` (null: no end), `cree_le`, `modifie_le`; primary key `(utilisateur_id, source)` since `20261124100000_offrir_formule` (the person alone before, so an offer and a store subscription would have overwritten each other).
- `formule_de(uid) returns text`: the best tier in force among the person's rows (the highest active `formules.ordre` whose `actif_jusqu_a` is null or ahead), else the first active tier by `ordre`. Every right the phone reads goes through it, directly or via `droits_formule`, so an offer reaches the phone with no change there.
- `offrir_formule(p_utilisateur uuid, p_formule text, p_jusqu_a timestamptz) returns void` (security definer, admin only, execute to authenticated only): writes the person's `manuel` row, replacing the offer they had. Refused: an unknown or inactive tier (`formule_inconnue`), the first active tier (`formule_gratuite`), an end already past (`fin_passee`), a person without a profile (`personne_inconnue`), all `22023`. The admin sends the end of the day so many months ahead (« jusqu'au 12 mars 2027 » includes the 12th).
- `retirer_formule_offerte(p_utilisateur uuid) returns void` (same rights): deletes the `manuel` row; a store subscription stays.
- RLS: the person reads own rows, the admin reads every row (Les utilisateurs shows each offer from it); no client writes the table, the two functions above and the service role do.
- The `revenuecat` row (ADR-013): the server re-reads the person's active entitlements from RevenueCat (`apps/serveur/src/abonnements`) after a purchase or a restore (`POST /abonnement/synchroniser`, the person's token) and on every webhook (`POST /revenuecat/webhook`), and writes the tier whose `produit_store` matches with `actif_jusqu_a` = the end of the paid period (null for no end). Nothing active ends the row at `now()`; it is never deleted, and the `manuel` row is never touched.

### paiements

The money side, apart from the tier (ADR-009: a ledger, not a counter). One row per payment event the stores report, kept even when the account goes.

- `id`, `utilisateur_id` (references profils, `on delete set null`), `formule` (references formules), `produit_store`, `magasin` (apple, google, autre), `type` (achat, renouvellement, remboursement, essai), `montant numeric(10,2)` (what the person paid, in `devise`; a refund is negative), `montant_net numeric(10,2)` (what reaches LEQ after the store's share, when the store says it), `paye_le`, `source` (revenuecat, manuel), `evenement_id` (unique: a webhook retried twice writes one row), `cree_le`.
- RLS: the admin reads; no client writes. The RevenueCat webhook (server, ADR-013) is the writer, for the production store only: a sandbox purchase (TestFlight, App Review) grants the tier and writes no money. `achat` and `essai` come from `INITIAL_PURCHASE` (`essai` at 0 when the period is a trial), `renouvellement` from `RENEWAL`, `remboursement` from a `CANCELLATION` made by Apple's support. `source = 'manuel'` is for a row written by hand from the SQL editor.
- `resume_abonnements()` (admin only, one round trip): who is on a paid tier today (`actifs.total`, `actifs.par_formule`, store subscriptions only and each person once since `20261124100000`: an offered plan brings no money and shows on Les utilisateurs), the last twelve months (`mois[]`: new paid subscribers by `abonnements.cree_le`, payments, refunds, `montants` and `net` by currency), and the last fifty payments with the first name of who paid.

### Functions

- `supprimer_modele_acte(p_ordre integer) returns void` (security definer, admin only): deletes an act of the bank that no défi points at (refused otherwise, `acte_non_vide`). Nothing is renumbered: `modeles_actes.ordre` is the act's identity, matched to each path's `actes.ordre`. An empty copy in a path goes with it; a copy holding steps stays. Screens number acts by their place, never by `ordre`.
- `obtenir_parcours() returns uuid` (security definer, authenticated): returns the caller's path id, building it on first call from `modeles_actes` and `composer_parcours(reponses_accueil, latest diagnostic mesures)`: every act in order, the first act with steps `en_cours`, its first step `disponible`, everything else locked or `a_venir`. An act with no défi is `a_venir` with no step. One rebuild only: a `genere` path built without the diagnostic is rebuilt once the diagnostic is analysed, if no attempt points at its steps and none is validated.
- `composer_parcours(p_reponses jsonb, p_mesures jsonb) returns table (ordre_acte, defi_id, rang, regles uuid[])` (security definer, no client grant): the active défis (games only while the flag `jeux` is on) that are `obligatoire` or brought in by a matching active rule; inside an act, the ones a rule puts first (`avancer`), then bank order. An act the rules leave empty while it has active défis gets all of them. A measure missing from the diagnostic never matches.
- `apercu_parcours(p_contexte, p_blocage, p_objectif, p_mesures jsonb) returns table (ordre_acte, titre_acte, defi_id, titre, rang, obligatoire, regles)` (admin only): the path these answers would give, through the same composition.
- `etape_du_jour() returns table(...)` (security definer, authenticated): the caller's first `disponible` step joined with its défi and act, plus the rhythm: `etapes_validees_aujourdhui`, `essais_aujourdhui` (step attempts recorded today in the person's timezone, `profils.fuseau_horaire`, default `Europe/Paris`), `limite_etapes` and `limite_essais` (configuration `etapes_par_jour_gratuit` or `etapes_par_jour_complet`, `essais_max_etape_par_jour`; 0 means no limit), `peut_enregistrer`, `raison` in (`ok`, `limite_jour`, `limite_essais`, `aucune_etape`, `parcours_termine`).
- `appliquer_resultat(p_tentative_id uuid) returns text` (security definer, service role only): for a `type = 'etape'` attempt with an evaluation whose `note_totale` is not null: at or above the step's `seuil_reussite` the step becomes `validee` (with `validee_le`, `tentative_validante_id`), the next step `disponible`, the act `traverse` when it was its last step and the next act `en_cours`; below, `nombre_echecs + 1` and `rattrapage_propose = true` from the second failure. **A step of format `jeu` (2026-10-11)** is validated on `tentatives.jeu.resultat.reussi`, not the grid: no result yet is `non_evaluee`, a lost game counts a failure and never proposes the exercise (a game is played again). Writes `tentatives.resultat`. Returns `null` only when nothing applies (not a step, already validated).

  **A take nothing could score is `non_evaluee`, never silence.** It used to return `null` and write nothing when the evaluation had no total, so the step stayed available for ever: on a project where no grid is published, which is every project until Rebecca's exists, a person recorded their challenge of the day and the path did not move. It is not counted as a failure either, since nothing was measured against anything. What such a take does to the step is her call (chapter 4), so it is the setting `validation_sans_grille`, **off by default**: on, recording the challenge validates the step, which is what lets the path be walked before the grid exists. `activer-essai.mjs` turns it on with the other walkthrough values and `--eteindre` puts it back. History is never rescored, so a take already written `non_evaluee` stays that way once a grid arrives; the next take is scored.

- `echanger_ordre_defis(p_a uuid, p_b uuid)` (security definer, admin only, migration `0005_echanger_ordre_defis`): swaps the `ordre` of two défis of the same act atomically. `defis (ordre_acte, ordre)` is unique and PostgreSQL checks uniqueness row by row, so a single UPDATE cannot swap; the function parks one row on a negative order first. Used by the admin's arrows.

## Phase 4 corrections (migrations `0005_correctifs_parcours`, `0007_grilles_anonymes`)

Found by the review of the Phase 4 code against the schema, on 2026-09-06.

- `tentatives_insert_propre` accepts `type in ('diagnostic', 'etape')` from an anonymous person: the path is open before the account (ADR-004 only closes the Arena, duels, shop and debate).
- `defis_select` also returns a défi referenced by one of the caller's own steps, so a défi Rebecca deactivates keeps its title on the map of the people whose path already holds it.
- `grilles_select` and `criteres_grille_select` no longer exclude anonymous people from a published grid: its criteria are Rebecca's public wording, shown on the feedback of a step.
- `etapes.ordre` is a dense rank inside the act (1..n) assigned by `obtenir_parcours`, not the bank position; `defis.ordre` has `check (ordre > 0)`; `echanger_ordre_defis` parks a row on the first free order of the act instead of a negative one.

## Phase 5 additions (migration `0006_serie_points`)

The streak, the points and the shop (cahier chapters 6 and 7), as ledgers, never as counters (ADR-009). Nothing here stores a total: the balance is a sum, the streak is a replay.

### mouvements_points

- `id uuid pk`, `utilisateur_id uuid fk profils on delete cascade`, `montant integer not null <> 0`, `motif text in (defi_valide, vote, podium_arene, echange, remboursement, ajustement, ville)`, `reference text`, `cree_le`; `unique (motif, reference)` makes every credit idempotent (the attempt id for a défi, the exchange id for a spend or a refund, `sujet:utilisateur` for a place on a podium, so a rotation that runs twice pays once).
- Written only by security definer functions (`appliquer_resultat` credits `defis.points` on validation; `echanger_recompense` debits; `traiter_echange` refunds). RLS: own rows or admin, read only.

### recuperations_serie

- `id`, `utilisateur_id`, `jour_couvert date`, `cree_le`; `unique (utilisateur_id, jour_couvert)`.
- One row per recovery the person activated (G3 "Protéger ma série"). RLS: own rows or admin, read only.

### recompenses

- `id`, `cle unique`, `ordre`, `type in (contenu, reduction, atelier, distinction)`, `titre`, `sous_titre`, `description`, `cout_points integer > 0 nullable`, `plafond_par_mois integer > 0 nullable` (the quantity cap of chapter 7 for what costs Rebecca real money), `echangeable boolean` (false for a distinction such as the hour with Rebecca), `provisoire`, `actif`, timestamps. Check: an exchangeable reward has a cost.
- Seeded from the mockup (D2), all `provisoire`. RLS: authenticated read active rows, admin everything.

### echanges_recompenses

- `id`, `utilisateur_id`, `recompense_id`, `cout_points` (snapshot), `statut in (a_traiter, honore, annule)`, `note`, `cree_le`, `traite_le`.
- Created only by `echanger_recompense()`; Rebecca honours or cancels in the admin. RLS: own rows or admin, read only.

### Functions

- `jour_local(timestamptz, text) returns date`: the calendar day in the given IANA zone, Europe/Paris when the zone is missing or invalid. `fuseau_de(uuid)`: the person's zone, Europe/Paris by default.
- `calculer_serie(uid, aujourdhui) returns jsonb` (internal) and `ma_serie()` (authenticated): replays the distinct local days with a `tentatives` row (any state: recording is what counts, chapter 6; since 2026-10-11 a game played by tapping is a `tentatives` row too, so the day's game keeps the streak) plus the covered days. Answers `courante` (the run ending on the last active day, alive while that day is today or yesterday), `record` (longest run ever), `semaines_gagnees` (`courante / 7`), `derniere_journee`, `validee_aujourdhui`, `semaine` (seven `{jour, actif}` ending today), `recuperation {par_mois, utilisees_ce_mois, restantes, jour_reparable, jour_a_couvrir}`. `jour_reparable` is yesterday when yesterday has no take and the day before has one, whether or not the person already recorded today (one recovery repairs exactly one missed day; after it the replay yields one continuous run); `jour_a_couvrir` is the same day when a recovery is left this month, else null. `fuseau_de()` falls back to the zone of the person's most recent take, then Europe/Paris (migration `0009_correctifs_phase5`); `appliquer_resultat` returns the stored result when the attempt already has one, so a replayed pipeline never counts a second failure; re-opening a cancelled exchange writes a compensating `ajustement` movement under the person's points lock instead of deleting the refund.
- `activer_recuperation(uid, aujourdhui)` (internal) and `activer_recuperation_serie()` (authenticated): inserts the covered day, or raises `P0001` with message `quota_epuise` or `rien_a_couvrir`.
- `solde_points(uid)`, `points_de(uid)` (internal) and `mes_points()` (authenticated): `{solde, cumul, cette_semaine, formule}`.
- `mes_recompenses()` (authenticated): `{points, recompenses[...] with restantes_ce_mois and mes_echanges, echanges[...]}`. The shop's month is Europe/Paris (Rebecca's).
- `echanger_recompense(recompense uuid) returns uuid` (authenticated, not anonymous): under an advisory lock per person and per capped reward, checks active, exchangeable, balance, cap; inserts the exchange and the debit in one transaction. Raises `P0001` with `points_insuffisants`, `plafond_atteint`, `recompense_indisponible`, `recompense_non_echangeable`; `42501` with `compte_requis` for an anonymous person.
- `traiter_echange(echange uuid, statut text, note text)` (admin): `honore` or `annule`; cancelling refunds through a `remboursement` movement keyed by the exchange id.
- `comptes_admin(ids uuid[])` (admin, migration `20261114113000_comptes_pour_l_admin`): for each of these people, `id`, `email` and `anonyme` (an account the app made before the person signed up), read from `auth.users`. Les échanges shows the address Rebecca writes to (the app tells the person « Rebecca te contacte pour la suite, à l'adresse de ton compte »), Les utilisateurs shows it under the first name. The admin works without it until it is pushed: `PGRST202` reads as no address.
- `resume_progres_de(uid, aujourdhui)` (internal) and `resume_progres()` (authenticated): `{serie, points, mois {prises, duree_parole_s, defis_releves, parties, scenes_gagnees}, ensemble {prises, parties, debats}, premiere, derniere, debit_recent {valeur, quand}, bequilles_semaines[]}` for D1 and D1b. `premiere` and `derniere` are the first and last analysed takes (`debit`, `bequilles_par_minute`, `silences_tenus`); `bequilles_semaines` sums `mots_bequilles.par_type` per ISO week over the last six weeks. Since `20261112020000_mon_journal`, La Ville and the face-à-face count: `mois.duree_parole_s` is the speaking time of the month's takes, spoken scenes and debates; `mois.parties` the scenes played this month (cut ones excepted) and `mois.scenes_gagnees` the distinct scenes won; `ensemble` what the person has ever done (analysed takes, scenes played, debates spoken in), which decides the first-day screen X1; `debit_recent` the most recent pace, from an analysed take or a spoken scene, null without one.

## Phase 6 additions (migration `0008_admin_phase6`)

Rebecca's space, completed (cahier chapters 8 and 12): workshops and announcements, suspension. The cap and the region filter of announcements live in the database, not in the admin's interface (plan, decision 11).

### ateliers

- `id`, `titre`, `sous_titre`, `description`, `lieu text not null` (the city, or "En ligne"), `en_ligne boolean` (concerns everyone, whatever the region), `region text` (a code of the fixed list, null when online), `date_debut timestamptz`, `places integer > 0 nullable`, `lien text` (booking outside the app), `recompense_id fk recompenses on delete set null` (the reward that gives a place), `publie boolean`, `cree_par`, timestamps.
- RLS: authenticated read published rows, admin everything.
- Since 2026-11-14 the admin no longer asks `region` (it filtered announcements, which go to everyone since 2026-10-10) nor `sous_titre` (the app shows it nowhere); both keep what they hold. An online workshop is saved with `lieu` « En ligne » when the field is left empty, the words the app shows in its place.

### annonces

- `id`, `titre`, `corps`, `atelier_id fk ateliers nullable`, `regions text[]` (null = everyone), `envoyee_le`, `destinataires`, `envoyes`, `echecs` (written back by the worker), `retiree_le` (null while it stands), `cree_par`, `cree_le`.
- Created only by `publier_annonce()`; RLS: authenticated read of the ones that stand (B1b lists them), the admin reads all; nobody inserts directly.
- `retirer_annonce(annonce uuid)` (admin, `20261223100000`): marks it withdrawn. The app no longer sees it, the send job skips it if it has not run, and `annonces_du_mois()` still counts it, so withdrawing never lifts the monthly cap.

### suspensions

- `id`, `utilisateur_id`, `motif text not null`, `cree_par`, `cree_le`, `levee_le`, `levee_par`. Append-only log; RLS: own rows or admin.

### Functions

- `est_suspendu()` (authenticated): whether the caller's profile carries `suspendu_le`.
- `suspendre_compte(uid, motif)` and `reactiver_compte(uid)` (admin): set or clear `profils.suspendu_le` (the protection trigger lets the security definer through) and write the log. An admin account is never suspended here; a reason is required.
- A suspended person can no longer insert attempts (`tentatives_insert_propre`) nor exchange points (`echanger_recompense` raises `42501 compte_suspendu`). Reading stays open so the phone can show one screen saying so.
- `annonces_du_mois()` (authenticated): announcements sent this month (Europe/Paris).
- `copie_donnees(uid uuid) returns jsonb` (admin, migration `20261114114000_la_copie_des_donnees_dans_l_admin`): the copy of one person's data that answers a `demandes_export` row, downloaded from Les demandes de données. The sections of `supabase/tests/exporter-donnees.mjs`, query for query, plus `parties_ville` and `paiements`, and since `20261127120000_la_copie_avec_le_quartier` `blocages` (the blocks the person made, dates only) and `signalements_ecrits` (the reports they wrote, without the person reported; reports about them stay out); `personne` carries the address and the account dates. The sentences at the top of the file the person receives are the admin's (`fr.exports.copie`).
- `publier_annonce(titre, corps, atelier uuid, regions text[]) returns uuid` (admin): under an advisory lock, refuses with `P0001 plafond_annonces_atteint` when the month's count reaches `plafond_annonces_par_mois`; an empty region list means everyone; inserts the announcement and queues one `envoyer_annonce` job (`cle_idempotence 'annonce:' || id`).
- Job `envoyer_annonce` `{annonce_id}` (worker): one push per active token of everyone who keeps `notif_annonces` on and is not suspended, whatever their region (Roch, 2026-10-10: a person may travel, have family there or plan to go; the old filter sent the first announcement to nobody). `annonces.regions` is no longer read and the admin no longer offers it; tokens marked as for the feedback push; `destinataires`, `envoyes` and `echecs` written back. The notification's title and body are Rebecca's words; its data carries `annonce_id`, which opens B1b. Since 2026-11-14 the admin sends `atelier_id` null and `regions` empty: the app opens « Avec Rebecca » on any announcement and never read the workshop, so the field that promised to open the workshop's sheet is gone.

### configuration, added key

- `mots_bequilles` (json, the v1 list): the filler words the analysis looks for. The worker reads it at each analysis and falls back to the contract's list when the value is missing or invalid.

### Scheduled jobs added in Phase 7

- `leq_roter_sujet_arene` (`5 * * * *`): inserts `roter_sujet_arene`; the function itself does nothing before the week is over.
- `leq_fermer_duels` (`*/15 * * * *`): inserts `fermer_duels`; the worker closes a duel once both have spoken and expires it at the deadline.
- `leq_supprimer_audio_public` (`*/30 * * * *`): inserts `supprimer_audio_public`; the worker deletes the objects of `prises_publiques` whose `date_suppression` has passed and stamps `audio_supprime_le`.
- Job `envoyer_resultat_arene` `{sujet_id}` (worker): queued by the rotation handler when a week closes, never by pg_cron. One push per active token of the people who published a take on that week, keep `notif_social` on and are not suspended. Claimed with `reserver_resultat_arene()` before the first push leaves. Its data carries `sujet_id`, which opens that week's podium (C8).
- Job `notifier_moderation` `{prise_id, evenement}` (worker, 2026-09-17): queued by `publier_prise()` on a flag and by `moderer_prise()` on every decision. Pushes the person with the message of the event (always on: it answers their own gesture), and on `signalee` every admin's active tokens (`auth.users.raw_app_meta_data.role = 'admin'`). Its data carries `prise_id`, which opens the Arena tab.
- Job `notifier_duel` `{duel_id, evenement, acteur_id?}` (worker, 2026-09-18): queued by `rejoindre_duel()`, `publier_prise()` and `cloturer_duel()`. The inviter hears `rejoint`, the side that has not spoken hears `repondu`, both hear `verdict` and `expire`; the actor of a gesture is never told about it. A push per active token of a person who keeps `notif_social` on (chapter 12, social events); its data carries `duel_id`, which opens the duel. An invitee who answered by the link (anonymous, `invite_email` set) gets an e-mail at the end of the duel with the outcome in words and the link, through the worker's SMTP (`SMTP_*` secrets, the Gmail app password of the sign-in codes); without SMTP the job logs it and carries on.

## Phase 8 additions (migrations `0015_face_a_face`, `0016_correctifs_face_a_face`)

The debate against Rétor, cahier chapter 10, shipped off behind the `face_a_face` flag. Four rules of that chapter live here and not in the interface.

### theses

- `id`, `cle unique`, `texte`, `ton_suggere` (ferme, provocateur, academique, bienveillant), `ordre unique`, `actif`, `provisoire`, timestamps.
- The bank prepared in advance and fed from Rebecca's space. Offered first, because most people asked to invent a debate subject freeze or pick something they cannot defend, and the session is lost before it starts. RLS: authenticated read the active ones, admin writes.
- `theses_proposees(n)` answers the first `n` active theses, in order.

### formules

- `cle` (pk), `nom`, `ordre`, `etapes_par_jour` (0: sans limite), `scenes_parlees_par_jour` (0: sans limite), `debats_par_mois` (0: la formule n'en donne aucun), `duree_debat_s`, `acces_communaute`, `produit_store`, `actif`, timestamps.
- **Les scènes à voix haute par jour** (2026-11-14, Roch agreed): with La Ville the défis left the app, and every tier gave the whole city, so Gratuit and Complet differed only by the face-à-face. A tier now sets how many scenes of La Ville it gives a day played aloud: Gratuit 3, Complet 0 (no limit). A scene played without speaking never counts, and a spoken scene is the only one that costs (the judge of phrases, the written retour). A scene counts when it ends (its row of `parties`, `parlee`), so the one under way always plays to its end. `scenes_parlees_du_jour(uid)` (service role only) counts the spoken plays of the person's local day; `ma_ville().voix_haute` gives the phone `{par_jour, jouees}`, which stops the next scene before it starts, and the server refuses `/ville/phrase` and `/ville/replique` (`403 voix_haute`) by the same count. While the plan limits are lifted for testing (`activer-essai.mjs`), Gratuit's value is 0 like the rest; `--eteindre` puts it at 3.
- **Une troisième formule est un réglage, pas une version** (decision of 12 September 2026). Two tiers used to be written into a check constraint and their rights into configuration keys named one per tier (`etapes_par_jour_gratuit`, `quota_face_a_face_complet`, `duree_face_a_face_gratuit_s`), so adding one meant a migration, code and a release. `etape_du_jour()`, `quota_debats()` and `ouvrir_debat()` read the row of the person's tier, and `formule_de()` answers whatever tier their subscription names, falling back to the first active one by `ordre`.
- **L'accès à la communauté est une case sur une formule**, never a tier of its own: Rebecca's Discord community is sold inside a tier, and someone who takes one-to-one coaching with her gets everything.
- Prices are not here. They live in App Store Connect and Play Console. `produit_store` is the lookup key of the RevenueCat entitlement that grants the tier (`complet` on Complet since `20261223110000`, ADR-013); a tier with none is not sold. The products behind it (`leq_complet_mensuel`, `leq_complet_annuel`) are attached to that entitlement in RevenueCat, so a new product or price never touches the database.
- RLS: everyone reads the tiers, the admin writes them. `abonnements.formule` is a foreign key on `formules.cle`, on update cascade, so renaming a key carries the subscriptions with it.

### debats

- `id`, `utilisateur_id`, `these_id` (nullable), `these_texte`, `origine_these` (banque, personnelle), `ton_adversaire`, `duree_max_s`, `statut` (ouverte, terminee, interrompue, abandonnee), `issue` (terminee, interrompue_par_nous, abandonnee), `secondes_parlees numeric`, `session_id` (the connection holding it), `commence_le`, `derniere_activite_le`, `termine_le`, timestamps.
- `debrief jsonb` (nullable): the note of E4, written by the `debriefer_debat` job from the transcript. Null until written. Two shapes (`DebriefSchema` in `@leq/domaine`). The first, until 2026-10-11: `{moments: string[], axe, provisoire}`. The second: `{bilan, verdict: {vainqueur: personne | retor | egalite, raison} | null, moments: string[], moments_cites: [{genre: force | a_reprendre, titre, tour, citation, explication}], axe, levier: {titre, conseil} | null, provisoire}`. `tour` is the `numero` of the quoted turn in `tours_debat`, and every quote is checked against it before it is written. The second shape still fills `moments` (each moment's explanation) and `axe` (the levier's advice), because a phone on a build that predates it reads only those. `verdict` is null when the person spoke fewer than two turns.
- `consommation jsonb` (nullable): what the providers consumed for the session, in their own units, written by the server at the close and completed by the debrief job. `{version: 1, transcription: {audio_entree_s, jetons_audio?, jetons_texte?}, retor: {jetons_entree, jetons_caches, jetons_sortie, appels}, voix: {caracteres, audio_s, appels}, debrief?: {same four as retor, modele}}`. No price is stored: prices change, and the cost of a session is read at query time against the day's rates. Null on a session the server never closed itself, which is the honest value: nothing is invented.
- **This table is the quota ledger** (ADR-009): one row per session carrying its own outcome, and the month is counted by replaying them. `quota_debats()` counts the sessions of the current month, in the person's own zone, in which the person spoke (a `tours_debat` row with `locuteur = 'utilisateur'`) and whose `issue` is not `interrompue_par_nous`, open or closed alike (migration 20260918000000). A session in which nobody said a word costs nothing whatever closed it: on 2026-09-17 a debate whose audio never started stayed open with no turn, the chooser read one session left, and each tap closed it as abandoned, counted it, refused for `quota_epuise` and rolled back, forever. A session we cut ourselves keeps its row and costs nothing, because charging a quota for our own outage is the shortest road to refund requests.
- `these_texte` is copied into the session, so editing the bank never rewrites a past debate.
- RLS: the owner reads their own sessions and nothing else. **The admin does not read a debate either**: it is practice, not public speech. No client policy writes a session or a turn at all; everything goes through the functions.
- `ouvrir_debat(these_id, these_texte, ton)`: checks the flag, an account, no suspension, the thesis, then refuses with `debat_en_cours` when a session is open and still fresh, then the quota. It never silently answers a session nobody asked for.
- `debat_a_reprendre()` answers the open session inside the `reprise_debat_minutes` window (E3b). `abandonner_debat()` closes it when the person chooses to start another.
- `cloturer_debat(debat, issue, session, consommation)` is service role only: the server decides whether a cut was ours, and hands over what the session consumed. A connection that no longer holds the debate closes nothing; a resumed session's last close carries the whole count.
- **One debate, one connection.** `prendre_session_debat(debat)` claims an open session and answers the identifier its writes must carry; the newest connection wins. Two sockets could hold the same debate (a phone reconnecting before the old socket was collected, or the app open twice), both wrote turn n+1, and the upsert let the loser replace the live turn while its close ended a session someone was still speaking into.
- **A cut is free only while it can still be resumed.** `fermer_debats_interrompus()` runs every ten minutes on pg_cron: past the `reprise_debat_minutes` window, a session nobody came back to becomes `abandonnee` and counts, unless nothing was ever said in it. Without it, killing the app instead of pressing « Terminer » gave a whole face-à-face for free.

### tours_debat

- `id`, `debat_id`, `numero`, `locuteur` (utilisateur, retor), `texte`, `duree_s`, `cree_le`, unique `(debat_id, numero)`.
- Written turn by turn as the debate happens, which is what makes a resume possible: a machine that dies mid-debate loses the connection, not the debate. **Text only, never audio**, so chapter 2 holds whole: the debrief reads the written transcript and nothing of the voice is ever stored.
- `enregistrer_tour(debat, numero, locuteur, texte, duree_s, session)` is service role only and idempotent by `(debat, numero)`: a turn rewritten by a retry replaces itself and adds only the difference in duration to `secondes_parlees`. Adding it twice would charge the person for our own retry. It raises `session_perdue` (55006) when the caller no longer holds the debate.
- `transcription_debat(debat)` answers the turns in order, to the owner or to the server.

### Configuration keys used

`quota_face_a_face_gratuit` (0: the face-à-face is a Complet entitlement, and the zero is a setting rather than a locked door), `quota_face_a_face_complet` (8), `duree_face_a_face_gratuit_s` (180), `duree_face_a_face_complet_s` (480), `reprise_debat_minutes` (30, which is also the delay after which an unresumed cut is counted), `silence_fin_tour_debat_ms` (2200).

**The voice of Rétor (2026-09-20, one voice since 2026-12-23).** `debats.voix_adversaire` holds
`homme` or `femme`. Builds before 74 let the person choose on the preparation screen; from build 74
the app sends no voice and `ouvrir_debat(p_voix)` stores `homme`, because Rétor is one man (ADR-015).
A value nobody knows falls back on `homme` rather than refusing a debate. The column keeps what the person asked for,
never the provider's own preset name, so changing voice or supplier is a line of code and no data
migration. It costs nothing: same model, same billing.

**Who holds the floor in a face-à-face (2026-09-19).** The server decides it, alone, and says so
on the wire (`a_toi`, `a_retor`, protocol version 2 in `packages/domaine/src/debatProtocole.ts`).
The turn ends when the person says it does, or after `silence_fin_tour_debat_ms` of silence, which
the server hears on the frames themselves rather than asking the transcription provider: that
provider ends a sentence at 700 ms, which is a breath and not the end of an argument, and after a
turn closed by the button it stops reporting speech at all. The silence is announced while it runs
(`parole`, with the milliseconds it has left) so the app draws the same countdown, and one word
takes the floor back.

## Phase 7 additions (migration `0010_arene`)

The Arena and duels of cahier chapter 11, shipped off: nothing is visible in the app until the `arene` and `duels` flags are on. The rules live here, not in the interface.

### sujets_arene

- `id`, `cle unique`, `texte`, `consigne`, `ordre unique`, `duree_max_s`, `actif_le`, `ferme_le`, `provisoire`, `actif`, `resultat_notifie_le`, `prevu_le`, `reprise_de` (2026-10-11: the subject this week reopens, null for a subject written for itself), `prix` (2026-10-11: what the first place of the week wins, 1 to 80 characters, null for a week without a prize), timestamps.
- **A week worth a prize (2026-10-11).** The app shows `prix` on the week's card and on its podium only when `configuration.reglement_concours` is written, with a link to the rules and the sentence App Store guideline 5.3 asks for (Apple neither organises nor sponsors the contest). Entry stays free: speaking needs an account, voting needs to have spoken. `gagnant_semaine_arene(sujet)` (admin) answers the first place with at least one vote, as for the podium points, with the first name and the e-mail Rebecca uses to hand over the prize, or null.
- One subject at a time for seven days, derived from the dates: `sujet_arene_actif()` returns the row whose `actif_le` has passed and whose `ferme_le` has not. RLS: authenticated read every subject that has been activated once (a closed week included, because its podium needs its wording), admin everything.
- `roter_sujet_arene()` answers `{ferme, actif}`: the week it just closed and the one now running, each null when there is none. The worker needs `ferme` to queue the podium notification.
- `resultat_notifie_le` is stamped by `reserver_resultat_arene(sujet)`, which answers true exactly once: a job retried after a crash mid-send never notifies the same week twice.
- `dernier_sujet_arene_clos()` answers the week that closed most recently, for the "voir le podium" entry of the Arena tab.

### prises_publiques

- `id`, `utilisateur_id`, `tentative_id unique`, `contexte` (arena or duel, checked against `sujet_id` and `duel_id`), `chemin_audio`, `statut` (publiee on send, signalee when the screening held it for Rebecca, retiree by her decision or the person's own), `retiree_par` (`personne` or `admin`, null while not withdrawn, 2026-09-18), `motif_retrait`, `votes_recus`, `date_suppression`, `audio_supprime_le`, timestamps. One take per person per duel; one take per person per week among the takes that stand (`prises_publiques_une_par_semaine_idx` ignores `retiree`, so a withdrawn passage leaves room for another).
- `retirer_ma_prise(prise)` (authenticated, 2026-09-18): the person withdraws their own Arena passage while the subject is open (`sujet_ferme` otherwise, `prise_introuvable` on anyone else's). Status `retiree`, `retiree_par = 'personne'`, audio marked for deletion. Having withdrawn, the person no longer counts as having spoken (`a_parle_sur()` ignores `retiree`) and may publish another passage. `moderer_prise()` writes `retiree_par = 'admin'`.
- Created only by `publier_prise()`: the deliberate gesture of chapter 11, on an attempt of type `arene` or `duel` that is already analysed, never by an anonymous or suspended account.
- `chemin_audio` here is `tentatives.chemin_audio_public`, the copy the worker keeps for the length of the contest: the private object is deleted as soon as the evaluation is committed (chapter 2), so it is null by the time anyone publishes. A take whose copy never arrived is refused with `analyse_incomplete` rather than published mute, because a silent card costs its owner the week: nobody votes for a voice they cannot hear.
- RLS: own takes always; a published take of the active subject only once the caller has spoken on it (`a_parle_sur()`); a duel take only to the two participants and only once the duel is closed; the admin sees everything, including what the screening held (`signalee`); the storage policy `audio_public_select` lets an admin play the audio of any public take, so Rebecca can listen before she decides.
- **Published on send (2026-09-17).** `publier_prise()` reads `analyses.moderation` of the attempt: `signalee` true holds the take as `signalee` and queues `notifier_moderation {prise_id, evenement: signalee}`; anything else, a verdict that says nothing or no verdict at all, is `publiee` at once, because an outage of the filter must not close the Arena.
- **Only an Arena passage is ever held (2026-09-18).** Chapter 11 asks the control to be « léger sur ce qui reste privé et strict sur ce qui devient public », and the free entries it names are the Arena's passages and the face-à-face thesis. A duel take is read by one person, the one who was challenged: it is screened for the record (the verdict stays on `analyses.moderation`, readable if the duel is ever reported) and never held. Holding one broke the duel for both sides, and nobody reviews a duel flag: Roch answered his duel and could not hear the other side, because the filter had held it and the storage policy refuses a take that is not `publiee`. The approval queue of Phase 7 (`en_moderation`) was never in the cahier, which asks for withdrawal after the fact and nothing more, and is gone.

### impressions, votes

- `impressions (votant_id, prise_id)` records what a voter has been shown, so `paire_a_voter()` can balance the sampling.
- `votes (votant_id, sujet_id, gagnante_id, perdante_id, paire)` with `unique (votant_id, paire)`: a pair is voted once. `paire` is the two identifiers sorted (`cle_paire()`).
- `paire_a_voter()` answers `parle_d_abord` until the caller has spoken, never their own takes, the least shown first, and records the two impressions; each take of a pair carries its `duree_s`. Every answer carries `ecoutees` and `plafond`, where the listening of the day stands against `prises_ecoutees_par_jour`, so the vote screen draws a real progress instead of numbering pairs against nothing. When no pair can be drawn it answers `rien_a_comparer` with `autres`, the number of other published passages (2026-09-18): the screen says « ton passage est le seul », « une seule autre voix, écoute-la dans le classement » or « tu as tout écouté » from that number, instead of « tu as tout écouté » to someone who had heard nothing. `voter()` refuses a vote on one's own take, a pair already voted and a pair from two subjects; it credits `points_par_vote` through the ledger, keyed by the vote id.
- **Six est une limite d'écoute, pas une limite de parole** (meeting of 12 September 2026). Anyone records on the week's subject: Rebecca's own words were « il ne faut pas qu'il y ait de la hiérarchie, liberté pour tous ». What she was solving was the listening, after imagining herself sitting through twelve takes on one question. So `paire_a_voter()` answers `assez_ecoute` once `prises_ecoutees_par_jour` (6) distinct takes have been offered to that person today, in their own zone. The ranking keeps counting votes and the pairs are still drawn from the whole pool, so a late take is heard as much as an early one.
- RLS: a person reads their own votes and impressions, nobody reads who voted for whom.

### duels

- `id`, `inviteur_id`, `invite_id`, `sujet`, `jeton unique` (32 hexadecimal characters, the invitation link of `apps/web`), `duree_max_s` (the cap of the caller's formula), `statut` (ouvert, clos, expire), `verdict` (inviteur, invite, egalite), `echeance`, `clos_le`, timestamps. `tentatives.duel_id` links an attempt to its duel.
- `invite_prenom`, `invite_email`: who answered by the link. `rejoindre_duel(jeton, prenom, email)` requires both from an anonymous caller and writes the first name to their profile, so the duel names them. Without it the inviter was told they had been answered by an account with no name, and nobody could reach whoever had spoken. A signed-in invitee passes neither: they already have a profile.
- `creer_duel(sujet)`, `lire_duel_par_jeton(jeton)` (readable by an anonymous principal: the invitee may not have the app, and never hears the inviter before recording; carries `inviteur_prenom` so the page says who is asking, and `inviteur_avatar` since 2026-12-07, the picture's path in the public `avatars` bucket, so the page opens on that person's face), `rejoindre_duel(jeton)`.
- `mes_duels()` (authenticated, 2026-09-18): the caller's duels as the screens read them, newest first. Each row: the duel, `role` (inviteur or invite), `jeton` for the inviter only (to share the link again), `adversaire {prenom, avatar}` (null until someone joins; the invitee's name is what they gave by the link or their profile's), and two sides `moi` and `lui` from `cote_duel()`: `a_parle`, `prise_id`, `chemin_audio` **exactly where `audio_public_select` would allow it** (their own while it exists, the other's once the duel is closed and that take is `publiee`), `retenue` (the take exists and nobody may play it: withdrawn, held, or its audio already deleted, so the screen says so instead of offering a control that fails), `duree_s`, and `mesures {mots_par_minute, bequilles, silences_tenus}` only once the duel is closed, so nobody reads the other's analysis before having spoken.
- `origine` (`lien` default, `quartier`; 2026-11-27, « Le quartier » below): a duel by link, or one opened from a house of La Ville by `defier_joueur()`. `mes_duels()` carries it, gives `jeton` only for a duel by link, and names the other side through `adversaire_duel()`: `adversaire {prenom, avatar, id, adresse}`, where a duel from a house follows the Arena's rule (first name and photo only under `publier_sous_prenom`) and adds the player's `id` and `adresse`; a duel by link keeps its names as before, with `id` and `adresse` null. `mon_journal()` and the duel pushes name the other side the same way (`nom_adversaire()`).
- **The second answer closes the duel on the spot** (2026-09-18): `publier_prise()` on a duel take calls `cloturer_duel()` itself when the other take is already there, instead of waiting up to fifteen minutes for `fermer_duels`, which stays as the fallback and the expiry clock.
- **Every event tells the other side**: `rejoindre_duel()` queues `notifier_duel {rejoint}` on the first join, `publier_prise()` queues `{repondu, acteur_id}` when the duel stays open, `cloturer_duel()` queues `{verdict}` or `{expire}`. Keys `duel:<evenement>:<id>[:<acteur>]`, so a retry never tells twice.
- **The two voices stay audible the length of a duel after the verdict**: `cloturer_duel()` sets `date_suppression` to `now() + duree_duel_heures` on a closed duel (an expired one still deletes at once). Before, the audio was marked for deletion at closing and gone within the half hour, before the inviter had opened the app.
- `cloturer_duel()` (service role): **who answered is a question about their take, never about its score.** With two published takes the higher grid total wins; when the grid cannot score both (no grid published, or one take scored before her grid was published and the other after), the higher `evaluations.note_modele` wins, both takes always compared on the same scale, never a grid total against an analysis score (2026-12-27); only when neither can separate them is the verdict `sans_verdict`; with one take only, and past the deadline, the duel expires. Either way both takes are marked for deletion. The verdict is rendered by the analysis and the app says so.
- `juge text` (2026-12-27, check `grille` or `analyse`): who decided the verdict, `grille` for both grid totals, `analyse` for the analysis' own scores; null while open, expired or `sans_verdict`. A verdict of the analysis is never presented as Rebecca's: no screen of the duel names her grid.
- Reading the grid total to decide presence meant that two people who had each spoken and each spent a take were told at the deadline that nobody had answered, which is what happens on a project where no grid is published yet. `sans_verdict` exists so that the app can say what really happened instead of inventing a winner or blaming a silence that was not there.

### classement_arene()

- Lines `{rang, prise_id, votes, moi, nom, pseudonyme, avatar, duree_s, chemin_audio, points}`. `nom` is the first name for a person who opted in, for the caller's own line (they know who they are), and **for the first three of a week that has closed**, whatever those three chose (2026-09-19: the votes are counted and the recordings are gone, so nothing chapter 11 protects is at stake, and a result nobody can be named in is not a result; the Réglages switch says it before the person speaks). « Anonyme N » otherwise (2026-09-18: it was « Voix N », and a vote was also « une voix », so the ranking read « Voix 2 · 2 voix »; the line says what it is, and its number is **the order of arrival**, `row_number() over (order by cree_le)`, not the rank, so a voice keeps its label when the votes move and a person can tell what they have already heard); `pseudonyme` says which; `avatar` is the picture's path only where the name is a real one. `chemin_audio` (2026-09-18) is the path in `audio-public` only where the caller may hear the passage: their own always, the others' once they have spoken on that subject (`a_parle_sur()`), never once the audio is deleted; `duree_s` is the take's length. `points` (2026-09-19) is what that place was paid when the week closed, read from `mouvements_points` at the key `sujet:utilisateur`, and 0 while the week is open or where nothing was paid; the podium shows it as « +100 pts » on the step. The phone draws a crown on the first place and a medal in silver and bronze on the next two, a play or stop control on every line it may hear, and « (toi) » after the caller's name.

### moderations

- `id`, `prise_id`, `decision` (publiee, retiree), `motif`, `decide_par`, `cree_le`. Written by `moderer_prise()` (admin), which also marks a withdrawn take for deletion. Every decision queues `notifier_moderation {prise_id, evenement: publiee | retiree}`, keyed by the decision row, so the person learns it. `lire_prise_a_relire(prise)` (admin) answers that take's transcript text, its screening verdict and the author's first name, and nothing else of anyone's analyses.

### roter_sujet_arene()

- Service role, called by the weekly job: closes the current subject once its `duree_sujet_arene_jours` are past, marks every take of that week for deletion (the ranking rows stay, chapter 2), and activates the next subject of the bank by `ordre` (a scheduled `prevu_le` whose day has come goes first). **When no new subject waits, the week is a reprise (2026-10-11)**: the subject whose last week is the oldest is copied into a new row (`cle` `<cle>_reprise_<n>`, `reprise_de` the subject she wrote, its own ranking) and activated, and the answer carries `reprise: true`. One row per text is considered, its latest week, so the bank cycles in the order it was first used; a subject switched off never comes back, through its reprises either; a new subject always goes before a reprise. Before, an empty bank activated nothing, and the Arena was dark from 2026-10-10 03:05 for everyone.
- `etat_banque_arene()` (admin): `{a_venir, semaine_en_cours, semaine_en_cours_reprise, fin_semaine_en_cours, premiere_reprise_le}`, the new subjects waiting and the day the Arena starts reopening old ones if none is added.
- **Closing pays the podium (2026-09-19).** Before it deletes anything, the rotation calls `recompenser_podium_arene(sujet)`, which credits `points_podium_arene_1/2/3` (100, 50, 25) to the first three of that week through the ledger, at motif `podium_arene` and reference `<sujet>:<utilisateur>`. A place with zero votes is paid nothing: the week ranks whoever spoke, and being alone on a subject is not winning it. Running the rotation twice pays once, by the unique key. Chapter 6 gives points for a défi and for a vote and says nothing about the Arena, so this is a decision of mine, listed in `docs/OPEN-INPUTS.md` as three configuration values Rebecca can move.

## La Ville (migrations `20261102000000_la_ville`, `20261102010000_la_ville_contenu`, `20261112010000_retour_des_parties`)

The games section rebuilt as a city (docs/VILLE.md). Places, characters, activities and scenarios are content; a play is a row of the ledger `parties`, from which every figure (points, reputation, places open, the streak) is replayed, never counted (ADR-009). Everything is shown only with the flag `ville` on (`drapeaux`, off by default): the app then shows the tab La Ville in place of Défis and Jeux.

### profils, added columns

- `personnage jsonb` (the person's look, `ApparenceSchema`), `accord text in (il, elle)` (the agreement of their career titles). Null until they make their character.

### personnages

- `cle text pk` (lowercase key), `nom`, `role`, `apparence jsonb` (`ApparenceSchema`), `voix` (the speech provider's voice), `caractere` (how they speak, for the characters a model plays), `provisoire`, `actif`, timestamps. `toi` is not a row: it is the person, dressed from `profils.personnage`.

### carrieres

- `cle pk`, `nom`, `lieu fk lieux` (deferrable), `rangs jsonb` (five `{rang, titre_f, titre_m, seuil}`), `provisoire`, timestamps. Five at launch: avocat, elu, fondateur, radio, bureau.

### lieux

- `cle pk`, `nom`, `description`, `contexte in (travail, etudes, public, quotidien)` (the onboarding context that opens it from the start), `carriere fk`, `hote fk personnages`, `bloc integer[2]` and `reglages jsonb` (both null for the thirteen built into the 3D city; both set for a place Rebecca adds on a free lot, built by `lieuKit`), `ouverture jsonb` (`OuvertureSchema`: `toujours`, `victoires {n}`, `rang {carriere, rang}`), `porte boolean` (since `20261124130000`: the one place of its context open from the start for whoever gave that context at onboarding; park, market, office, university), `ordre`, `provisoire`, `actif`, timestamps.

### activites

- `id uuid pk`, `cle unique`, `lieu fk`, `titre`, `description`, `mecanique` (one of the twenty-one of `MECANIQUES`; the seven silent ones added by `20261105000000_ville_jeux_silencieux`), `competences text[]` (a closed list since `20261124090000`: `COMPETENCES_VILLE`, Démarrage, Structure, Clarté, Présence, Tenue, Voix, Débit, Silences, Articulation, kept by the check `activites_competences_connues`; a person sees these grow), `ordre`, `provisoire`, `actif`, timestamps.
- Created and edited by Rebecca in the admin's « Jeux » since 2026-11-24 (RLS `activites_admin`): a new row is hers (`provisoire = false`), its `cle` taken from the title and made free among every activity's, its `ordre` after the place's last one by default; an edit sets `provisoire = false`. `mecanique` does not change once the activity has a scenario (the admin locks it; every scenario is written for it). `titre` holds 40 characters and `description` 80 (`LONGUEURS_ACTIVITE`, `@leq/domaine`). An activity with no scenario to play is still in `ma_ville().activites` (`scenarios` 0) and the phone leaves it off the place's sheet, so a new one reaches nobody before its first scene.

### scenarios

- `id uuid pk`, `cle unique`, `activite_id fk`, `titre`, `contenu jsonb` (`ScenarioSchema`: `{version: 1, accroche, situation, decor {cle, options, distribution[{personnage, place}], vue}, etapes[1..4]}`, each step in the shape of its mechanic; since `20261124110000` a `couper` segment is `{texte, superflu, pourquoi?}`, `pourquoi` being why that superfluous piece can go, 120 characters at most, present on every superfluous segment of the bank and on none that is needed), `origine in (banque, rebecca, generateur, personnel)`, `proprietaire_id fk profils` (set exactly when `origine = 'personnel'`: a scenario prepared from the person's real moment, visible to them alone), `publie_le` (null or past: visible), `cree_par`, `provisoire`, `actif`, timestamps.
- RLS: authenticated read active, published rows that are public or their own; admin everything. The server's routes read a scenario under the same rule.

### parties

- `id`, `utilisateur_id fk profils`, `scenario_id fk`, `activite_id fk`, `rang 1..4` (the difficulty played), `issue in (gagnee, perdue, interrompue)`, `duree_s`, `mesures jsonb` `{duree_parole_s, blancs, mots_par_minute, bequilles}`, `moments jsonb` (`MomentSchema[]`, at most 120; since 2026-11-12 every spoken step adds the filler words heard as `bequille` moments), `resultat jsonb` (below), `parlee boolean` (a step was played aloud), `joue_le` (checked on insert: not in the future, at most eight days old), `fuseau_horaire`, `cree_le`.
- `resultat` is what the result showed, written by the phone with the row (2026-11-12): `{etapes[{mecanique, gagnee, ...the mechanic's own figures, lignes[{texte, ok, detail?}], phrases[{t, texte, question?}], raison?}], conseil, decision {par, nom, texte} | null, retour?}`. `lignes` are the result's lines as read; `phrases` are the person's words in a spoken step as the phone recognised them, text and seconds from the step's start (never audio: the privacy promise is about the voice, and a debate already kept its text); `raison` is the character model's reason in a conversation or a debate; `conseil` is the advice written for the scene when the result showed it; `decision` is a character's sentence (the judge's). A row written before carries `etapes` with the mechanic's figures only, and is read leniently (`ResultatPartieLuSchema`, `@leq/domaine`). `retour` is the written retour of a spoken scene (`RetourPartieSchema`): `{version: 1, bilan, forces[{titre, citation, t, etape, explication}] (0 to 2), a_reprendre[same] (0 to 2), levier {titre, conseil} | null}`, written by the server's `/ville/retour` (docs/VILLE.md) and added afterwards by `completer_partie`.
- RLS: own rows read and insert; admin read; no update. `payer_partie` (after insert) credits `points_par_partie_ville` (configuration, 25) at motif `ville`, reference the play's id, for the first win of a scenario at a difficulty only.
- `completer_partie(p_partie uuid, p_retour jsonb)` (security definer, authenticated only) is the one write after the insert: the owner, signed in and not suspended, sets `resultat -> 'retour'` once on their own row and gets true; a second call, someone else's row or an unknown id get false, and nothing else of the row can change. `p_retour` must be an object with a `version`, under 20 kB.

### Functions

- `jours_actifs(uid)` now also counts the local days with a spoken play (`parlee` and not `interrompue`): a scene keeps the streak like a take.
- `reputations_de(uid)`: per career, the sum of the difficulties of the distinct scenarios won there (the best difficulty of each).
- `ma_ville()` (authenticated): `{lieux[... ouvert], activites[... scenarios, parlees, gagnes], carrieres[... reputation, rang], relations {personnage: wins}, victoires, affaire_du_jour {scenario_id, activite_id, titre, accroche, lieu, parlee}, voix_haute {par_jour, jouees}, competences [{competence, points, scenes}], reprendre {scenario_id, titre, lieu, activite_id, activite, rang, issue, joue_le, meilleur_rang, parlee} | null}`. `parlee` and `parlees` are read from each scene's steps by `scenario_parle` (since 2026-12-24): a scene is spoken when one of its steps is, whatever its activity's mechanic, and a place's sheet says « Sans parler » only for an activity with `parlees = 0`. A place is open when `configuration.ville_tout_ouvert` is true (test mode), when it is the `porte` of the person's onboarding context, by `toujours`, by its number of wins or by a career rank. The day's case is a public scenario of an open place not yet won: a playable one first (silent once the day's spoken scenes are used up), then one of a game the person never played, in the order of the places and their games, then a draw that holds all day. `competences`: per skill of `COMPETENCES_VILLE`, the distinct scenes won with it and their points (each scene worth the best difficulty won on it); the level is read in `@leq/domaine` (`niveauCompetence`). `reprendre`: the last scene played these three days, not cut.
- `scenario_parle(contenu)` (immutable): true when a step of the scenario is played aloud.
- `scenarios_activite(activite uuid)` (authenticated): the activity's visible scenarios with `meilleur_rang` and `joues` for the person.

### Storage

- Bucket `ville-voix` (public): the characters' written lines, spoken once by the server and kept under a hash of voice and text; a line of « Le ton juste » under a hash of `jeu3`, voice, register, direction and text, its take measured against its register before it is kept (2026-11-24).

### Content

- Every version of an `ecouter_ton` round may carry `registre` (`vif`, `pose`, `plat`, `REGISTRES_TON`): the shape its spoken take is measured against. The 258 provisional versions got one in `20261124120000_ton_juste_registres`.
- `supabase/contenu/ville/*.json` is the source of the provisional content (83 characters, 13 places, 45 activities, 214 scenarios); `generer.mjs` validates it (schemas, decor places, writing rules) and writes the content migration, which inserts only absent rows, so a row Rebecca edits is never overwritten.

## Le quartier (migrations `20261127100000_le_quartier`, `20261127110000_quartier_ouvert_aux_invites`)

The other players in La Ville (docs/VILLE.md, « Le quartier »). Shown only with the flags `ville`
and `quartier` on. Tested by `supabase/tests/quartier.sql` (pgTAP, also runs on PGlite). A guest
(an anonymous session) counts like everyone in `voisins_de()`, `voisins_ville()`,
`bloquer_joueur()`, `debloquer_joueur()` and `signaler_joueur()` since the second migration; only
`defier_joueur()` asks for an account (`compte_requis`, through `exiger_createur_duel()`).

### profils, added columns

- `visible_en_ville boolean not null default true`: the person's house appears in other people's
  cities. Réglages « Apparaître dans la ville ». A person updates it on their own row.
- `adresse integer unique`: given once from the sequence `adresses_seq` when `personnage` is first
  set (trigger `donner_adresse`, before insert or update of `personnage, adresse`), backfilled in
  order of `cree_le` for the characters that exist. It never moves: a client writing `adresse`
  keeps the one it had, and a character removed then remade keeps its number. Nobody but the
  trigger draws on the sequence. Street and number are derived from it in `@leq/domaine`:
  `rueEtNumero(adresse)` holds the arithmetic of docs/VILLE.md, `adresseDe(adresse)` names the
  street from `RUES_QUARTIER`, so the phone and the admin's « Signalements » write the same house
  the same way.

### drapeaux

- New key `quartier` in the check `drapeaux_cle_check`, inserted `actif = true`.

### duels, added column

- `origine text not null default 'lien'` (`lien`, `quartier`): see « duels » above. A duel from a
  house joins strangers, so its two sides are named under the Arena's rule; a duel by link joins
  people who shared a link and keeps naming them as it always did.

### blocages

- `bloqueur_id fk profils on delete cascade`, `bloque_id fk profils on delete cascade`,
  `cree_le`; primary key `(bloqueur_id, bloque_id)`; check `bloqueur_id <> bloque_id`.
- RLS: the blocker reads and deletes their own rows; writes through `bloquer_joueur(p_joueur)` and
  `debloquer_joueur(p_joueur)` (security definer, authenticated, guests included, not suspended).
  The person blocked never reads that they were.

### signalements

- `id uuid pk`, `auteur_id fk profils on delete set null` (the report stays for Rebecca when its
  author leaves), `cible_id fk profils on delete cascade`, `motif in (nom, harcelement, autre)`,
  `detail text` (500 characters at most, nullable), `statut in (ouvert, traite)` default `ouvert`,
  `traite_par fk profils on delete set null`, `traite_le`, `cree_le`. One open report per author
  and target (partial unique index `signalements_un_ouvert_idx`).
- RLS: admin reads and updates; the author writes only through `signaler_joueur(p_joueur, p_motif,
p_detail)` (security definer, authenticated, guests included, not suspended, never oneself) and
  never reads a report back. The trigger `signalements_tracer` writes `traite_par` (the admin
  making the change) and `traite_le` when `statut` becomes `traite`, whatever the update sent, and
  clears both when a report is reopened. The admin's page embeds the two profiles through
  `signalements_auteur_id_fkey` and `signalements_cible_id_fkey`, and suspends with
  `suspendre_compte`.

### Functions the phone calls

Every one is security definer with `search_path = ''`, revoked from `public` and `anon`, granted
to `authenticated`. A refusal is an exception whose message is the code (`REFUS_QUARTIER` and
`lireRefusQuartier` in `@leq/domaine`, next to `REFUS_ARENE`).

- `voisins_ville() returns jsonb`: up to 24 players, `[{id, prenom, adresse, apparence, accord,
carriere {cle, rang} | null, victoires, competences [{competence, points}] (the three
strongest), recentes [{scenario_id, titre, lieu, rang, joue_le}] (the last three scenes won),
duel_en_cours uuid | null}]`. `prenom` is null unless the player has `publier_sous_prenom`;
  there is never a photo. `apparence` is `profils.personnage`. `carriere` is the highest rank
  reached in a career where the player has a reputation, null before any; `victoires` counts the
  distinct scenes won, a private one included; `competences` are those of `ma_ville()`
  (`competences_de`); `recentes` take the latest win of each distinct scene, live and public only,
  so a private scene (« Ton vrai rendez-vous ») never shows its title. Empty when `ville` or
  `quartier` is off, and for a suspended caller. A player is listed when they
  have a character, an address, `visible_en_ville`, at least one play that is not `interrompue`,
  no suspension, no deletion requested (a guest counts like everyone), and no
  row of `blocages` between them and the caller either way; never the caller. Order: an open duel
  with the caller first, then the most recent play, then the address.
- `defier_joueur(p_joueur uuid, p_sujet text) returns duels`: the checks of `creer_duel`
  (`not signed in`, `duels_eteints`, `compte_requis`, `compte_suspendu`, `sujet_requis`, in that
  order), then `quartier_eteint` (P0001, `ville` or `quartier` off), `duel_sur_soi` (42501),
  `joueur_introuvable` (P0002: the target is not in the caller's city, for whichever reason,
  said the same way), `hors_du_quartier` (P0001: the caller is not in the target's city, so the
  person challenged could not reach their house to report or block them), `duel_en_cours` (P0001:
  a duel is open between the two, either way, from either origin; two calls at once wait on an
  advisory lock, so one duel opens), `trop_de_defis` (P0001, migration
  `20261127130000_defis_quartier_en_attente`: the caller already has
  `defis_quartier_en_attente_max` duels from houses waiting, that is open, before their deadline,
  and with no passage from the person challenged; counted under a lock of the caller's own; duels
  by link are not counted). Inserts the duel with `invite_id`, `invite_prenom` (the
  target's first name under the Arena's rule, else null) and `origine = 'quartier'`, the deadline
  and the cap of `creer_duel`, then `notifier_duel(duel, 'defie', auth.uid())`. The subject is
  trimmed; no length cap beyond « not empty », as for `creer_duel`.
- `ma_maison() returns text` (migration `20261223140000_ma_maison`): what keeps the caller's own
  house out of the neighbourhood, so the house's sheet can say it under « Défier » before
  `defier_joueur()` refuses `hors_du_quartier`. Null when the house stands; otherwise the first
  thing missing, in the order `voisins_de()` checks it: `personnage` (no character, so no
  address), `cachee` (`visible_en_ville` off), `partie` (no play other than `interrompue`). Blocks
  are not counted: they concern one other person, and a blocked person's house is not shown.
- `bloquer_joueur(p_joueur uuid) returns void`: `blocage_sur_soi` (42501), `joueur_introuvable`
  (P0002, no such profile); twice changes nothing. A duel still open between the two ends at once
  (`statut = 'expire'`, its audio marked for deletion) and nobody is told. `rejoindre_duel()`
  answers `duel_introuvable` to a link from someone blocked either way.
- `debloquer_joueur(p_joueur uuid) returns void`: lifting a block that does not exist changes
  nothing.
- `mes_blocages() returns jsonb`: the caller's blocks, newest first, `[{id, prenom, adresse,
apparence, bloque_le}]`, named as the house names them, for the list in Réglages.
- `signaler_joueur(p_joueur uuid, p_motif text, p_detail text default null) returns uuid` (the
  report's id): `signalement_sur_soi` (42501), `joueur_introuvable` (P0002), `motif_inconnu`
  (23514), `detail_trop_long` (23514, after trimming), `deja_signale` (P0001, one is open). The
  detail is trimmed, empty reads as null.

### Internal functions

Revoked from `public`, `anon` and `authenticated`; called by the functions above.

- `voisins_de(p_uid, p_joueur default null) returns table (id, adresse, derniere_partie)`: the
  rule of who lives in p_uid's city, once; with `p_joueur`, that player or nobody.
- `blocage_entre(a, b)`, `duel_ouvert_entre(a, b)` (the latest duel `ouvert` with its deadline
  ahead, either way).
- `carrieres_de(uid) returns table (carriere, reputation, rang)` and `competences_de(uid) returns
table (competence, points, scenes)`: read by `ma_ville()` and by a visit, so a house shows what
  its owner reads on their own screen.
- `fiche_joueur(uid) returns jsonb`: `{carriere, victoires, competences, recentes}` of a visit.
- `nom_adversaire(duel, uid) returns text` (also granted to `service_role`, the worker names each
  side with it) and `adversaire_duel(duel, uid) returns jsonb`.
- `exiger_createur_duel(sujet)` and `inserer_duel(inviteur, sujet, invite, invite_prenom,
origine)`: the checks and the insert `creer_duel()` and `defier_joueur()` share.

### Notifications

- `EVENEMENTS_DUEL` gains `defie`: the push goes to the opponent (the side that is not the actor),
  `messageDuelDefie`: « {prénom} te défie », or « Quelqu'un de la ville te défie » when the
  challenger keeps their first name private, body « Un duel t'attend dans LEQ. », data
  `{duel_id}`, so it opens the duel. Like every duel push it reaches only someone with
  `notif_social` on and not suspended. The subject stays out of the push: it is a stranger's text,
  read in the app where it can be reported.

## Le journal (migration `20261112020000_mon_journal`)

Everything the person has done, newest first, one row per performance, each with what it gave and where its feedback lives. Read on Progrès (the latest three) and on `/journal` (all of it, by day). Nothing is stored: the rows are replayed from the ledgers of each feature.

- `mon_journal(p_avant timestamptz default null, p_limite integer default 30, p_avant_id uuid default null, p_famille text default null)` (security definer, authenticated; filtered on `auth.uid()` in every branch). Invoker rights would not do: the other side of a duel is a first name the caller may not read in `profils`, and a défi, a scenario or a subject switched off since keeps its title for whoever played it. Returns `table (genre, id, quand, titre, sous_titre, issue, tentative_id, statut, rang, mecanique, parlee, mots_par_minute, bequilles, duree_parole_s)`, ordered by `quand desc, id desc`, at most `p_limite` rows (1 to 100).
  - `genre`: `diagnostic`, `defi`, `jeu`, `arene` (a take with `statut` `retour_disponible` or `abandon_technique`, `id` the take, opened at `/retour/[id]`, or `/analyse/[id]` when the analysis failed; a duel's take is left to its duel), `partie` (a scene of La Ville won or lost, a cut one is left out, and someone else's private scenario never shows; `id` the play, opened at `/ville/partie/[id]`), `debat` (a face-à-face that is over and in which the person spoke; `id` the debate, opened at `/face-a-face/[id]/debrief`), `duel` (a duel the person answered, dated by their answer; `id` the duel, `tentative_id` their take, opened at `/duel/[id]`).
  - `titre`: the défi's title, the Arena subject (the week's subject for a passage kept private), the scenario's title, the thesis, the duel's subject; null for the diagnostic. `sous_titre`: the act of a défi, the place of a scene, the first name of the other side of a duel (as `mes_duels()` names them), else null.
  - `issue`: `reussie` / `manquee` (a step validated or not), `gagnee` / `perdue` (a game, a scene, a duel, a debate by its debrief's verdict), `egalite`, `sans_verdict`, `expiree` (a duel), `en_attente` (a duel answered and still open), `publiee` (an Arena passage published), `echec` (an analysis that failed), or null.
  - `rang` and `mecanique` for a scene; `parlee` whether it was played aloud; `mots_par_minute`, `bequilles`, `duree_parole_s` the measures the row shows (a malformed measure of a play reads as null, through `nombre_jsonb(jsonb)`, internal).
  - Pages are a keyset: the next page passes the last row's `quand` (to the microsecond, as the database wrote it) and `id`, so two rows of the same instant are neither skipped nor repeated. `p_famille` narrows to one family of the filter chips: `ville` (partie), `defis` (diagnostic, defi, jeu), `arene` (arene, duel), `debats` (debat).
- `mon_journal_familles()` (security definer, authenticated): the families that hold at least one row, in chip order; a chip that would open on nothing is not drawn.
- Index `parties_journal_idx (utilisateur_id, joue_le desc)`.
- `LigneJournalSchema`, `lireLignesJournal()` and the families live in `packages/domaine/src/journal.ts`; a row of a genre a build does not know is left out, never the page.

## Later phases (names reserved)

`debats`, `tours_debat`, `sessions_debat`, `theses`.
