-- The hour with Rebecca: its line says why the card has no price (cahier chapter 7: « ne
-- s'achète pas en points et reste une distinction »). Only while the row is still provisoire.
update public.recompenses set sous_titre = 'Ne s''échange pas contre des points', modifie_le = now()
  where cle = 'heure_rebecca' and provisoire;
