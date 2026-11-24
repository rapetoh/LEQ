// Pure model of La Ville in the admin: the 3D page's commands built from a scene, the state a
// scene shows in the list, the filters, and the forms of the scenes, places and characters.
import {
  APPARENCE_TOI_PAR_DEFAUT,
  CLE_TOI,
  LONGUEURS_BLOQUANTES,
  LONGUEURS_SCENARIO,
  longueursDepassees,
  OuvertureSchema,
  ScenarioSchema,
  TIRETS,
  typographieVille,
  type Activite,
  type ApparenceVille,
  type Depassement,
  type EtapeScene,
  type Lieu,
  type Ouverture,
  type ReponseDicteeScene,
  type Scenario,
  type ScenarioRow,
} from '@leq/domaine'
import type { Acteur, Apparence, Commande } from '@leq/ville/protocole'

// ── The 3D page ───────────────────────────────────────────────────────────────────────────

/** A look as the page reads it: the fields left out are absent, never undefined. */
export function versApparence(a: ApparenceVille): Apparence {
  return Object.fromEntries(
    Object.entries(a).filter(([, v]) => v !== undefined),
  ) as unknown as Apparence
}

/**
 * The decor of a stage, with its cast dressed as the database says and « toi » in the city's
 * default look. Rebecca previews in daylight. A character the database does not know is left out,
 * as the phone leaves it out.
 */
export function commandeDecor(
  mise: Scenario['decor'],
  apparences: ReadonlyMap<string, ApparenceVille>,
): Commande {
  const acteurs: Acteur[] = []
  for (const d of mise.distribution) {
    const apparence =
      d.personnage === CLE_TOI ? APPARENCE_TOI_PAR_DEFAUT : apparences.get(d.personnage)
    if (apparence)
      acteurs.push({ cle: d.personnage, place: d.place, apparence: versApparence(apparence) })
  }
  return {
    type: 'decor',
    decor: mise.cle,
    acteurs,
    moment: 'jour',
    ...(mise.vue ? { vue: mise.vue } : {}),
    options: mise.options,
  }
}

/** One character alone, face to the camera: the portrait decor and its single place. */
export function commandePortrait(cle: string, apparence: ApparenceVille): Commande {
  return {
    type: 'decor',
    decor: 'portrait',
    acteurs: [{ cle, place: 'modele', apparence: versApparence(apparence) }],
    moment: 'jour',
    vue: 'face',
  }
}

// ── Lengths ───────────────────────────────────────────────────────────────────────────────

/** Over these the scene does not reach the phones; the rest is for a second look. */
export function partagerDepassements(titre: string, scenario: Scenario) {
  const tous = longueursDepassees(titre, scenario)
  return {
    bloquants: tous.filter((d) => LONGUEURS_BLOQUANTES.includes(d.champ)),
    autres: tous.filter((d) => !LONGUEURS_BLOQUANTES.includes(d.champ)),
  } satisfies Record<string, Depassement[]>
}

// ── The list of scenes ────────────────────────────────────────────────────────────────────

export type EtatScene = 'provisoire' | 'validee' | 'rebecca' | 'generateur'

/** One badge per scene: where it comes from, and for the bank whether it is still provisional. */
export function etatScene(scene: Pick<ScenarioRow, 'origine' | 'provisoire'>): EtatScene {
  if (scene.origine === 'rebecca') return 'rebecca'
  if (scene.origine === 'generateur') return 'generateur'
  return scene.provisoire ? 'provisoire' : 'validee'
}

const plier = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export type FiltreScenes = {
  lieu: string
  activite: string
  recherche: string
  /** One state only; empty or absent for every state. */
  etat?: EtatScene | ''
}

/**
 * The scenes of a place, of an activity, in one state, whose title holds every word typed
 * (accents aside).
 */
export function filtrerScenes(
  scenes: readonly ScenarioRow[],
  activites: readonly Activite[],
  filtre: FiltreScenes,
): ScenarioRow[] {
  const parId = new Map(activites.map((a) => [a.id, a]))
  const mots = plier(filtre.recherche).split(/\s+/).filter(Boolean)
  return scenes.filter((s) => {
    const activite = parId.get(s.activite_id)
    if (filtre.activite !== '' && activite?.cle !== filtre.activite) return false
    if (filtre.lieu !== '' && activite?.lieu !== filtre.lieu) return false
    if (filtre.etat && etatScene(s) !== filtre.etat) return false
    const titre = plier(s.titre)
    return mots.every((m) => titre.includes(m))
  })
}

