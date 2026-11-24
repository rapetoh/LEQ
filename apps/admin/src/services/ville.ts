import { z } from 'zod'
import {
  ActiviteSchema,
  CarriereSchema,
  LieuSchema,
  PersonnageSchema,
  ReponseDicteeActiviteSchema,
  ReponseDicteeLieuSchema,
  ReponseDicteePersonnageSchema,
  ReponseDicteeSceneSchema,
  ScenarioRowSchema,
  type Activite,
  type BrouillonScene,
  type Carriere,
  type FicheActivite,
  type FicheLieu,
  type FichePersonnage,
  type Lieu,
  type Ouverture,
  type Personnage,
  type ReponseDicteeActivite,
  type ReponseDicteeLieu,
  type ReponseDicteePersonnage,
  type ReponseDicteeScene,
  type Scenario,
  type ScenarioRow,
} from '@leq/domaine'
import {
  cleActivite,
  nombresScenes,
  type NombreScenes,
  type ValeurActivite,
} from '../modele/activites'
import { cleLibre } from '../modele/defis'
import { demanderAssistant, type EntreeAssistant } from './assistant'
import { supabase } from './supabase'

// La Ville, as the admin reads and writes it (docs/VILLE.md). RLS lets only the admin role
// write; a refused write comes back as zero rows, so an empty result is treated as a failure.

export const clesVille = {
  lieux: ['ville', 'lieux'],
  activites: ['ville', 'activites'],
  nombresScenes: ['ville', 'nombresScenes'],
  personnages: ['ville', 'personnages'],
  carrieres: ['ville', 'carrieres'],
  scenes: ['ville', 'scenes'],
  voix: ['ville', 'voix'],
} as const

