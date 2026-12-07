-- What a note is out of, kept with the note (docs/DATA-MODEL.md, evaluations.note_max).
--
-- The worker composes note_totale out of note_max_prestation (30) whatever the number of axes,
-- and the app printed it over the sum of the axes' maxima: equal for six axes of five points,
-- wrong for any other grid (« 24 sur 35 » for a note out of 30). The maximum is now written by
-- the worker with each note; the notes already given were all out of the current setting.
alter table public.evaluations add column note_max numeric(5,2);

update public.evaluations
   set note_max = (select (valeur #>> '{}')::numeric
                     from public.configuration where cle = 'note_max_prestation')
 where note_totale is not null and note_max is null;