/** The states the scenes are in, in a fixed order, each once. */
export function etatsPresents(scenes: readonly ScenarioRow[]): EtatScene[] {
  const presents = new Set(scenes.map(etatScene))
  return (['provisoire', 'validee', 'rebecca', 'generateur'] as const).filter((e) =>
    presents.has(e),
  )
}

export type GroupeScenes = {
  /** The place's key, or empty for scenes whose activity is unknown. */
  cle: string
  lieu: Lieu | null
  total: number
  activites: Array<{ cle: string; activite: Activite | null; scenes: ScenarioRow[] }>
}

/**
 * Scenes already in the order of the city, grouped by place then by activity, so the place and
 * the activity are said once above their scenes rather than on every line.
 */
export function grouperScenes(
  scenes: readonly ScenarioRow[],
  activites: readonly Activite[],
  lieux: readonly Lieu[],
): GroupeScenes[] {
  const parId = new Map(activites.map((a) => [a.id, a]))
  const parCle = new Map(lieux.map((l) => [l.cle, l]))
  const groupes: GroupeScenes[] = []
  for (const scene of scenes) {
    const activite = parId.get(scene.activite_id) ?? null
    const cle = activite?.lieu ?? ''
    let groupe = groupes.at(-1)
    if (!groupe || groupe.cle !== cle) {
      groupe = { cle, lieu: parCle.get(cle) ?? null, total: 0, activites: [] }
      groupes.push(groupe)
    }
    const cleActivite = activite?.cle ?? ''
    let sous = groupe.activites.at(-1)
    if (!sous || sous.cle !== cleActivite) {
      sous = { cle: cleActivite, activite, scenes: [] }
      groupe.activites.push(sous)
    }
    sous.scenes.push(scene)
    groupe.total += 1
  }
  return groupes
}

/** A saved scene opened as a draft: what the creator shows, before she says anything. */
export function reponseDepuisScene(
  scene: Pick<ScenarioRow, 'titre' | 'contenu'>,
  activite: string,
): ReponseDicteeScene {
  return {
    texte: '',
    brouillon: { titre: scene.titre, activite, scenario: scene.contenu },
    questions: [],
    incompris: [],
    alertes: [],
    corrections: [],
  }
}

/** The scenes in the order of the city: place, then activity, then title. */
export function trierScenes(
  scenes: readonly ScenarioRow[],
  activites: readonly Activite[],
  ordreLieux: ReadonlyMap<string, number>,
): ScenarioRow[] {
  const parId = new Map(activites.map((a) => [a.id, a]))
  const rang = (s: ScenarioRow) => {
    const a = parId.get(s.activite_id)
    return [ordreLieux.get(a?.lieu ?? '') ?? 999, a?.ordre ?? 999] as const
  }
  return [...scenes].sort((x, y) => {
    const [lx, ax] = rang(x)
    const [ly, ay] = rang(y)
    return lx - ly || ax - ay || x.titre.localeCompare(y.titre, 'fr')
  })
}

// ── Checking a text she typed ─────────────────────────────────────────────────────────────

export type ErreurTexte = 'requis' | 'long' | 'tiret'

/** A text she typed, with the city's typography, and what is wrong with it. */
export function verifierTexte(
  brut: string,
  max: number | null,
): { valeur: string; erreur: ErreurTexte | null } {
  const valeur = typographieVille(brut.trim())
  if (valeur === '') return { valeur, erreur: 'requis' }
  if (TIRETS.test(valeur)) return { valeur, erreur: 'tiret' }
  if (max !== null && valeur.length > max) return { valeur, erreur: 'long' }
  return { valeur, erreur: null }
}

// ── Editing a scene ───────────────────────────────────────────────────────────────────────

/** What a text inside a step is, for its label: the advice after a question, a card's situation… */
export type GenreTexteEtape =
  | 'conseilQuestion'
  | 'explicationPassage'
  | 'pourquoiMorceau'
  | 'situationCarte'
  | 'pourquoiCarte'
  | 'questionManche'
  | 'explicationVersion'
  | 'explicationManche'
  | 'explicationElement'

/** A text inside a step she may reword, by its path from the step, with its item numbers. */
export type TexteEtape = {
  chemin: string
  genre: GenreTexteEtape
  /** The item (and sub-item) it belongs to, counted from 1, for the label. */
  numeros: readonly number[]
  valeur: string
  /** What the phone shows of it; the counter turns red past it. */
  max: number
}

/**
 * The texts of a step worth rewording besides its consigne and conseil: the advice after each
 * question, the explanations shown after a choice, a card's situation, a round's question. The
 * answers, the keys and the order of a step are what makes it play, and stay as written.
 */
