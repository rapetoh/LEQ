// Pure model of the games of La Ville in the admin (« Jeux », table `activites`): how many
// scenes each holds, the list by place, the form of a game, its key and its default position.
// No I/O.
import { texteFr } from './texte'
import {
  COMPETENCES_VILLE,
  LONGUEURS_ACTIVITE,
  MecaniqueSchema,
  type Activite,
  type CompetenceVille,
  type FicheActivite,
  type Lieu,
  type Mecanique,
} from '@leq/domaine'

import { cleLibre } from './defis'
import { verifierTexte, type ErreurTexte } from './ville'

// ── The scenes of each game ───────────────────────────────────────────────────────────────

export type NombreScenes = {
  /** The scenes everyone plays: the count the list shows. */
  publiques: number
  /** Every scene written for the game, a person's private one included. */
  total: number
}

const AUCUNE: NombreScenes = { publiques: 0, total: 0 }

export function nombresScenes(
  scenes: ReadonlyArray<{ activite_id: string; proprietaire_id: string | null }>,
): Map<string, NombreScenes> {
  const parJeu = new Map<string, NombreScenes>()
  for (const s of scenes) {
    const avant = parJeu.get(s.activite_id) ?? AUCUNE
    parJeu.set(s.activite_id, {
      publiques: avant.publiques + (s.proprietaire_id === null ? 1 : 0),
      total: avant.total + 1,
    })
  }
  return parJeu
}

export function scenesDe(nombres: ReadonlyMap<string, NombreScenes>, id: string): NombreScenes {
  return nombres.get(id) ?? AUCUNE
}

// ── The list ──────────────────────────────────────────────────────────────────────────────

export type GroupeJeux = {
  /** The place's key, or empty for games whose place is unknown. */
  cle: string
  lieu: Lieu | null
  jeux: Activite[]
}

const plier = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * The games by place, in the order of the city, each place's games by position then title.
 * Every place has its group, an empty one included, so a place with no game shows; a search
 * keeps the games whose title or line holds every word typed (accents aside), and only the
 * places that have one.
 */
export function grouperJeux(
  activites: readonly Activite[],
  lieux: readonly Lieu[],
  recherche: string,
): GroupeJeux[] {
  const mots = plier(recherche).split(/\s+/).filter(Boolean)
  const gardes = activites
    .filter((a) => {
      const texte = plier(`${a.titre} ${a.description}`)
      return mots.every((m) => texte.includes(m))
    })
    .sort((x, y) => x.ordre - y.ordre || x.titre.localeCompare(y.titre, 'fr'))
  const lieuxTries = [...lieux].sort((x, y) => x.ordre - y.ordre || x.cle.localeCompare(y.cle))
  const groupes: GroupeJeux[] = lieuxTries.map((lieu) => ({
    cle: lieu.cle,
    lieu,
    jeux: gardes.filter((a) => a.lieu === lieu.cle),
  }))
  const connus = new Set(lieux.map((l) => l.cle))
  const sansLieu = gardes.filter((a) => !connus.has(a.lieu))
  if (sansLieu.length > 0) groupes.push({ cle: '', lieu: null, jeux: sansLieu })
  return mots.length > 0 ? groupes.filter((g) => g.jeux.length > 0) : groupes
}

// ── The form ──────────────────────────────────────────────────────────────────────────────

export type SaisieActivite = {
  lieu: string
  mecanique: Mecanique | ''
  titre: string
  description: string
  competences: CompetenceVille[]
  ordre: string
  actif: boolean
}

export type ErreurActivite = ErreurTexte | 'entier' | 'lieu' | 'mecanique' | 'competences'

export type ValeurActivite = {
  lieu: string
  mecanique: Mecanique
  titre: string
  description: string
  competences: CompetenceVille[]
  ordre: number
  actif: boolean
}

/** The position after the place's last game: a new game goes at the end. */
export function ordreSuivant(activites: readonly Activite[], lieu: string): number {
  const ordres = activites.filter((a) => a.lieu === lieu).map((a) => a.ordre)
  return ordres.length === 0 ? 1 : Math.max(...ordres) + 1
}

/** A new game: live once it has a scene, in the place given if any. */
export function saisieVierge(activites: readonly Activite[], lieu = ''): SaisieActivite {
  return {
    lieu,
    mecanique: '',
    titre: '',
    description: '',
    competences: [],
    ordre: lieu === '' ? '' : String(ordreSuivant(activites, lieu)),
    actif: true,
  }
}

const enListe = (competences: readonly string[]): CompetenceVille[] =>
  COMPETENCES_VILLE.filter((c) => competences.includes(c))

