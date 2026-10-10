-- L'heure en tête-à-tête avec Rebecca se réserve hors de l'application, et l'écran le disait sans
-- donner de quoi le faire. Rebecca met ici l'adresse où l'on réserve ; son site en attendant.
-- Vide, la carte disparaît de l'application plutôt que de mener nulle part.

insert into public.configuration (cle, type, valeur, description) values
  ('lien_reservation_rebecca', 'texte', '"https://liebeneloquence.com/"'::jsonb,
   'Adresse où l''on réserve une heure en tête-à-tête avec toi. Vide, la carte disparaît de l''application.')
on conflict (cle) do nothing;
