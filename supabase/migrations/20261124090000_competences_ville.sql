-- ---------------------------------------------------------------------------------------------
-- The skills of La Ville, a closed list.
--
-- A person now sees the skills of each activity grow as they win scenes (2026-11-24, meeting
-- with Rebecca: « je joue, mais j'ai quand même une progression »). A skill is part of what they
-- read, so the list is closed: `COMPETENCES_VILLE` in @leq/domaine, and the check below. Two
-- labels were near duplicates and merge: « Rythme » into « Débit », « Souffle » into « Voix ».
-- Only provisional rows are rewritten; no row Rebecca edited carries either label.
-- ---------------------------------------------------------------------------------------------

update public.activites a
   set competences = array(
         select v from (
           select v, min(i) as i
             from unnest(array_replace(array_replace(a.competences, 'Rythme', 'Débit'),
                                       'Souffle', 'Voix')) with ordinality as u(v, i)
            group by v
         ) s order by i)
 where a.provisoire and a.competences && array['Rythme', 'Souffle']::text[];

alter table public.activites
  add constraint activites_competences_connues check (
    competences <@ array['Démarrage', 'Structure', 'Clarté', 'Présence', 'Tenue', 'Voix',
                         'Débit', 'Silences', 'Articulation']::text[]
  );
