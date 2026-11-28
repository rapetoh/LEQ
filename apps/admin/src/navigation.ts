// The pages of the space, grouped by what Rebecca does on them. The menu, the quick search and
// the path above each page read this one list, so a page added here appears in all three.
import type { NomIcone } from './composants/Icone'
import { fr } from './fr'

export type PageNavigation = {
  vers: string
  libelle: string
  icone: NomIcone
  /** True for « / »: only the exact address is that page. */
  fin?: boolean
  /** Shown only while this switch is off: what La Ville replaced in the app. */
  sansDrapeau?: string
  /** Shown only while this switch is on. */
  avecDrapeau?: string
}

/** The switches the menu reads, by key. Unknown ones count as off. */
export type DrapeauxMenu = Readonly<Record<string, boolean>>

export type GroupeNavigation = { cle: string; libelle: string | null; pages: PageNavigation[] }

const n = fr.navigation

export const GROUPES: readonly GroupeNavigation[] = [
  {
    cle: 'accueil',
    libelle: null,
    pages: [{ vers: '/', libelle: n.accueil, icone: 'accueil', fin: true }],
  },
  {
    cle: 'parcours',
    libelle: n.groupes.parcours,
    pages: [
      // Rebecca took the défis out of the app when La Ville came (2026-10-24): with it on, their
      // pages leave the menu, and the grid, which still judges the Arène's takes and the duels,
      // moves next to them.
      { vers: '/defis', libelle: n.defis, icone: 'defis', sansDrapeau: 'ville' },
      { vers: '/exercices', libelle: n.exercices, icone: 'exercices', sansDrapeau: 'ville' },
      { vers: '/parcours', libelle: n.parcours, icone: 'parcours', sansDrapeau: 'ville' },
      { vers: '/grille', libelle: n.grille, icone: 'grille', sansDrapeau: 'ville' },
    ],
  },
  {
    cle: 'arene',
    libelle: n.groupes.arene,
    pages: [
      { vers: '/grille', libelle: n.grille, icone: 'grille', avecDrapeau: 'ville' },
      { vers: '/sujets', libelle: n.sujets, icone: 'sujets' },
      { vers: '/theses', libelle: n.theses, icone: 'theses' },
      { vers: '/moderation', libelle: n.moderation, icone: 'moderation' },
    ],
  },
  {
    cle: 'ville',
    libelle: n.groupes.ville,
    pages: [
      { vers: '/ville/creer', libelle: n.villeCreer, icone: 'villeCreer' },
      { vers: '/ville/scenes', libelle: n.villeScenes, icone: 'villeScenes' },
      { vers: '/ville/jeux', libelle: n.villeJeux, icone: 'villeJeux' },
      { vers: '/ville/lieux', libelle: n.villeLieux, icone: 'villeLieux' },
      { vers: '/ville/personnages', libelle: n.villePersonnages, icone: 'villePersonnages' },
    ],
  },
  {
    cle: 'communaute',
    libelle: n.groupes.communaute,
    pages: [
      { vers: '/recompenses', libelle: n.recompenses, icone: 'recompenses' },
      { vers: '/echanges', libelle: n.echanges, icone: 'echanges' },
      { vers: '/annonces', libelle: n.annonces, icone: 'annonces' },
      { vers: '/ateliers', libelle: n.ateliers, icone: 'ateliers' },
    ],
  },
  {
    cle: 'personnes',
    libelle: n.groupes.personnes,
    pages: [
      { vers: '/utilisateurs', libelle: n.utilisateurs, icone: 'utilisateurs' },
      // Always listed, like Modération: an open report stays reachable when the neighbourhood
      // is switched off.
      { vers: '/signalements', libelle: n.signalements, icone: 'signalements' },
      { vers: '/abonnements', libelle: n.abonnements, icone: 'abonnements' },
      { vers: '/exports', libelle: n.exports, icone: 'exports' },
    ],
  },
  {
    cle: 'reglages',
    libelle: n.groupes.reglages,
    pages: [
      { vers: '/configuration', libelle: n.configuration, icone: 'configuration' },
      { vers: '/drapeaux', libelle: n.drapeaux, icone: 'drapeaux' },
      { vers: '/formules', libelle: n.formules, icone: 'formules' },
    ],
  },
]

function visible(page: PageNavigation, drapeaux: DrapeauxMenu): boolean {
  if (page.sansDrapeau && drapeaux[page.sansDrapeau] === true) return false
  if (page.avecDrapeau && drapeaux[page.avecDrapeau] !== true) return false
  return true
}

/** The menu as the switches make it: a group left with no page is not shown. */
export function groupesVisibles(drapeaux: DrapeauxMenu): GroupeNavigation[] {
  return GROUPES.map((g) => ({ ...g, pages: g.pages.filter((p) => visible(p, drapeaux)) })).filter(
    (g) => g.pages.length > 0,
  )
}

export function pagesVisibles(
  drapeaux: DrapeauxMenu,
): (PageNavigation & { groupe: string | null })[] {
  return groupesVisibles(drapeaux).flatMap((g) => g.pages.map((p) => ({ ...p, groupe: g.libelle })))
}

export const PAGES: readonly (PageNavigation & { groupe: string | null })[] = pagesVisibles({})

/**
 * The page an address belongs to: the exact one, else the one it sits under (« /defis/12 »). A
 * page the menu hides still has its name above it, under the group it had.
 */
export function pageDe(
  chemin: string,
  drapeaux: DrapeauxMenu = {},
): (PageNavigation & { groupe: string | null }) | null {
  const correspond = (p: PageNavigation) =>
    p.fin ? chemin === p.vers : chemin === p.vers || chemin.startsWith(`${p.vers}/`)
  return pagesVisibles(drapeaux).find(correspond) ?? PAGES.find(correspond) ?? null
}

/** The pages a search keeps: every word typed found in the name or the group, accents aside. */
export function chercherPages(
  terme: string,
  drapeaux: DrapeauxMenu = {},
): (PageNavigation & { groupe: string | null })[] {
  const pages = pagesVisibles(drapeaux)
  const plier = (t: string) =>
    t
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  const mots = plier(terme).split(/\s+/).filter(Boolean)
  if (mots.length === 0) return pages
  return pages.filter((p) => {
    const texte = plier(`${p.libelle} ${p.groupe ?? ''}`)
    return mots.every((m) => texte.includes(m))
  })
}
