# @leq/admin

Rebecca's administration space: a Vite + React single-page app talking to Supabase directly. Row Level Security and the `admin` role carried by the JWT decide what she can change; the interface is a convenience, the database is the guard.

## What exists (Phase 0)

- Login with email and password, session persistence, sign-out.
- A role gate: only a session whose token carries `app_metadata.role = 'admin'` sees the pages.
- Configuration: every row of the `configuration` table, grouped by theme, edited inline with a field of the right type, validated against the contract (`@leq/domaine`), saved together from one bar. With the flag `ville` on, the settings that only drive the défis (`CLES_DEFIS` in `pages/configuration/sections.ts`) are not offered; the rows stay in the table (2026-11-14).
- Fonctions (`/drapeaux`): every feature flag of `CLES_DRAPEAUX`, La Ville first, with a confirmation before turning one on and before turning La Ville off. With `ville` on, the `jeux` switch is not shown: the games live inside the défis La Ville replaces.
- Formules: the tiers side by side with what each gives. With `ville` on, the défis a day are neither shown nor asked (`formules.etapes_par_jour` keeps its value) and the spoken scenes a day take their place (`scenes_parlees_par_jour`, 0 for no limit).
- Home: what is available now and the three spaces that come next (grid, challenges, banks), with no fake data.
- Jeux (`/ville/jeux`, group La Ville): the games of the city (table `activites`) by place, with their type, line, skills, scenes and state. « Nouveau jeu » creates one by voice from nothing or by hand (operation `activite` of the assistant, nothing written before « Créer le jeu »), « Modifier » changes one (its type is locked once it has a scene). A new game is online by default: the phone shows it only once it has a scene. « Créer sa première scène » opens the creator with the game chosen (`/ville/creer?activite=`). Pure model in `src/modele/activites.ts`.
- Utilisateurs: besides suspending, « Offrir Complet » gives a person the paid tier for 1, 3, 6 or 12 months or with no end (`offrir_formule`), the row shows « Complet offert jusqu'au … », and « Retirer l'offre » takes it back after saying what the person keeps (a store subscription stays). The tiers offered are the active ones after the free one; with more than one, the dialog asks which. Pure model in `src/modele/offres.ts`.
- Signalements (2026-11-27, « Le quartier »): the players reported from a house of La Ville, the open ones first (filters À traiter, Traités, Tous). Each row names the person reported by first name and house (`adresseDe` of `packages/domaine`, the phone's own address), the reason, what the author wrote and who sent it. « Marquer traité » closes one; « Suspendre le compte » opens the suspension form of Utilisateurs (`FormulaireSuspension`) with the report's reason, and closes every open report about that person. Reads `signalements` under its admin policy. The flag « Le quartier » sits under La Ville on Fonctions and leaves the page while La Ville is off.

## Run

```bash
cp apps/admin/.env.example apps/admin/.env.local   # then fill both values
npm run dev --workspace @leq/admin                  # http://localhost:5174
npm run check --workspace @leq/admin                # typecheck, lint, tests
npm run build --workspace @leq/admin                # static bundle in dist/
```

Environment: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (Dashboard > Project Settings). Both are public by design.

## Give Rebecca the admin role

1. Create her user in Supabase Auth (Dashboard > Authentication > Users > Add user, email and password).
2. Run, as `postgres` in the SQL editor:

   ```sql
   update public.profils set role = 'admin' where id = '<her user id>';
   ```

3. She signs out and back in: the access token hook copies the role into her token. See `supabase/README.md` for the hook registration.

## Deploy

The production bundle is one 600 KB chunk (React, supabase-js, TanStack Query, the pages); Vite warns above 500 KB. Acceptable for an admin used by one person; split the pages with dynamic imports when the space grows in Phase 6.

Static hosting is enough: `vercel.json` and `public/_redirects` route every path to `index.html` for Vercel and Cloudflare Pages respectively. Set the two environment variables in the hosting dashboard. Target chosen at Phase 6 when the space is complete; nothing is deployed today.

## Stubs and limits

Nothing is stubbed. The pages for the grid, the challenges and the subject banks arrive in Phases 3, 4 and 6; the home lists them as "Bientôt".
