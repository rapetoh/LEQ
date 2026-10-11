/**
 * Un compte de test avec de vraies données, pour regarder les écrans sur le simulateur.
 *
 * Un compte vide cache la plupart des défauts : les écrans qui cassent sont ceux qui ont quelque
 * chose à montrer (build 19 fermait l'app sur Moi, et aucun passage sur un compte vide ne l'avait
 * vu). Ce script crée le compte, répond à l'accueil, envoie une prise de départ et une prise de
 * défi parlées par la voix française du Mac, et attend que le serveur déployé les analyse.
 *
 *   node supabase/tests/compte-ecrans.mjs            # crée ou complète le compte
 *   node supabase/tests/compte-ecrans.mjs --code     # le code à six chiffres pour s'y connecter
 *   node supabase/tests/compte-ecrans.mjs --debats   # ajoute deux face-à-face débriefés
 *   node supabase/tests/compte-ecrans.mjs --jeux     # met les jeux dans son parcours, et le sien seul
 *   node supabase/tests/compte-ecrans.mjs --supprimer
 *
 * Lit apps/serveur/.env (SUPABASE_URL, SUPABASE_SECRET_KEY), apps/mobile/.env (clé publiable) et
 * le .env racine (SUPABASE_DB_PASSWORD). L'adresse ne reçoit aucun e-mail : le code vient de
 * l'API d'administration, et on le tape dans l'écran « Ton code » de l'application.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const EMAIL = 'ecrans.simulateur@example.com'
const PRENOM = 'Camille'
const ATTENTE_MAX_MS = 240_000

function lireEnv(fichier) {
  const valeurs = {}
  for (const ligne of readFileSync(fichier, 'utf8').split('\n')) {
    const m = ligne.match(/^([A-Z_]+)=(.*)$/)
    if (m) valeurs[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  return valeurs
}
const serveur = lireEnv('apps/serveur/.env')
const mobile = lireEnv('apps/mobile/.env')
const url = serveur.SUPABASE_URL
const admin = createClient(url, serveur.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })

async function trouver() {
  for (let page = 1; page < 50; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const u = data.users.find((x) => x.email === EMAIL)
    if (u) return u
    if (data.users.length < 200) return null
  }
  return null
}

if (process.argv.includes('--code')) {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email: EMAIL })
  if (error) throw error
  console.log(data.properties.email_otp)
  process.exit(0)
}

if (process.argv.includes('--supprimer')) {
  const u = await trouver()
  if (u) await admin.auth.admin.deleteUser(u.id)
  console.log(u ? 'compte supprimé' : 'aucun compte')
  process.exit(0)
}

const mdp = `ecrans-${crypto.randomUUID()}`
let utilisateur = await trouver()
if (utilisateur) {
  await admin.auth.admin.updateUserById(utilisateur.id, { password: mdp })
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email: EMAIL,
    password: mdp,
    email_confirm: true,
  })
  if (error) throw error
  utilisateur = data.user
}
const client = createClient(url, mobile.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false },
})
const { data: session, error: refus } = await client.auth.signInWithPassword({
  email: EMAIL,
  password: mdp,
})
if (refus) throw refus
const uid = session.user.id
console.log(`compte ${EMAIL} (${uid})`)

await client.from('profils').update({ prenom: PRENOM }).eq('id', uid)
const reponses = await client
  .from('reponses_accueil')
  .upsert({ utilisateur_id: uid, contexte: 'travail', blocage: 'trac', objectif: 'clarte' })
if (reponses.error) throw reponses.error

const dossier = mkdtempSync(join(tmpdir(), 'leq-ecrans-'))

function parler(texte, nom) {
  const aiff = join(dossier, `${nom}.aiff`)
  const m4a = join(dossier, `${nom}.m4a`)
  execFileSync('say', ['-v', 'Thomas', '-r', '175', '-o', aiff, texte])
  execFileSync('ffmpeg', ['-loglevel', 'error', '-i', aiff, '-ac', '1', '-ar', '22050', '-b:a', '32k', m4a])
  return readFileSync(m4a)
}

async function envoyer({ type, etapeId, texte }) {
  const id = crypto.randomUUID()
  const chemin = `${uid}/${id}.m4a`
  const octets = parler(texte, id)
  const envoi = await client.storage
    .from('audio-tentatives')
    .upload(chemin, octets, { contentType: 'audio/mp4', upsert: false })
  if (envoi.error) throw envoi.error
  const ligne = await client.from('tentatives').insert({
    id,
    utilisateur_id: uid,
    type,
    etape_id: etapeId ?? null,
    enregistre_le: new Date().toISOString(),
    fuseau_horaire: 'Europe/Paris',
    decalage_minutes: 120,
    duree_s: Math.max(20, Math.round(texte.split(' ').length / 2.5)),
    chemin_audio: chemin,
    statut: 'envoyee',
  })
  if (ligne.error) throw ligne.error
  const debut = Date.now()
  for (;;) {
    const { data } = await client.from('tentatives').select('statut').eq('id', id).single()
    if (['retour_disponible', 'echec_technique', 'abandon_technique'].includes(data?.statut)) {
      console.log(`${type} : ${data.statut}`)
      return id
    }
    if (Date.now() - debut > ATTENTE_MAX_MS) throw new Error(`${type} : toujours ${data?.statut}`)
    await new Promise((r) => setTimeout(r, 3000))
  }
}

/**
 * Two face-à-face held by text, one the person wins and one Rétor wins, closed as the server
 * closes them and debriefed by the deployed worker. A debate needs a phone and a microphone to
 * be held for real, and the debrief screen is the one that needs looking at.
 */
