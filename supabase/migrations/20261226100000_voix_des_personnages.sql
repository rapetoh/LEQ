-- 2026-12-26: four women of La Ville carried a man's voice name (ADR-014). With the French voices
-- behind each name, Camille Nguyen, Mme Fournier and Mme Guérin would have spoken as Max, and
-- Fanta Diaby as an older man. Provisional rows only: a character Rebecca has edited keeps the
-- voice she picked.
update public.personnages set voix = 'nova', modifie_le = now()
  where cle = 'nguyen' and voix = 'alloy' and provisoire;
update public.personnages set voix = 'shimmer', modifie_le = now()
  where cle = 'organisatrice' and voix = 'alloy' and provisoire;
update public.personnages set voix = 'sage', modifie_le = now()
  where cle = 'q2b_directrice' and voix = 'alloy' and provisoire;
update public.personnages set voix = 'coral', modifie_le = now()
  where cle = 'coach' and voix = 'ballad' and provisoire;
