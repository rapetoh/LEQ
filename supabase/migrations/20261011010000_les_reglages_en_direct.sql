-- Les fonctions et les réglages en direct.
--
-- Une fonction mise hors ligne par Rebecca ne changeait sur un téléphone ouvert qu'au prochain
-- lancement, ou quand la personne tirait l'écran d'accueil vers le bas. Les deux tables entrent
-- dans la publication temps réel : l'application recharge ce qui a changé dès qu'une ligne bouge.
-- La lecture reste celle des règles d'accès de chaque table.

do $leq$
declare
  v_table text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach v_table in array array['drapeaux', 'configuration'] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end
$leq$;