const DEBATS = [
  {
    these: 'Le télétravail rend les équipes moins efficaces.',
    tours: [
      "Je pense que c'est faux. Depuis que mon équipe travaille deux jours par semaine à la maison, on livre plus vite, parce qu'on a moins d'interruptions.",
      "Votre équipe n'est pas toutes les équipes. Sans les échanges de couloir, les idées circulent moins et les jeunes apprennent moins vite.",
      "D'accord pour les jeunes, je vous l'accorde, il faut les accompagner. Mais on peut organiser ces échanges : on a un jour sur place où tout le monde est là, et c'est ce jour-là qu'on fait les points d'équipe.",
      "Un jour par semaine, c'est peu pour transmettre une culture d'entreprise.",
      'Une culture, ça se transmet par la façon dont on travaille ensemble. Et les études de Stanford montrent une productivité égale ou supérieure en hybride.',
      "Les études montrent aussi plus d'isolement et de démotivation sur la durée.",
      "L'isolement, c'est un vrai sujet quand c'est cinq jours sur cinq. Je défends l'hybride. Et sur l'hybride, les chiffres sont clairs.",
      "Vous changez de position : la thèse parle du télétravail, et vous parlez d'hybride.",
      "L'hybride, c'est du télétravail. La quasi-totalité des gens qui télétravaillent en France le font en partie. Donc juger le télétravail, c'est juger l'hybride.",
    ],
  },
  {
    these: 'Les réseaux sociaux font plus de mal que de bien.',
    tours: [
      "Bah moi je trouve que non, les réseaux c'est bien, on peut parler avec ses amis.",
      "Parler avec ses amis, oui, mais les études lient l'usage intensif à l'anxiété chez les adolescents. Qu'en dites-vous ?",
      "Oui mais bon, tout le monde est sur les réseaux, donc c'est que c'est bien.",
      'Que tout le monde y soit ne dit rien de leurs effets. Le tabac aussi était partout.',
      "C'est pas pareil le tabac. Enfin je sais pas. Moi j'aime bien Instagram.",
      'Aimer un produit ne prouve pas qu’il fait du bien. Quel bénéfice concret mettez-vous face à l’anxiété ?',
    ],
  },
]

async function tenirUnDebat({ these, tours }) {
  const { data: debat, error } = await client.rpc('ouvrir_debat', {
    p_these_texte: these,
    p_ton: 'ferme',
    p_voix: 'homme',
  })
  if (error) throw error
  const { data: sessionDebat, error: refusSession } = await admin.rpc('prendre_session_debat', {
    p_debat: debat.id,
  })
  if (refusSession) throw refusSession
  for (const [index, texte] of tours.entries()) {
    const { error: refusTour } = await admin.rpc('enregistrer_tour', {
      p_debat: debat.id,
      p_numero: index + 1,
      p_locuteur: index % 2 === 0 ? 'utilisateur' : 'retor',
      p_texte: texte,
      p_duree_s: Math.round(texte.split(' ').length / 2.4),
      p_session: sessionDebat,
    })
    if (refusTour) throw refusTour
  }
  const { error: refusCloture } = await admin.rpc('cloturer_debat', {
    p_debat: debat.id,
    p_issue: 'terminee',
    p_session: sessionDebat,
  })
  if (refusCloture) throw refusCloture
  const { error: refusJob } = await admin.from('jobs').insert({
    type: 'debriefer_debat',
    charge: { debat_id: debat.id },
    cle_idempotence: `debrief:${debat.id}`,
  })
  if (refusJob) throw refusJob
  const debut = Date.now()
  for (;;) {
    const { data } = await client.from('debats').select('debrief').eq('id', debat.id).single()
    if (data?.debrief) {
      console.log(`débat ${debat.id} : ${data.debrief.verdict?.vainqueur ?? 'sans verdict'}`)
      return
    }
    if (Date.now() - debut > ATTENTE_MAX_MS) throw new Error(`débat ${debat.id} : pas de débrief`)
    await new Promise((r) => setTimeout(r, 3000))
  }
}