export function textesEtape(etape: EtapeScene): TexteEtape[] {
  const L = LONGUEURS_SCENARIO
  switch (etape.mecanique) {
    case 'repondre':
      return etape.questions.map((q, j) => ({
        chemin: `questions.${j}.conseil`,
        genre: 'conseilQuestion',
        numeros: [j + 1],
        valeur: q.conseil,
        max: L.conseil,
      }))
    case 'couper':
      return etape.passages.flatMap((passage, j): TexteEtape[] => {
        // Each superfluous piece's reason, counted among the superfluous pieces of its passage.
        const raisons = passage.segments
          .map((seg, k) => ({ seg, k }))
          .filter(({ seg }) => seg.superflu)
          .flatMap(({ seg, k }, rang): TexteEtape[] =>
            seg.pourquoi === undefined
              ? []
              : [
                  {
                    chemin: `passages.${j}.segments.${k}.pourquoi`,
                    genre: 'pourquoiMorceau',
                    numeros: [j + 1, rang + 1],
                    valeur: seg.pourquoi,
                    max: L.pourquoi,
                  },
                ],
          )
        return [
          {
            chemin: `passages.${j}.explication`,
            genre: 'explicationPassage',
            numeros: [j + 1],
            valeur: passage.explication,
            max: L.explication,
          },
          ...raisons,
        ]
      })
    case 'reflexe':
      return etape.cartes.flatMap((carte, j): TexteEtape[] => [
        {
          chemin: `cartes.${j}.situation`,
          genre: 'situationCarte',
          numeros: [j + 1],
          valeur: carte.situation,
          max: L.situation_carte,
        },
        {
          chemin: `cartes.${j}.pourquoi`,
          genre: 'pourquoiCarte',
          numeros: [j + 1],
          valeur: carte.pourquoi,
          max: L.explication,
        },
      ])
    case 'ecouter_ton':
      return etape.manches.flatMap((m, j): TexteEtape[] => [
        {
          chemin: `manches.${j}.question`,
          genre: 'questionManche',
          numeros: [j + 1],
          valeur: m.question,
          max: L.question,
        },
        ...m.versions.map((v, k): TexteEtape => ({
          chemin: `manches.${j}.versions.${k}.explication`,
          genre: 'explicationVersion',
          numeros: [j + 1, k + 1],
          valeur: v.explication,
          max: L.explication,
        })),
      ])
    case 'lire_salle':
      return etape.manches.flatMap((m, j): TexteEtape[] => [
        {
          chemin: `manches.${j}.question`,
          genre: 'questionManche',
          numeros: [j + 1],
          valeur: m.question,
          max: L.question,
        },
        {
          chemin: `manches.${j}.explication`,
          genre: 'explicationManche',
          numeros: [j + 1],
          valeur: m.explication,
          max: L.explication,
        },
      ])
    case 'tri':
      return etape.elements.flatMap((el, j): TexteEtape[] =>
        el.explication === undefined
          ? []
          : [
              {
                chemin: `elements.${j}.explication`,
                genre: 'explicationElement',
                numeros: [j + 1],
                valeur: el.explication,
                max: L.explication,
              },
            ],
      )
    default:
      return []
  }
}

export type SaisieScene = {
  titre: string
  accroche: string
  situation: string
  etapes: Array<{ consigne: string; conseil: string | null; textes: TexteEtape[] }>
}

export function saisieDepuisScene(scene: Pick<ScenarioRow, 'titre' | 'contenu'>): SaisieScene {
  return {
    titre: scene.titre,
    accroche: scene.contenu.accroche,
    situation: scene.contenu.situation,
    etapes: scene.contenu.etapes.map((e) => ({
      consigne: e.consigne,
      conseil: 'conseil' in e ? e.conseil : null,
      textes: textesEtape(e),
    })),
  }
}

/** A copy of a step with a new text at a dotted path (`cartes.2.situation`). */
function avecTexte(etape: unknown, chemin: string, valeur: string): unknown {
  const copie: unknown = structuredClone(etape)
  const segments = chemin.split('.')
  let courant: unknown = copie
  for (const s of segments.slice(0, -1)) {
    if (courant === null || typeof courant !== 'object') return copie
    courant = (courant as Record<string, unknown>)[s]
  }
  const fin = segments[segments.length - 1]
  if (fin !== undefined && courant !== null && typeof courant === 'object')
    (courant as Record<string, unknown>)[fin] = valeur
  return copie
}

/** The fields of the form, by key: `titre`, `etapes.0.consigne`, `etapes.1.cartes.2.situation`. */
export type ErreursScene = Record<string, { code: ErreurTexte; max: number | null }>

