-- The compétence that ties a challenge to its remediation exercise was a lowercase key typed by
-- hand (« debit », « presence »). Rebecca reads it in her admin and picks it from a list now, so
-- it is stored as the word she reads (« Débit », « Présence »). The match stays an equality on
-- the same column of `defis` and `exercices`, and nothing else reads the value.

update public.defis set competence = case competence
  when 'articulation' then 'Articulation'
  when 'debit' then 'Débit'
  when 'demarrage' then 'Démarrage'
  when 'position' then 'Position'
  when 'presence' then 'Présence'
  when 'silences' then 'Silences'
  when 'souffle' then 'Souffle'
  when 'structure' then 'Structure'
  when 'tenue' then 'Tenue'
  when 'voix' then 'Voix'
  else competence
end
where competence in ('articulation', 'debit', 'demarrage', 'position', 'presence', 'silences',
                     'souffle', 'structure', 'tenue', 'voix');

update public.exercices set competence = case competence
  when 'articulation' then 'Articulation'
  when 'debit' then 'Débit'
  when 'demarrage' then 'Démarrage'
  when 'position' then 'Position'
  when 'presence' then 'Présence'
  when 'silences' then 'Silences'
  when 'souffle' then 'Souffle'
  when 'structure' then 'Structure'
  when 'tenue' then 'Tenue'
  when 'voix' then 'Voix'
  else competence
end
where competence in ('articulation', 'debit', 'demarrage', 'position', 'presence', 'silences',
                     'souffle', 'structure', 'tenue', 'voix');
