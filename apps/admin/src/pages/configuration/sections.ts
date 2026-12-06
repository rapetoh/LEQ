// Groups configuration keys into the sections of the page, and says how each one is shown.
// Labels live in fr.ts. A key that belongs to no section lands in "autres", so a new key is
// never hidden; a retired key is never shown.

export const SECTIONS = [
  'points',
  'ville',
  'parcours',
  'diagnostic',
  'analyse',
  'serie',
  'arene',
  'faceAFace',
  'annonces',
  'rebecca',
  'nettoyage',
  'autres',
] as const
export type Section = (typeof SECTIONS)[number]

const CLES_PAR_SECTION: Record<Exclude<Section, 'autres'>, readonly string[]> = {
  points: [
    'points_par_defi',
    'points_par_partie_ville',
    'points_par_vote',
    'points_podium_arene_1',
    'points_podium_arene_2',
    'points_podium_arene_3',
  ],
  ville: ['ville_tout_ouvert', 'defis_quartier_en_attente_max'],
  parcours: [
    'essais_max_etape_par_jour',
    'duree_etape_min_s',
    'seuil_reussite_defaut',
    'validation_sans_grille',
  ],
  diagnostic: ['duree_diagnostic_min_s', 'duree_diagnostic_max_s'],
  analyse: ['note_max_prestation', 'poids_jugement', 'poids_mesure', 'mots_bequilles'],
  serie: ['heure_alerte_serie', 'recuperations_serie_par_mois'],
  arene: [
    'duree_sujet_arene_jours',
    'prises_ecoutees_par_jour',
    'duree_duel_heures',
    'plafond_duree_duel_gratuit_s',
    'plafond_duree_duel_complet_s',
  ],
  faceAFace: ['reprise_debat_minutes', 'silence_fin_tour_debat_ms'],
  annonces: ['plafond_annonces_par_mois'],
  rebecca: ['lien_reservation_rebecca'],
  nettoyage: ['purge_anonymes_heures', 'expiration_file_locale_jours', 'balayage_audio_heures'],
}

/**
 * Keys still in the table that nothing reads any more: what a person may do per day and per
 * month is set on each formula since 2026-09-12 (page Formules). Shown here, they let Rebecca
 * change a number that changed nothing.
 */
export const CLES_RETIREES: readonly string[] = [
  'etapes_par_jour_gratuit',
  'etapes_par_jour_complet',
  'quota_face_a_face_gratuit',
  'quota_face_a_face_complet',
  'duree_face_a_face_gratuit_s',
  'duree_face_a_face_complet_s',
]

/**
 * How a stored number is shown: `facteur` turns the stored unit into the one people use (hours
 * into days, milliseconds into seconds, a share into a percentage). A list is edited as words
 * separated by commas, never as JSON. A long text takes the whole width of the row.
 */
export const AFFICHAGE: Readonly<
  Record<string, { facteur?: number; liste?: boolean; long?: boolean }>
> = {
  purge_anonymes_heures: { facteur: 1 / 24 },
  silence_fin_tour_debat_ms: { facteur: 1 / 1000 },
  poids_jugement: { facteur: 100 },
  poids_mesure: { facteur: 100 },
  mots_bequilles: { liste: true },
  // A document, not a value: written over several paragraphs, read across the whole row.
  reglement_concours: { long: true },
}

/**
 * Settings that only drive the défis: the path, its steps and their takes. Rebecca took the défis
 * out of the app when La Ville came (2026-10-24), so with the switch « ville » on they change
 * nothing a person can see, and the page does not offer them. The rows stay in the table and come
 * back the day the switch goes off.
 */
export const CLES_DEFIS: readonly string[] = [
  'points_par_defi',
  'essais_max_etape_par_jour',
  'duree_etape_min_s',
  'seuil_reussite_defaut',
  'validation_sans_grille',
]

/** Settings edited on another page of the space, never listed here. */
export const CLES_AILLEURS: readonly string[] = [
  // The rules of the weeks worth a prize, written next to the prizes on « Sujets de l'Arène ».
  'reglement_concours',
]

export function sectionDeCle(cle: string): Section {
  for (const section of SECTIONS) {
    if (section === 'autres') continue
    if (CLES_PAR_SECTION[section].includes(cle)) return section
  }
  return 'autres'
}

/** Sorts keys in the order of their section, unknown keys last in alphabetical order. */
export function trierCles(cles: readonly string[]): string[] {
  const rang = new Map(
    Object.values(CLES_PAR_SECTION)
      .flat()
      .map((cle, index) => [cle, index]),
  )
  return [...cles].sort((a, b) => {
    const ra = rang.get(a)
    const rb = rang.get(b)
    if (ra !== undefined && rb !== undefined) return ra - rb
    if (ra !== undefined) return -1
    if (rb !== undefined) return 1
    return a.localeCompare(b, 'fr')
  })
}