function exigerLigne(data: unknown, quoi: string): void {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Aucune ligne modifiée pour ${quoi}. Vérifie le rôle admin dans le jeton et les règles RLS.`,
    )
  }
}

export async function chargerLieux(): Promise<Lieu[]> {
  const { data, error } = await supabase.from('lieux').select('*').order('ordre').order('cle')
  if (error) throw new Error(error.message)
  return z.array(LieuSchema).parse(data)
}

export async function chargerActivites(): Promise<Activite[]> {
  const { data, error } = await supabase.from('activites').select('*').order('lieu').order('ordre')
  if (error) throw new Error(error.message)
  return z.array(ActiviteSchema).parse(data)
}

export async function chargerPersonnages(): Promise<Personnage[]> {
  const { data, error } = await supabase.from('personnages').select('*').order('nom')
  if (error) throw new Error(error.message)
  return z.array(PersonnageSchema).parse(data)
}

export async function chargerCarrieres(): Promise<Carriere[]> {
  const { data, error } = await supabase
    .from('carrieres')
    .select('cle, nom, lieu, rangs')
    .order('cle')
  if (error) throw new Error(error.message)
  return z.array(CarriereSchema).parse(data)
}

/**
 * The scenes everyone can play. A private one (« Ton vrai rendez-vous ») is a person's own
 * moment and is never listed here.
 */
export async function chargerScenes(): Promise<ScenarioRow[]> {
  const { data, error } = await supabase
    .from('scenarios')
    .select(
      'id, cle, activite_id, titre, contenu, origine, proprietaire_id, publie_le, provisoire, actif',
    )
    .is('proprietaire_id', null)
    .order('cree_le')
  if (error) throw new Error(error.message)
  return z.array(ScenarioRowSchema).parse(data)
}

/**
 * How many scenes each game holds, private ones apart. Read by pages of a thousand rows, the
 * most the database answers at once, so the count stays right as the bank grows.
 */
export async function chargerNombresScenes(): Promise<Map<string, NombreScenes>> {
  const PAGE = 1000
  const lignes: Array<{ activite_id: string; proprietaire_id: string | null }> = []
  for (let debut = 0; ; debut += PAGE) {
    const { data, error } = await supabase
      .from('scenarios')
      .select('activite_id, proprietaire_id')
      .order('id')
      .range(debut, debut + PAGE - 1)
    if (error) throw new Error(error.message)
    const page = z
      .array(z.object({ activite_id: z.string(), proprietaire_id: z.string().nullable() }))
      .parse(data)
    lignes.push(...page)
    if (page.length < PAGE) break
  }
  return nombresScenes(lignes)
}

/** The voices the characters already speak with, to choose from. */
export async function chargerVoix(): Promise<string[]> {
  const { data, error } = await supabase.from('personnages').select('voix')
  if (error) throw new Error(error.message)
  const voix = z.array(z.object({ voix: z.string() })).parse(data)
  return [...new Set(voix.map((v) => v.voix))].sort((a, b) => a.localeCompare(b, 'fr'))
}

/**
 * Her description of a scene, turned into a draft; with `brouillon`, her new words answer its
 * questions or change it, and the draft comes back whole. `activite` is the activity she chose.
 */
export function dicterScene(
  entree: EntreeAssistant,
  contexte: { brouillon: BrouillonScene | null; activite: string | null },
): Promise<ReponseDicteeScene> {
  const parametres: Record<string, unknown> = {}
  if (contexte.brouillon) parametres.brouillon = contexte.brouillon
  if (contexte.activite) parametres.activite = contexte.activite
  return demanderAssistant('scene', { ...entree, parametres }, ReponseDicteeSceneSchema)
}

/** Her words about a place, and the place as the dialog holds it, back with her change made. */
export function dicterLieu(entree: EntreeAssistant, lieu: FicheLieu): Promise<ReponseDicteeLieu> {
  return demanderAssistant('lieu', { ...entree, parametres: { lieu } }, ReponseDicteeLieuSchema)
}

/**
 * Her words about a game, and the game as the dialog holds it, back with her change made; with
 * no game, the new one she described. `mecaniqueFixe` keeps the type of a game that has scenes.
 */
export function dicterActivite(
  entree: EntreeAssistant,
  contexte: { activite: FicheActivite | null; mecaniqueFixe: boolean },
): Promise<ReponseDicteeActivite> {
  const parametres: Record<string, unknown> = contexte.activite
    ? { activite: contexte.activite, mecaniqueFixe: contexte.mecaniqueFixe }
    : {}
  return demanderAssistant('activite', { ...entree, parametres }, ReponseDicteeActiviteSchema)
}

/** Her words about a character, and the character as the dialog holds it, back changed. */
export function dicterPersonnage(
  entree: EntreeAssistant,
  personnage: FichePersonnage,
): Promise<ReponseDicteePersonnage> {
  return demanderAssistant(
    'personnage',
    { ...entree, parametres: { personnage } },
    ReponseDicteePersonnageSchema,
  )
}

const EcouteSchema = z.object({ audio: z.string() })

/** A line said in a voice, to hear it before choosing it. */
export async function ecouterVoix(voix: string, texte: string): Promise<Blob> {
  const { audio } = await demanderAssistant(
    'ecoute',
    { audio: null, texte: '', parametres: { voix, texte } },
    EcouteSchema,
  )
  const octets = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0))
  return new Blob([octets], { type: 'audio/mpeg' })
}

/**
 * Publishes the scene she wrote: hers (`rebecca`), final, live now. Its key is taken from the
 * title and made free among every scene's, private ones included.
 */
export async function publierScene(publication: {
  brouillon: BrouillonScene
  activiteId: string
  creePar: string | null
}): Promise<ScenarioRow> {
  const { brouillon, activiteId, creePar } = publication
  const base = cleLibre(brouillon.titre, [], 'scene')
  const { data: prises, error: erreurCles } = await supabase
    .from('scenarios')
    .select('cle')
    .like('cle', `${base}%`)
  if (erreurCles) throw new Error(erreurCles.message)
  const cle = cleLibre(
    brouillon.titre,
    z
      .array(z.object({ cle: z.string() }))
      .parse(prises)
      .map((p) => p.cle),
    'scene',
  )
  const { data, error } = await supabase
    .from('scenarios')
    .insert({
      cle,
      activite_id: activiteId,
      titre: brouillon.titre,
      contenu: brouillon.scenario,
      origine: 'rebecca',
      provisoire: false,
      actif: true,
      cree_par: creePar,
    })
    .select(
      'id, cle, activite_id, titre, contenu, origine, proprietaire_id, publie_le, provisoire, actif',
    )
    .single()
  if (error) throw new Error(error.message)
  return ScenarioRowSchema.parse(data)
}

export type ModificationScene = {
  id: string
  valeur: { titre?: string; contenu?: Scenario; actif?: boolean; provisoire?: boolean }
}

export async function modifierScene(modification: ModificationScene): Promise<void> {
  const { data, error } = await supabase
    .from('scenarios')
    .update(modification.valeur)
    .eq('id', modification.id)
    .select('id')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'cette scène')
}

export type ModificationLieu = {
  cle: string
  valeur: {
    nom: string
    description: string
    ouverture: Ouverture
    porte: boolean
    ordre: number
    actif: boolean
    provisoire: false
  }
}

export async function modifierLieu(modification: ModificationLieu): Promise<void> {
  const { data, error } = await supabase
    .from('lieux')
    .update(modification.valeur)
    .eq('cle', modification.cle)
    .select('cle')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'ce lieu')
}

/**
 * Creates the game she wrote: hers, final. Its key is taken from the title and made free among
 * every game's; it never shows.
 */
export async function creerActivite(valeur: ValeurActivite): Promise<Activite> {
  const base = cleActivite(valeur.titre, [])
  const { data: prises, error: erreurCles } = await supabase
    .from('activites')
    .select('cle')
    .like('cle', `${base}%`)
  if (erreurCles) throw new Error(erreurCles.message)
  const cle = cleActivite(
    valeur.titre,
    z
      .array(z.object({ cle: z.string() }))
      .parse(prises)
      .map((p) => p.cle),
  )
  const { data, error } = await supabase
    .from('activites')
    .insert({ ...valeur, cle, provisoire: false })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return ActiviteSchema.parse(data)
}

export type ModificationActivite = {
  id: string
  /** Without `mecanique` once the game has scenes: every scene is written for its type. */
  valeur: Omit<ValeurActivite, 'mecanique'> & { mecanique?: ValeurActivite['mecanique'] }
}

export async function modifierActivite(modification: ModificationActivite): Promise<void> {
  const { data, error } = await supabase
    .from('activites')
    .update({ ...modification.valeur, provisoire: false })
    .eq('id', modification.id)
    .select('id')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'ce jeu')
}

export type ModificationPersonnage = {
  cle: string
  valeur: { nom: string; role: string; caractere: string; voix: string; provisoire: false }
}

export async function modifierPersonnage(modification: ModificationPersonnage): Promise<void> {
  const { data, error } = await supabase
    .from('personnages')
    .update(modification.valeur)
    .eq('cle', modification.cle)
    .select('cle')
  if (error) throw new Error(error.message)
  exigerLigne(data, 'ce personnage')
}
