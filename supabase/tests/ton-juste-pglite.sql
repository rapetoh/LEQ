-- « Le ton juste » after 20261124120000: every version of every provisional round has a register,
-- the reworded directions are there, and the explanations a person reads did not move.
--   node supabase/tests/rejouer-pglite.mjs supabase/tests/ton-juste-pglite.sql

-- 40 scenarios, 258 versions, none without a register.
select count(distinct s.cle) as scenarios,
       count(*) as versions,
       count(*) filter (where v->>'registre' is null) as sans_registre,
       count(*) filter (where v->>'registre' = 'vif') as vif,
       count(*) filter (where v->>'registre' = 'pose') as pose,
       count(*) filter (where v->>'registre' = 'plat') as plat
  from public.scenarios s
       cross join lateral jsonb_array_elements(s.contenu->'etapes') e
       cross join lateral jsonb_array_elements(e->'manches') m
       cross join lateral jsonb_array_elements(m->'versions') v
 where e->>'mecanique' = 'ecouter_ton';

-- A direction that pointed at another round now stands alone.
select v->>'ton' as ton, v->>'registre' as registre
  from public.scenarios s,
       jsonb_array_elements(s.contenu #> '{etapes,0,manches,1,versions}') v
 where s.cle = 'ton_radio_sport' and v->>'juste' = 'false';

-- The right answer of a round, with its explanation unchanged.
select v->>'registre' as registre, v->>'explication' as explication
  from public.scenarios s,
       jsonb_array_elements(s.contenu #> '{etapes,0,manches,0,versions}') v
 where s.cle = 'ton_marche_fraises' and v->>'juste' = 'true';
