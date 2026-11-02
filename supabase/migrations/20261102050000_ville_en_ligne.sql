-- La Ville goes on with build 56 (Roch, 2026-11-01: « switch it for me »): the tab takes the
-- place of Défis and Jeux for everyone whose build reads the flag; earlier builds ignore it.
-- Rebecca switches it from her admin (Fonctions) afterwards; this runs once.
update public.drapeaux set actif = true, modifie_le = now() where cle = 'ville';
