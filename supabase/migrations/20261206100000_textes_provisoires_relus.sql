-- Provisional content, read as screens before the launch (docs/STRINGS.md, corrections of
-- 2026-12-06). Only rows still provisoire change: a row Rebecca has written is hers.

update public.defis set consigne = 'Dis bonjour, ton prénom et ce qui t''amène ici en trente secondes, comme si tu venais d''entrer dans la pièce.', modifie_le = now()
  where cle = 'premier_bonjour' and provisoire;
update public.defis set consigne = 'Attrape les mots qui donnent du poids à une phrase. Laisse tomber les mots béquilles : en toucher un te coûte une vie.', modifie_le = now()
  where cle = 'jeu_mots_qui_tombent' and provisoire;
update public.defis set focus = 'une voix régulière', modifie_le = now()
  where cle = 'voix_posee' and provisoire;
update public.defis set consigne = 'Un sujet est tiré au sort : parle trente secondes dessus. Chaque mot béquille te coûte une vie.', modifie_le = now()
  where cle = 'jeu_trente_secondes_sans_euh' and provisoire;
update public.defis set consigne = 'Prends un texte que tu as sous la main et lis-en un passage à voix haute pendant une minute. Articule, sans jouer.', modifie_le = now()
  where cle = 'lire_a_voix_haute' and provisoire;
update public.defis set consigne = 'Explique une chose que tu sais bien faire. Respire par le ventre à la fin de chaque idée.', modifie_le = now()
  where cle = 'respiration_basse' and provisoire;
update public.defis set focus = 'parler sans t''arrêter', modifie_le = now()
  where cle = 'tenir_trente_secondes' and provisoire;
update public.defis set consigne = 'Défends une idée à laquelle tu crois, en trois phrases exactement.', focus = 'ta structure', plan = '[{"titre": "Ton idée, sans détour", "detail": ""}, {"titre": "Une preuve que tu as vécue", "detail": ""}, {"titre": "Ce qui change si on te suit", "detail": ""}]'::jsonb, modifie_le = now()
  where cle = 'trois_phrases' and provisoire;
update public.defis set focus = 'placer des mots sans que ça s''entende', modifie_le = now()
  where cle = 'jeu_trois_mots_imposes' and provisoire;
update public.defis set consigne = 'Raconte une décision difficile que tu as prise. Baisse la voix à la fin de chaque phrase.', modifie_le = now()
  where cle = 'voix_qui_baisse' and provisoire;
update public.defis set consigne = 'Présente un projet qui te tient à cœur pendant deux minutes, sans rien lire.', focus = 'ta structure', modifie_le = now()
  where cle = 'sans_notes' and provisoire;
update public.defis set consigne = 'Un sujet est tiré au sort : parle une minute entière dessus. Chaque mot béquille te coûte une vie.', modifie_le = now()
  where cle = 'jeu_une_minute_sans_euh' and provisoire;
update public.defis set consigne = 'Lis-le une fois à voix haute, puis dis s''il a raison, et pourquoi.', focus = 'tenir ta position jusqu''au bout', modifie_le = now()
  where cle = 'reponds_au_texte' and provisoire;
update public.defis set plan = '[{"titre": "Prépare · 2 min", "detail": "Trois appuis à noter à l''écran"}, {"titre": "Parle · 5 min", "detail": "Tes appuis restent affichés pendant la prise"}, {"titre": "Le retour, en deux temps", "detail": "La structure d''abord, la voix ensuite"}]'::jsonb, modifie_le = now()
  where cle = 'defends_ton_idee' and provisoire;
update public.exercices set consigne = 'Dis cinq phrases courtes sur ta journée. Fais descendre la dernière syllabe de chacune, comme un point.', modifie_le = now()
  where cle = 'fin_de_phrase_basse' and provisoire;
update public.exercices set consigne = 'Compte « un, deux » dans ta tête à chaque virgule.', modifie_le = now()
  where cle = 'silence_un_deux' and provisoire;
update public.exercices set consigne = 'Respire par le ventre, puis dis une idée. Recommence cinq fois, sans te presser.', modifie_le = now()
  where cle = 'un_souffle_une_idee' and provisoire;
update public.recompenses set titre = 'La masterclass', sous_titre = 'Vidéo de Rebecca, 40 min', modifie_le = now()
  where cle = 'masterclass' and provisoire;
update public.recompenses set titre = '10 % sur un pack', modifie_le = now()
  where cle = 'reduction_pack' and provisoire;
update public.recompenses set sous_titre = 'Offerte par Rebecca', modifie_le = now()
  where cle = 'heure_rebecca' and provisoire;

-- French typography on the arena subjects: a narrow no-break space before « ? ».
update public.sujets_arene set texte = regexp_replace(texte, ' +\?', ' ?', 'g'), modifie_le = now()
  where provisoire and texte ~ ' \?';
