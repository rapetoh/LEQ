-- La Ville, 2026-11-05: seven games played without speaking join the fourteen mechanics, so the
-- city holds as many silent activities as spoken ones (docs/VILLE.md, « The silent half »).
alter table public.activites drop constraint if exists activites_mecanique_check;
alter table public.activites add constraint activites_mecanique_check check (mecanique in (
  'plaider', 'repondre', 'tenir', 'dialoguer', 'dire', 'improviser', 'raconter', 'debattre',
  'echauffer', 'choisir', 'juger', 'ordonner', 'reperer', 'observer',
  'couper', 'reflexe', 'ecouter_ton', 'lire_salle', 'pauses', 'memoire', 'tri'));
