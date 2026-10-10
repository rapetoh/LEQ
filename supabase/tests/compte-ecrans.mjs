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

const EMAIL = 'ecrans.simulateur@liebeneloquence.com'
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
