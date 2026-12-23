/**
 * Takes the daily limits off for a testing build, and puts them back with `--eteindre`, which is
 * the command to run before the application goes to the store.
 *
 * What it moves (2026-09-19, Roch: « stop blocking me now, I'm testing »): the spoken scenes of
 * La Ville a day and the défis' steps a day, the tries on one step and the takes listened to in
 * the Arena, whether a step validates while no grid can score it, and whether the whole city is
 * open from the first day. Every value under `livre` is Rebecca's.
 *
 * What it never moves (2026-12-23): the feature flags, which the admin switches and which went
 * live one by one, and the face-à-face a month and their length, which Rebecca sets per formule in
 * the admin (4 and 10, 3 and 10 minutes). The first version of this script reset both, and would
 * have switched the duels and the face-à-face off and overwritten her numbers on the way to the
 * store.
 *
 * Run it with `node supabase/tests/activer-essai.mjs`, and `--eteindre` to put it all back.
 */
import pg from 'pg'

const eteindre = process.argv.includes('--eteindre')
const ref = process.env.SUPABASE_PROJECT_REF
const mdp = process.env.SUPABASE_DB_PASSWORD
const client = new pg.Client({
  connectionString: `postgresql://postgres.${ref}:${encodeURIComponent(mdp)}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`,
  ssl: { rejectUnauthorized: false },
})
await client.connect()
try {
  await client.query('begin')
  // The limits that actually run are the rows of `formules` since 2026-09-12. The spoken scenes
  // of La Ville a day (2026-11-14): Gratuit gives 3, Complet has no limit. A zero is « no limit ».
  const formules = [
    { cle: 'gratuit', essai: { etapes: 0, scenes: 0 }, livre: { etapes: 1, scenes: 3 } },
    { cle: 'complet', essai: { etapes: 0, scenes: 0 }, livre: { etapes: 0, scenes: 0 } },
  ]
  for (const formule of formules) {
    const valeurs = eteindre ? formule.livre : formule.essai
    await client.query(
      `update public.formules set etapes_par_jour = $1, scenes_parlees_par_jour = $2
        where cle = $3`,
      [valeurs.etapes, valeurs.scenes, formule.cle],
    )
  }
  // The configuration keys of the face-à-face only seeded the formules and nothing reads them
  // any more; they follow Rebecca's numbers so the configuration page never shows another one.
  await client.query(
    `update public.configuration c set valeur = to_jsonb(f.debats_par_mois)
       from public.formules f
      where c.cle = 'quota_face_a_face_' || f.cle`,
  )

  // What a limit is worth while testing, and what it ships as. A zero on a « par jour » key is
  // « no limit » (the Complet plan already uses it that way).
  const limites = [
    { cle: 'etapes_par_jour_gratuit', essai: 0, livre: 1 },
    { cle: 'essais_max_etape_par_jour', essai: 50, livre: 3 },
    { cle: 'prises_ecoutees_par_jour', essai: 50, livre: 6 },
  ]
  for (const limite of limites) {
    await client.query(
      'update public.configuration set valeur = to_jsonb($1::int) where cle = $2',
      [eteindre ? limite.livre : limite.essai, limite.cle],
    )
  }
  // Without a published grid nothing can score a take, so a step is never validated and the path
  // stops at its first challenge. This is the stand-in, and it goes back off with everything else
  // the day Rebecca's grid exists.
  await client.query(
    "update public.configuration set valeur = to_jsonb($1::boolean) where cle = 'validation_sans_grille'",
    [!eteindre],
  )
  // The whole city open to everyone (2026-11-24): a new person starts with three places and one
  // more per win; while the build is being tested every place is open.
  await client.query(
    "update public.configuration set valeur = to_jsonb($1::boolean) where cle = 'ville_tout_ouvert'",
    [!eteindre],
  )
  const drapeaux = await client.query('select cle, actif from public.drapeaux order by cle')
  const quota = await client.query(
    'select cle, valeur from public.configuration where cle = any($1::text[]) order by cle',
    [
      [
        ...limites.map((limite) => limite.cle),
        'quota_face_a_face_gratuit',
        'quota_face_a_face_complet',
      ],
    ],
  )
  const droits = await client.query(
    `select cle, etapes_par_jour, debats_par_mois, duree_debat_s, scenes_parlees_par_jour
       from public.formules order by ordre`,
  )
  const sansGrille = await client.query(
    "select valeur from public.configuration where cle = 'validation_sans_grille'",
  )
  const toutOuvert = await client.query(
    "select valeur from public.configuration where cle = 'ville_tout_ouvert'",
  )
  await client.query('commit')
  console.log('drapeaux :', drapeaux.rows.map((r) => `${r.cle}=${r.actif}`).join(' '))
  for (const ligne of quota.rows) console.log(`${ligne.cle} :`, ligne.valeur)
  for (const ligne of droits.rows) {
    console.log(
      `formule ${ligne.cle} : ${ligne.etapes_par_jour} étape(s)/jour, ${ligne.scenes_parlees_par_jour} scène(s) à voix haute/jour, ${ligne.debats_par_mois} débat(s)/mois de ${ligne.duree_debat_s} s`,
    )
  }
  console.log('validation sans grille :', sansGrille.rows[0]?.valeur)
  console.log('ville entière ouverte :', toutOuvert.rows[0]?.valeur)
} catch (erreur) {
  await client.query('rollback').catch(() => {})
  throw erreur
} finally {
  await client.end()
}
