-- Les mots béquilles repérés par l'analyse : douze au départ, tirés de la v1 du contrat.
-- Treize de plus, parmi les plus courants à l'oral en français, qui sont des béquilles dans
-- presque tous leurs emplois. Restent dehors les mots corrects la plupart du temps (« alors »,
-- « bon », « quoi ») : les compter marquerait comme tic une phrase bien construite.
--
-- Seulement si la liste est encore celle d'origine : si Rebecca l'a changée, c'est la sienne.

update public.configuration
   set valeur = '["euh","heu","hum","bah","ben","bon ben","hein","du coup","en fait","genre","voilà","donc","enfin","bref","disons","en gros","en mode","tu vois","vous voyez","tu sais","si tu veux","on va dire","je veux dire","comment dire","pour ainsi dire"]'::jsonb
 where cle = 'mots_bequilles'
   and valeur = '["euh","du coup","en fait","genre","voilà","donc","bah","ben","hein","tu vois","en gros","enfin"]'::jsonb;
