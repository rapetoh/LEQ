-- La Ville goes on with build 55 (2026-11-01): the tab takes the place of Défis and Jeux for
-- everyone whose build reads the flag; earlier builds do not know it and change nothing.
-- Rebecca switches it back from her admin (Fonctions) if she needs to.
update public.drapeaux set actif = true, modifie_le = now() where cle = 'ville';