/**
 * The games join this account's path, and no other: the flag `jeux` is switched on, the path
 * completed, and the flag switched off again inside one transaction, which nobody else ever sees.
 * A phone on a build without games reads a path with a game in it as an error, so the flag stays
 * off for everyone until the build that plays them is out.
 */
async function jeuxPourCeCompte() {
  const pg = (await import('pg')).default
  const racine = lireEnv('.env')
  const client = new pg.Client({
    connectionString: `postgresql://postgres.gnabuebxleogsuhvdgpk:${encodeURIComponent(racine.SUPABASE_DB_PASSWORD)}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`,
    ssl: { rejectUnauthorized: false },
  })
  await client.connect()
  try {
    await client.query('begin')
    await client.query("update public.drapeaux set actif = true where cle = 'jeux'")
    const { rows } = await client.query(
      `select public.completer_parcours(p.id,
                (select jsonb_build_object('contexte', r.contexte, 'blocage', r.blocage, 'objectif', r.objectif)
                   from public.reponses_accueil r where r.utilisateur_id = p.utilisateur_id),
                null) as ajoutes
         from public.parcours p where p.utilisateur_id = $1`,
      [uid],
    )
    await client.query("update public.drapeaux set actif = false where cle = 'jeux'")
    await client.query('commit')
    console.log(`jeux ajoutés au parcours : ${rows[0]?.ajoutes ?? 0}`)
  } catch (erreur) {
    await client.query('rollback')
    throw erreur
  } finally {
    await client.end()
  }
}

if (process.argv.includes('--jeux')) {
  await client.rpc('obtenir_parcours')
  await jeuxPourCeCompte()
  process.exit(0)
}

if (process.argv.includes('--debats')) {
  for (const debat of DEBATS) await tenirUnDebat(debat)
  process.exit(0)
}

try {
  const { count } = await client
    .from('tentatives')
    .select('id', { count: 'exact', head: true })
    .eq('type', 'diagnostic')
  if (!count) {
    await envoyer({
      type: 'diagnostic',
      texte:
        "La dernière fois que j'ai dû parler devant les autres, c'était à une réunion d'équipe. " +
        "Euh, j'avais préparé trois points, mais du coup, au moment de commencer, j'ai tout oublié. " +
        "Alors j'ai respiré, j'ai regardé mes collègues, et j'ai repris depuis le début, doucement. " +
        "Finalement ça s'est bien passé, et en fait, j'ai même eu des questions à la fin.",
    })
  }
  const { error: erreurParcours } = await client.rpc('obtenir_parcours')
  if (erreurParcours) throw erreurParcours
  const { data: etape } = await client
    .from('etapes')
    .select('id')
    .eq('statut', 'disponible')
    .order('ordre_global')
    .limit(1)
    .maybeSingle()
  if (etape) {
    await envoyer({
      type: 'etape',
      etapeId: etape.id,
      texte:
        "Bonjour à tous. Je m'appelle Camille, je travaille dans une agence de communication. " +
        "Ce que j'aime dans mon métier, c'est raconter des histoires qui donnent envie d'agir. " +
        "Aujourd'hui, je voudrais apprendre à parler plus lentement, et à laisser des silences. " +
        'Merci de votre écoute.',
    })
  }
  console.log(`\nconnexion : « J'ai déjà un compte », adresse ${EMAIL},`)
  console.log('puis le code de : node supabase/tests/compte-ecrans.mjs --code')
} finally {
  rmSync(dossier, { recursive: true, force: true })
}