export function saisieDepuisActivite(a: Activite): SaisieActivite {
  const mecanique = MecaniqueSchema.safeParse(a.mecanique)
  return {
    lieu: a.lieu,
    mecanique: mecanique.success ? mecanique.data : '',
    titre: a.titre,
    description: a.description,
    competences: enListe(a.competences),
    ordre: String(a.ordre),
    actif: a.actif,
  }
}

/**
 * Another place chosen for a new game: its position follows the new place's last game, unless
 * she typed one of her own.
 */
export function avecLieu(
  saisie: SaisieActivite,
  lieu: string,
  activites: readonly Activite[],
  creation: boolean,
): SaisieActivite {
  if (!creation || lieu === saisie.lieu) return { ...saisie, lieu }
  const proposee = saisie.lieu === '' ? '' : String(ordreSuivant(activites, saisie.lieu))
  const ordre =
    saisie.ordre.trim() === '' || saisie.ordre === proposee
      ? String(ordreSuivant(activites, lieu))
      : saisie.ordre
  return { ...saisie, lieu, ordre }
}

/** Her words put in the form: the game as the assistant returns it, her position and switch kept. */
export function avecFiche(
  saisie: SaisieActivite,
  fiche: FicheActivite,
  activites: readonly Activite[],
  creation: boolean,
): SaisieActivite {
  const placee = avecLieu(saisie, fiche.lieu, activites, creation)
  return {
    ...placee,
    mecanique: fiche.mecanique,
    titre: fiche.titre,
    description: fiche.description,
    competences: enListe(fiche.competences),
  }
}

/** The game as the form holds it, for her next words; a blank field sends what was saved. */
export function ficheDepuisSaisie(saisie: SaisieActivite, enregistree: Activite): FicheActivite {
  const mecanique = MecaniqueSchema.safeParse(saisie.mecanique || enregistree.mecanique)
  return {
    lieu: saisie.lieu || enregistree.lieu,
    mecanique: mecanique.success ? mecanique.data : 'dialoguer',
    titre: texteFr(saisie.titre) || enregistree.titre,
    description: texteFr(saisie.description) || enregistree.description,
    competences:
      saisie.competences.length > 0 ? saisie.competences : enListe(enregistree.competences),
  }
}

/**
 * A new game as the form holds it, for her next words once it has a place, a type and a title;
 * null before, when what she says describes the game from nothing.
 */
export function ficheEnCours(saisie: SaisieActivite): FicheActivite | null {
  if (saisie.lieu === '' || saisie.mecanique === '' || saisie.titre.trim() === '') return null
  return {
    lieu: saisie.lieu,
    mecanique: saisie.mecanique,
    titre: texteFr(saisie.titre),
    description: texteFr(saisie.description),
    competences: saisie.competences,
  }
}

export function basculerCompetence(
  competences: readonly CompetenceVille[],
  competence: CompetenceVille,
): CompetenceVille[] {
  return competences.includes(competence)
    ? competences.filter((c) => c !== competence)
    : enListe([...competences, competence])
}

const entier = (t: string): number | null => (/^-?\d+$/.test(t.trim()) ? Number(t.trim()) : null)

export function validerActivite(
  saisie: SaisieActivite,
  lieux: readonly string[],
):
  | { ok: true; valeur: ValeurActivite }
  | { ok: false; erreurs: Partial<Record<keyof SaisieActivite, ErreurActivite>> } {
  const erreurs: Partial<Record<keyof SaisieActivite, ErreurActivite>> = {}
  if (!lieux.includes(saisie.lieu)) erreurs.lieu = 'lieu'
  if (saisie.mecanique === '') erreurs.mecanique = 'mecanique'
  const titre = verifierTexte(saisie.titre, LONGUEURS_ACTIVITE.titre)
  if (titre.erreur) erreurs.titre = titre.erreur
  const description = verifierTexte(saisie.description, LONGUEURS_ACTIVITE.description)
  if (description.erreur) erreurs.description = description.erreur
  if (saisie.competences.length === 0) erreurs.competences = 'competences'
  const ordre = entier(saisie.ordre)
  if (ordre === null) erreurs.ordre = 'entier'
  if (Object.keys(erreurs).length > 0 || saisie.mecanique === '' || ordre === null)
    return { ok: false, erreurs }
  return {
    ok: true,
    valeur: {
      lieu: saisie.lieu,
      mecanique: saisie.mecanique,
      titre: titre.valeur.replace(/\.$/, ''),
      description: description.valeur,
      competences: enListe(saisie.competences),
      ordre,
      actif: saisie.actif,
    },
  }
}

/** A key no other game holds, from the title: it names the row for ever and is never shown. */
export function cleActivite(titre: string, prises: readonly string[]): string {
  return cleLibre(titre, prises, 'jeu')
}
