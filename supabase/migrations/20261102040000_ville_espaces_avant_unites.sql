-- The provisional content of La Ville went out with a plain space before « € » and « % » (the
-- generator's typography missed it when punctuation or a space followed; fixed in
-- packages/domaine/src/villeContenu.ts). A plain space lets a line break between « 600 » and
-- « € ». Only provisional rows change: a row Rebecca has edited is hers.
update public.scenarios
   set contenu = replace(replace(contenu::text, ' €', chr(160) || '€'), ' %', chr(160) || '%')::jsonb
 where provisoire
   and (strpos(contenu::text, ' €') > 0 or strpos(contenu::text, ' %') > 0);

update public.activites
   set description = replace(replace(description, ' €', chr(160) || '€'), ' %', chr(160) || '%')
 where provisoire
   and (strpos(description, ' €') > 0 or strpos(description, ' %') > 0);

update public.lieux
   set description = replace(replace(description, ' €', chr(160) || '€'), ' %', chr(160) || '%')
 where provisoire
   and (strpos(description, ' €') > 0 or strpos(description, ' %') > 0);
