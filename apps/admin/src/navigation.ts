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
}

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
      { vers: '/defis', libelle: n.defis, icone: 'defis' },
      { vers: '/exercices', libelle: n.exercices, icone: 'exercices' },
      { vers: '/parcours', libelle: n.parcours, icone: 'parcours' },
      { vers: '/grille', libelle: n.grille, icone: 'grille' },
    ],
  },
  {
    cle: 'arene',
    libelle: n.groupes.arene,
    pages: [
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

export const PAGES: readonly (PageNavigation & { groupe: string | null })[] = GROUPES.flatMap((g) =>
  g.pages.map((p) => ({ ...p, groupe: g.libelle })),
)

/** The page an address belongs to: the exact one, else the one it sits under (« /defis/12 »). */
export function pageDe(chemin: string): (PageNavigation & { groupe: string | null }) | null {
  return (
    PAGES.find((p) =>
      p.fin ? chemin === p.vers : chemin === p.vers || chemin.startsWith(`${p.vers}/`),
    ) ?? null
  )
}

/** The pages a search keeps: every word typed found in the name or the group, accents aside. */
export function chercherPages(terme: string): typeof PAGES {
  const plier = (t: string) =>
    t
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  const mots = plier(terme).split(/\s+/).filter(Boolean)
  if (mots.length === 0) return PAGES
  return PAGES.filter((p) => {
    const texte = plier(`${p.libelle} ${p.groupe ?? ''}`)
    return mots.every((m) => texte.includes(m))
  })
}