/**
 * Her edits put back into the scene, checked field by field and then against the contract.
 * Only the titles and the three opening fields are held to their length: the bank is held to
 * the same three.
 */
export function validerSaisieScene(
  contenu: Scenario,
  saisie: SaisieScene,
):
  | { ok: true; valeur: { titre: string; contenu: Scenario } }
  | { ok: false; erreurs: ErreursScene; invalide: boolean } {
  const erreurs: ErreursScene = {}
  const lire = (cle: string, brut: string, max: number | null) => {
    const { valeur, erreur } = verifierTexte(brut, max)
    if (erreur) erreurs[cle] = { code: erreur, max }
    return valeur
  }
  const titre = lire('titre', saisie.titre, LONGUEURS_SCENARIO.titre)
  const accroche = lire('accroche', saisie.accroche, LONGUEURS_SCENARIO.accroche)
  const situation = lire('situation', saisie.situation, LONGUEURS_SCENARIO.situation)
  const etapes = contenu.etapes.map((etape, i) => {
    const s = saisie.etapes[i]
    if (!s) return etape
    const consigne = lire(`etapes.${i}.consigne`, s.consigne, null)
    let suite: unknown = { ...etape, consigne }
    if ('conseil' in etape && s.conseil !== null)
      suite = { ...(suite as object), conseil: lire(`etapes.${i}.conseil`, s.conseil, null) }
    for (const texte of s.textes)
      suite = avecTexte(
        suite,
        texte.chemin,
        lire(`etapes.${i}.${texte.chemin}`, texte.valeur, null),
      )
    return suite
  })
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs, invalide: false }
  const lu = ScenarioSchema.safeParse({ ...contenu, accroche, situation, etapes })
  if (!lu.success) return { ok: false, erreurs, invalide: true }
  return { ok: true, valeur: { titre, contenu: lu.data } }
}

// ── Editing a place ───────────────────────────────────────────────────────────────────────

export type SaisieLieu = {
  nom: string
  description: string
  genre: Ouverture['genre']
  victoires: string
  carriere: string
  rang: string
  /** Open from the start for whoever gave the place's context at onboarding. */
  porte: boolean
  ordre: string
  actif: boolean
}

export function saisieDepuisLieu(lieu: {
  nom: string
  description: string
  ouverture: Ouverture
  porte?: boolean
  ordre: number
  actif: boolean
}): SaisieLieu {
  const o = lieu.ouverture
  return {
    nom: lieu.nom,
    description: lieu.description,
    genre: o.genre,
    victoires: o.genre === 'victoires' ? String(o.n) : '3',
    carriere: o.genre === 'rang' ? o.carriere : '',
    rang: o.genre === 'rang' ? String(o.rang) : '2',
    porte: lieu.porte ?? false,
    ordre: String(lieu.ordre),
    actif: lieu.actif,
  }
}

export type ErreurLieu = ErreurTexte | 'entier' | 'victoires' | 'carriere'

const entier = (t: string): number | null => (/^-?\d+$/.test(t.trim()) ? Number(t.trim()) : null)

export function validerLieu(saisie: SaisieLieu):
  | {
      ok: true
      valeur: {
        nom: string
        description: string
        ouverture: Ouverture
        porte: boolean
        ordre: number
        actif: boolean
      }
    }
  | { ok: false; erreurs: Partial<Record<keyof SaisieLieu, ErreurLieu>> } {
  const erreurs: Partial<Record<keyof SaisieLieu, ErreurLieu>> = {}
  const nom = verifierTexte(saisie.nom, null)
  if (nom.erreur) erreurs.nom = nom.erreur
  const description = verifierTexte(saisie.description, null)
  if (description.erreur) erreurs.description = description.erreur
  const ordre = entier(saisie.ordre)
  if (ordre === null) erreurs.ordre = 'entier'

  let ouverture: unknown = { genre: 'toujours' }
  if (saisie.genre === 'victoires') {
    const n = entier(saisie.victoires)
    if (n === null) erreurs.victoires = 'entier'
    else if (n < 1) erreurs.victoires = 'victoires'
    ouverture = { genre: 'victoires', n }
  } else if (saisie.genre === 'rang') {
    if (saisie.carriere === '') erreurs.carriere = 'carriere'
    ouverture = { genre: 'rang', carriere: saisie.carriere, rang: entier(saisie.rang) ?? 1 }
  }
  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs }
  return {
    ok: true,
    valeur: {
      nom: nom.valeur,
      description: description.valeur,
      ouverture: OuvertureSchema.parse(ouverture),
      porte: saisie.porte,
      ordre: ordre ?? 0,
      actif: saisie.actif,
    },
  }
}
