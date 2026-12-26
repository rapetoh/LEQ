// A whole grid, drafted for Rebecca to correct (admin, /grille).
//
// The grid was the one input that stayed blank for a month: a page of bands and weights is not
// something a coach fills from nothing. So the server writes a complete draft from what the app
// knows (the measures it computes, what they mean, the values real takes produce, the path, the
// decisions already taken with her) and from what she says, if she says anything. Nothing is
// saved here and nothing is published: the admin shows the draft, she changes what she wants,
// saves it as a version and publishes it herself. The draft is checked the way the editor checks
// a criterion before it is shown, so what she reads is a grid the database will take.
import {
  CleCritereSchema,
  composerNote,
  evaluerRegle,
  POIDS_PAR_DEFAUT,
  RegleCritereV1Schema,
  type PoidsNote,
  type RegleCritereV1,
} from '@leq/domaine'
import {
  appelerJson,
  contientFormuleInterdite,
  redresserApostrophes,
  REGLES_ECRITURE,
  type ConfigOpenAI,
  MODELE_TEXTE,
} from '../openai/client.js'

export const MODELE_GRILLE = MODELE_TEXTE

/**
 * The measures a drafted grid may read, with what each one is and where it usually lands. Raw
 * counts are left out on purpose: a count grows with the length of the take, so a grid built on
 * one marks a long take down for being long. The pitch in hertz is left out too (it says whether
 * a voice is high or low, never whether it is good), and so is the mean volume, which depends on
 * the phone and how it is held.
 */
export const MESURES_GRILLE = {
  'debit.mots_par_minute': {
    nom: 'Débit',
    unite: 'mots par minute',
    reperes:
      "en prise de parole devant un public, 120 à 160 est confortable à écouter ; sous 100, l'écoute décroche ; au-delà de 190, le propos se brouille. Trop lent et trop rapide sont tous deux des défauts.",
  },
  'debit.stabilite': {
    nom: 'Irrégularité du débit',
    unite: 'coefficient de variation entre fenêtres de 10 s (0 = parfaitement régulier)',
    reperes:
      "0,10 à 0,20 est une parole vivante qui accélère et ralentit ; sous 0,06 le débit est mécanique ; au-delà de 0,35 il est heurté, la personne s'emballe puis cale.",
  },
  'mots_bequilles.par_minute': {
    nom: 'Mots béquilles',
    unite: 'par minute de parole',
    reperes:
      'un orateur entraîné en dit moins de 1 par minute ; 2 à 4 est courant chez un débutant ; au-delà de 8, ils prennent toute la place.',
  },
  'silences.tenus_par_minute': {
    nom: "Silences d'une seconde ou plus",
    unite: 'par minute de parole',
    reperes:
      "2 à 6 par minute marque une parole posée qui respire et laisse porter ; 0 veut dire que la personne enchaîne sans jamais s'arrêter ; au-delà de 10, le discours est haché.",
  },
  'silences.hesitations_par_minute': {
    nom: 'Hésitations',
    unite: "silences d'une seconde ou plus au milieu d'une phrase, par minute de parole",
    reperes:
      "0 à 1 par minute est fluide ; 2 à 3 se remarque ; au-delà de 4, la personne cherche ses mots à chaque phrase. C'est le défaut que les silences de fin de phrase ne doivent pas cacher.",
  },
  'silences.duree_max_s': {
    nom: 'Plus long silence',
    unite: 'secondes',
    reperes:
      "jusqu'à 3 s, un silence peut être voulu ; au-delà de 5 s c'est en général un trou de mémoire.",
  },
  'souffle.longueur_max_s': {
    nom: 'Plus long passage sans pause',
    unite: 'secondes',
    reperes:
      "sous 15 s le souffle est confortable ; au-delà de 25 s sans la moindre pause, la personne s'essouffle et l'écoute fatigue.",
  },
  'volume.ratio_chutes': {
    nom: 'Fins de phrase où la voix retombe',
    unite: 'fraction des fins de phrase (0 à 1)',
    reperes:
      "sous 0,2 la personne tient ses fins de phrase ; au-delà de 0,5 la voix s'éteint à chaque phrase et le dernier mot se perd.",
  },
  'volume.ecart_type_db': {
    nom: 'Variations de volume',
    unite: 'décibels (écart type)',
    reperes:
      'sous 3 dB le volume est plat ; 4 à 8 dB est une voix vivante qui appuie ; au-delà de 12 dB la voix part et revient.',
  },
  'hauteur.plage_demi_tons': {
    nom: 'Étendue de la voix',
    unite: 'demi-tons entre les notes basses et hautes',
    reperes:
      'sous 6 la voix est monotone ; 8 à 14 est expressif ; au-delà de 18, rare, la voix est théâtrale.',
  },
  'hauteur.f0_ecart_type_demi_tons': {
    nom: 'Mélodie de la voix',
    unite: 'demi-tons (écart type de la hauteur)',
    reperes: 'sous 2 la voix est plate ; 2,5 à 4 est une voix qui chante la phrase.',
  },
  'repetitions.par_minute': {
    nom: 'Répétitions et reprises',
    unite: 'par minute de parole (« je je », « on va, on va »)',
    reperes: 'sous 1 par minute la parole est nette ; au-delà de 4 elle bégaie.',
  },
  'phrases.longueur_moyenne_mots': {
    nom: 'Longueur des phrases',
    unite: 'mots par phrase, en moyenne',
    reperes:
      'tirée de la ponctuation de la transcription, donc approximative : 10 à 20 est clair à l’oral ; au-delà de 30, les phrases sont à rallonge.',
  },
  temps_avant_demarrage_s: {
    nom: 'Temps avant de commencer',
    unite: 'secondes entre le début de la prise et le premier mot',
    reperes: 'sous 2 s la personne se lance ; au-delà de 5 s elle hésite à commencer.',
  },
} as const satisfies Record<string, { nom: string; unite: string; reperes: string }>

export type MesureGrille = keyof typeof MESURES_GRILLE
export const CHEMINS_GRILLE = Object.keys(MESURES_GRILLE) as MesureGrille[]

/** Where a measure lands on the takes the app has analysed, so the bands meet real values. */
export interface RepereMesure {
  n: number
  p10: number
  p50: number
  p90: number
}

/** A criterion of the grid being corrected, as the editor holds it. */
export interface CritereExistant {
  cle: string
  nom: string
  definition: string
  source: 'mesure' | 'jugement'
  exemple_cinq: string | null
  exemple_deux: string | null
  regle: RegleCritereV1
}

export interface ContexteGrille {
  /** What Rebecca said or wrote, empty for a first draft from what the app knows. */
  consignes: string
  /** The version she is correcting, or null for a first grid. */
  actuelle: readonly CritereExistant[] | null
  /** The path, so the axes match what the défis teach. Empty with La Ville on. */
  defis: ReadonlyArray<{ acte: string; titre: string; competence: string }>
  /**
   * La Ville on: the défis are out of the app (Rebecca, 2026-10-24) and the grid scores the
   * Arena's takes, the duels and the first take, so the draft is written for those and its judged
   * examples answer one of the Arena's subjects.
   */
  ville?: boolean
  /** The Arena's subjects, with La Ville on. */
  sujets?: readonly string[]
  motsBequilles: readonly string[]
  reperes: Partial<Record<MesureGrille, RepereMesure>>
  /** The balance of the note in configuration; the default when absent. */
  poids?: PoidsNote
}

/** A criterion as the draft proposes it: what the editor saves, and why, for Rebecca. */
export interface CriterePropose {
  cle: string
  nom: string
  definition: string
  source: 'mesure' | 'jugement'
  exemple_cinq: string | null
  exemple_deux: string | null
  regle: RegleCritereV1
  ordre: number
  pourquoi: string
}

export interface PropositionGrille {
  criteres: CriterePropose[]
  /** What only Rebecca can decide, asked as questions. */
  questions: string[]
  /** What three typical speakers would score with this grid, for her to read before publishing. */
  calibrage: Calibrage
}

/**
 * Three speakers the grid must tell apart, described by the values the app would measure on
 * them. A grid is only as good as the order it puts people in: a beginner below the pass mark,
 * a correct take around it, a trained speaker near the top. The values follow the landmarks of
 * `MESURES_GRILLE`; a judged axis is taken at 2, 3 and 5 out of 5 for the three.
 */
export const PROFILS = {
  debutant: {
    jugement: 2 / 5,
    mesures: {
      'debit.mots_par_minute': 178,
      'debit.stabilite': 0.32,
      'mots_bequilles.par_minute': 6,
      'silences.tenus_par_minute': 1,
      'silences.hesitations_par_minute': 3.5,
      'silences.duree_max_s': 4,
      'souffle.longueur_max_s': 23,
      'volume.ratio_chutes': 0.5,
      'volume.ecart_type_db': 3.2,
      'hauteur.plage_demi_tons': 6.5,
      'hauteur.f0_ecart_type_demi_tons': 2,
      'repetitions.par_minute': 3,
      'phrases.longueur_moyenne_mots': 25,
      temps_avant_demarrage_s: 3.5,
    },
  },
  correct: {
    jugement: 3 / 5,
    mesures: {
      'debit.mots_par_minute': 150,
      'debit.stabilite': 0.22,
      'mots_bequilles.par_minute': 3,
      'silences.tenus_par_minute': 2.5,
      'silences.hesitations_par_minute': 1.5,
      'silences.duree_max_s': 2.5,
      'souffle.longueur_max_s': 17,
      'volume.ratio_chutes': 0.3,
      'volume.ecart_type_db': 4.5,
      'hauteur.plage_demi_tons': 8.5,
      'hauteur.f0_ecart_type_demi_tons': 2.6,
      'repetitions.par_minute': 1.5,
      'phrases.longueur_moyenne_mots': 18,
      temps_avant_demarrage_s: 1.8,
    },
  },
  entraine: {
    jugement: 5 / 5,
    mesures: {
      'debit.mots_par_minute': 138,
      'debit.stabilite': 0.15,
      'mots_bequilles.par_minute': 0.5,
      'silences.tenus_par_minute': 4,
      'silences.hesitations_par_minute': 0.3,
      'silences.duree_max_s': 2,
      'souffle.longueur_max_s': 11,
      'volume.ratio_chutes': 0.12,
      'volume.ecart_type_db': 6,
      'hauteur.plage_demi_tons': 12,
      'hauteur.f0_ecart_type_demi_tons': 3.2,
      'repetitions.par_minute': 0.3,
      'phrases.longueur_moyenne_mots': 14,
      temps_avant_demarrage_s: 0.8,
    },
  },
} as const satisfies Record<string, { jugement: number; mesures: Record<MesureGrille, number> }>

export type Profil = keyof typeof PROFILS

/** The note of each profile, and the total the grid is out of. */
export type Calibrage = Record<Profil, number> & { max: number }

/**
 * Where the three profiles must land, as a share of the total. The pass mark of 18 out of 30
 * was set in September to « let a correct speaker through without being demanding »: so the
 * beginner stays under it, the correct take clears it without nearing the top, and the trained
 * speaker reaches the top.
 */
export const BORNES_CALIBRAGE: Record<Profil, { min: number; max: number }> = {
  debutant: { min: 0, max: 0.58 },
  correct: { min: 0.6, max: 0.8 },
  entraine: { min: 0.85, max: 1 },
}

/** Turns dotted paths into the nested shape `analyses.mesures` has. */
function enMesures(valeurs: Readonly<Record<string, number>>): Record<string, unknown> {
  const racine: Record<string, unknown> = {}
  for (const [chemin, valeur] of Object.entries(valeurs)) {
    const morceaux = chemin.split('.')
    let courant = racine
    morceaux.slice(0, -1).forEach((morceau) => {
      courant[morceau] = (courant[morceau] as Record<string, unknown> | undefined) ?? {}
      courant = courant[morceau] as Record<string, unknown>
    })
    courant[morceaux[morceaux.length - 1] as string] = valeur
  }
  return racine
}

const arrondi = (n: number) => Math.round(n * 10) / 10

/** The note one profile gets on each axis, by key. */
export function notesParAxe(
  criteres: readonly Pick<CriterePropose, 'cle' | 'source' | 'regle'>[],
  profil: Profil,
): Array<{ cle: string; note: number; max: number }> {
  const { jugement, mesures } = PROFILS[profil]
  const enArbre = enMesures(mesures)
  return criteres.map((c) => ({
    cle: c.cle,
    note: arrondi(
      c.source === 'jugement' ? jugement * c.regle.score_max : evaluerRegle(c.regle, enArbre).score,
    ),
    max: c.regle.score_max,
  }))
}

/** The note each profile would get with these criteria. */
export function calibrer(
  criteres: readonly Pick<CriterePropose, 'cle' | 'source' | 'regle'>[],
  poids: PoidsNote = POIDS_PAR_DEFAUT,
): Calibrage {
  // Composed the way the worker composes a real take's note: each half normalised, then
  // weighted, out of noteMax. A sum of the axes would show Rebecca « sur 40 » for a grid the app
  // scores out of 30.
  const part = (axes: ReturnType<typeof notesParAxe>) => {
    const max = axes.reduce((somme, axe) => somme + axe.max, 0)
    return max > 0 ? axes.reduce((somme, axe) => somme + axe.note, 0) / max : null
  }
  const notes = Object.fromEntries(
    (Object.keys(PROFILS) as Profil[]).map((profil) => {
      const axes = notesParAxe(criteres, profil)
      const source = new Map(criteres.map((c) => [c.cle, c.source]))
      const note = composerNote({
        mesure: part(axes.filter((axe) => source.get(axe.cle) !== 'jugement')),
        jugement: part(axes.filter((axe) => source.get(axe.cle) === 'jugement')),
        poidsMesure: poids.mesure,
        poidsJugement: poids.jugement,
        noteMax: poids.noteMax,
      })
      return [profil, arrondi(note ?? 0)]
    }),
  ) as Record<Profil, number>
  return { ...notes, max: criteres.length > 0 ? poids.noteMax : 0 }
}

const NOMS_PROFILS: Record<Profil, string> = {
  debutant: 'Un débutant typique',
  correct: 'Une prise correcte sans plus',
  entraine: 'Un orateur entraîné',
}

/** What is wrong with the order the grid puts the three profiles in, in sentences. */
export function problemesCalibrage(
  calibrage: Calibrage,
  criteres: readonly Pick<CriterePropose, 'cle' | 'source' | 'regle'>[] = [],
): string[] {
  if (calibrage.max <= 0) return []
  return (Object.keys(BORNES_CALIBRAGE) as Profil[]).flatMap((profil) => {
    const part = calibrage[profil] / calibrage.max
    const { min, max } = BORNES_CALIBRAGE[profil]
    if (part >= min && part <= max) return []
    const cible = `entre ${arrondi(min * calibrage.max)} et ${arrondi(max * calibrage.max)}`
    const detail = notesParAxe(criteres, profil)
      .map((axe) => `${axe.cle} ${axe.note}/${axe.max}`)
      .join(', ')
    const sens = part > max ? 'trop généreuse' : 'trop sévère'
    return [
      `${NOMS_PROFILS[profil]} obtiendrait ${calibrage[profil]} sur ${calibrage.max} avec cette grille, ${sens} : il devrait obtenir ${cible}. Ses notes par axe : ${detail}. Ses mesures : ${JSON.stringify(PROFILS[profil].mesures)}. Ajuste les bornes ou les scores des bandes des axes mesurés où il est mal placé, sans toucher à ce que Rebecca a fixé.`,
    ]
  })
}

/** Below this many takes, the observed values say more about the testers than about speakers. */
export const PRISES_MIN_REPERES = 50

/**
 * The worked examples are transcripts of a take, in words. Shorter than this, they hold nothing
 * in place; the prompt asks for 110 to 160, and a short weak take is still a weak take.
 */
export const MOTS_MIN_EXEMPLE = 80

const compterMots = (texte: string) => texte.split(/\s+/).filter((mot) => mot !== '').length

const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

export function consignesGrille(contexte: ContexteGrille): string {
  const mesures = CHEMINS_GRILLE.map((chemin) => {
    const m = MESURES_GRILLE[chemin]
    const vu = contexte.reperes[chemin]
    const observe =
      vu && vu.n >= PRISES_MIN_REPERES
        ? `\n  observé sur ${vu.n} prises analysées dans l'application : 10 % sous ${nombre(vu.p10)}, médiane ${nombre(vu.p50)}, 10 % au-dessus de ${nombre(vu.p90)}`
        : ''
    return `- ${chemin} : ${m.nom}, en ${m.unite}.\n  repères : ${m.reperes}${observe}`
  }).join('\n')

  const ville = contexte.ville === true
  const poids = contexte.poids ?? POIDS_PAR_DEFAUT
  const pourcent = (part: number) => Math.round((100 * part) / (poids.mesure + poids.jugement))
  const parcours = contexte.defis
    .map((d) => `- ${d.acte} · « ${d.titre} » : ${d.competence}`)
    .join('\n')
  const sujets = (contexte.sujets ?? []).map((texte) => `- « ${texte} »`).join('\n')
  const ceQuiEstNote = ville
    ? "Ce que la grille note : une prise de parole enregistrée sur un téléphone, de trente secondes à trois minutes, sur le sujet de la semaine de l'Arène, en réponse à un duel, ou la première prise d'un nouveau compte. La même grille sert partout, et c'est sa note qui départage un duel."
    : "Ce que la grille note : une prise de parole enregistrée sur un téléphone, de trente secondes à trois minutes, en réponse à un défi du parcours, à un sujet de l'Arène ou à un duel. La même grille sert partout, et chaque étape du parcours est validée quand la note atteint son seuil."
  const calibrage = ville
    ? "- la grille sépare trois profils : un débutant typique obtient 17 sur 30 au plus, une prise correcte sans plus de 18 à 24, un orateur entraîné au moins 26. La grille sera vérifiée sur ces trois profils avant d'être montrée à Rebecca."
    : "- le seuil provisoire de réussite d'une étape est 18 sur 30, choisi pour laisser passer quelqu'un de correct sans être exigeant : un débutant typique reste en dessous (17 au plus), une prise correcte sans plus le passe sans approcher du maximum (18 à 24), un orateur entraîné obtient au moins 26. La grille sera vérifiée sur ces trois profils avant d'être montrée à Rebecca."
  const aQuoiRepondent = ville
    ? `Les sujets de l'Arène, auxquels les prises répondent :\n${sujets}`
    : `Le parcours, acte par acte (ce que les défis travaillent) :\n${parcours}`
  const exemplesSur = ville
    ? "tutoiement ou vouvoiement selon le sujet), en réponse à un même sujet de l'Arène que tu nommes dans la définition"
    : 'tutoiement ou vouvoiement selon le défi), en réponse à un même défi du parcours que tu nommes dans la définition'

  // A version she is correcting is her grid: it outranks what was decided in September, so a
  // seventh axis she added survives the next dictation (2026-12-06, Roch lost « Usage du « je » »
  // to the « six axes » line when he dictated a second criterion).
  const corrige = contexte.actuelle !== null && contexte.actuelle.length > 0
  const actuelle = corrige
    ? `La version qu'elle corrige, sa grille à elle :\n${JSON.stringify(contexte.actuelle, null, 1)}\nReprends-la entière : chaque axe garde sa clé, son nom, sa définition, ses exemples et ses bandes, sauf ce qu'elle demande maintenant de changer. Un axe qu'elle ajoute s'ajoute aux autres. Un axe ne disparaît que si elle demande de le retirer, même quand sa version s'écarte de ce qui était décidé en septembre (le nombre d'axes, leurs points, la répartition).`
    : "Il n'existe encore aucune grille : tu proposes la première."
  const septembre = corrige
    ? "Le point de départ décidé avec Rebecca en septembre 2026. Sa version, plus bas, passe avant lui partout où elle s'en écarte :"
    : 'Ce qui est déjà décidé avec Rebecca, en septembre 2026 :'
  const gardeQuoi = corrige ? 'garde ce que dit sa version' : 'garde ce qui est décidé'

  return `Tu prépares la grille d'évaluation de LEQ, une application qui entraîne à la prise de parole en public, en français. Rebecca, coach en éloquence, en est l'autorité : la grille que tu proposes est un brouillon qu'elle va relire, corriger et publier elle-même. Elle doit être assez juste et complète pour qu'elle n'ait qu'à ajuster.

${ceQuiEstNote}

Comment la note est calculée :
- La note est sur ${poids.noteMax}, quel que soit le nombre d'axes. Les axes mesurés en font ${pourcent(poids.mesure)} %, les axes jugés ${pourcent(poids.jugement)} %, quel que soit leur nombre ; dans chaque groupe, un axe pèse selon son score_max.
- Un axe « mesure » est calculé à partir de chiffres mesurés sur l'enregistrement. Il contient un à trois éléments. Chaque élément lit une mesure, trouve la bande qui contient la valeur (min inclus, max exclu, null pour une borne ouverte) et prend le score de cette bande. L'axe vaut : score_max × somme(poids × score de la bande) / somme(poids × meilleur score de bande de l'élément).
- Un axe « jugement » ne se mesure pas. Un modèle le note en lisant la transcription, en plaçant la prise entre deux exemples de référence : exemple_cinq vaut le maximum de l'axe, exemple_deux vaut 2 sur 5. Ces deux exemples sont ce qui tient la note stable d'une semaine à l'autre.

${septembre}
- six axes de 5 points, la note est sur 30 ;
- quatre axes mesurés : le débit, les mots béquilles, les silences et la respiration, l'énergie de la voix ;
- deux axes jugés : la structure du propos (une entrée, un développement, une sortie, un fil qu'on suit, une réponse à la consigne) et la conviction (on a envie d'écouter jusqu'au bout, les arguments portent, la personne s'engage) ;
- environ deux tiers de mesure et un tiers de jugement ;
${calibrage}

Les mesures que l'application calcule sur chaque prise :
${mesures}

Les mots béquilles comptés : ${contexte.motsBequilles.join(', ')}.

${aQuoiRepondent}

${actuelle}

Règles de construction :
1. Ce que Rebecca dit passe avant tout le reste, y compris avant les décisions de septembre : un axe qu'elle retire disparaît, un seuil qu'elle donne en chiffres est repris tel quel dans l'unité de la mesure, un défaut qu'elle cite pèse plus. Si elle ne dit rien d'un point, ${gardeQuoi}.
2. Un axe mesuré :
   - lit une à trois mesures de la liste ci-dessus, et seulement celles-là ; le poids de chacune dit son importance dans l'axe ;
   - « silences et respiration » distingue les silences voulus (silences.tenus_par_minute, en fin de phrase) des hésitations (silences.hesitations_par_minute) : les premiers sont une qualité, les secondes un défaut ;
   - ses bandes couvrent toutes les valeurs possibles : la première a min null, la dernière max null, et le max de chaque bande est exactement le min de la suivante, dans l'ordre croissant ;
   - le meilleur score de bande d'un élément est 5, le pire 0 ou 1 ; quand trop et pas assez sont tous deux des défauts (le débit, les silences), les deux extrêmes perdent des points ;
   - les bornes viennent des repères ; les valeurs observées dans l'application, quand elles sont données, servent à vérifier que les bornes tombent là où de vraies prises se trouvent : elles viennent encore surtout de l'équipe et des premiers essais, elles ne disent pas où placer la moyenne ;
   - exemple_cinq et exemple_deux sont null.
3. Un axe jugé :
   - elements est une liste vide et score_max vaut 5 ;
   - definition dit précisément ce qui est regardé dans le texte de la prise ;
   - exemple_cinq et exemple_deux sont deux transcriptions de prise, de 110 à 160 mots chacune, écrites comme une vraie personne parle à l'oral (phrases parlées, un « euh » de temps en temps, ${exemplesSur} : la première vaut 5 sur l'axe, la seconde 2, et elles diffèrent surtout par ce que l'axe regarde. Pour la structure, celle à 5 annonce où elle va, avance en deux ou trois temps et conclut ; celle à 2 part d'une idée, en change, et s'arrête sans conclure. Pour la conviction, celle à 5 s'engage, donne un exemple vécu et s'adresse à celui qui écoute ; celle à 2 reste vague et prudente. Elles sont crédibles : une prise à 2 n'est pas une caricature, c'est une prise moyenne.
4. nom : deux à quatre mots, le nom que la personne lit sur son retour (« Débit », « Mots béquilles », « Structure du propos »).
5. definition : une ou deux phrases pour Rebecca et pour le modèle qui note, qui disent ce que l'axe regarde.
6. cle : en minuscules, lettres sans accent, chiffres et tirets bas (« debit », « silences_respiration »), toutes différentes.
7. pourquoi : pour Rebecca, deux phrases au plus, en tutoiement. La première dit avec les chiffres ce qui donne la note pleine et ce qui la fait tomber (« Entre 120 et 160 mots par minute, la note est pleine ; elle tombe sous 100 et au-dessus de 190. »). La seconde dit ce qu'elle doit vérifier. Jamais « les repères donnés » : elle ne les voit pas.
8. questions : au plus trois questions précises que seule Rebecca peut trancher et que sa relecture doit régler, par exemple « Un débit rapide mais régulier doit-il perdre autant de points qu'un débit irrégulier ? ». Aucune question sur un point qu'elle a déjà tranché.
9. N'invente aucune mesure, et ne mets dans les définitions aucune promesse que l'application ne tient pas.

${REGLES_ECRITURE}`
}

const NOMBRE_OU_NULL = { type: ['number', 'null'] }

export const SCHEMA_GRILLE = {
  type: 'object',
  additionalProperties: false,
  required: ['criteres', 'questions'],
  properties: {
    criteres: {
      type: 'array',
      minItems: 1,
      maxItems: 10,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'cle',
          'nom',
          'definition',
          'source',
          'score_max',
          'elements',
          'exemple_cinq',
          'exemple_deux',
          'pourquoi',
        ],
        properties: {
          cle: { type: 'string' },
          nom: { type: 'string' },
          definition: { type: 'string' },
          source: { type: 'string', enum: ['mesure', 'jugement'] },
          score_max: { type: 'number' },
          elements: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['mesure', 'poids', 'bandes'],
              properties: {
                mesure: { type: 'string', enum: CHEMINS_GRILLE },
                poids: { type: 'number' },
                bandes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['min', 'max', 'score'],
                    properties: {
                      min: NOMBRE_OU_NULL,
                      max: NOMBRE_OU_NULL,
                      score: { type: 'number' },
                    },
                  },
                },
              },
            },
          },
          exemple_cinq: { type: ['string', 'null'] },
          exemple_deux: { type: ['string', 'null'] },
          pourquoi: { type: 'string' },
        },
      },
    },
    questions: { type: 'array', maxItems: 3, items: { type: 'string' } },
  },
} as const

/** What the model answers, before any check. */
export interface GrilleBrute {
  criteres?: unknown[]
  questions?: unknown[]
}

const texte = (valeur: unknown): string =>
  typeof valeur === 'string' ? redresserApostrophes(valeur.trim()) : ''

/**
 * Checks the draft as the editor and the database would, and says what is wrong in sentences
 * the model can act on. An empty list of problems means the grid can be saved and published as
 * it stands.
 */
export function verifierGrille(
  brut: GrilleBrute,
  poids: PoidsNote = POIDS_PAR_DEFAUT,
): {
  proposition: PropositionGrille
  problemes: string[]
} {
  const problemes: string[] = []
  const criteres: CriterePropose[] = []
  const cles = new Set<string>()
  const lus = Array.isArray(brut.criteres) ? brut.criteres : []
  if (lus.length === 0) problemes.push('La grille ne contient aucun axe.')

  lus.forEach((element, index) => {
    const c = (typeof element === 'object' && element !== null ? element : {}) as Record<
      string,
      unknown
    >
    const cle = texte(c.cle)
    const nom = texte(c.nom)
    const quoi = nom !== '' ? `L'axe « ${nom} »` : `L'axe numéro ${index + 1}`
    const definition = texte(c.definition)
    const pourquoi = texte(c.pourquoi)
    const source = c.source === 'jugement' ? 'jugement' : 'mesure'
    const scoreMax = typeof c.score_max === 'number' ? c.score_max : NaN

    if (!CleCritereSchema.safeParse(cle).success)
      problemes.push(`${quoi} : la clé « ${cle} » doit être en minuscules, lettres, chiffres et _.`)
    else if (cles.has(cle)) problemes.push(`${quoi} : la clé « ${cle} » est déjà prise.`)
    cles.add(cle)
    if (nom === '') problemes.push(`${quoi} : il manque le nom.`)
    if (definition === '') problemes.push(`${quoi} : il manque la définition.`)
    for (const [champ, valeur] of [
      ['nom', nom],
      ['definition', definition],
      ['pourquoi', pourquoi],
    ] as const) {
      if (contientFormuleInterdite(valeur))
        problemes.push(`${quoi} : le champ ${champ} contient une construction interdite.`)
    }
    if (!(scoreMax > 0)) problemes.push(`${quoi} : score_max doit être positif.`)

    const elements = Array.isArray(c.elements) ? c.elements : []
    const regleElements: RegleCritereV1['elements'] = []
    if (source === 'mesure') {
      if (elements.length === 0) problemes.push(`${quoi} : un axe mesuré lit au moins une mesure.`)
      for (const e of elements) {
        const el = (typeof e === 'object' && e !== null ? e : {}) as Record<string, unknown>
        const mesure = typeof el.mesure === 'string' ? el.mesure : ''
        if (!(CHEMINS_GRILLE as readonly string[]).includes(mesure)) {
          problemes.push(`${quoi} : la mesure « ${mesure} » n'existe pas.`)
          continue
        }
        const poids = typeof el.poids === 'number' ? el.poids : NaN
        if (!(poids > 0)) problemes.push(`${quoi}, ${mesure} : le poids doit être positif.`)
        const bandes = (Array.isArray(el.bandes) ? el.bandes : []).map((b) => {
          const bande = (typeof b === 'object' && b !== null ? b : {}) as Record<string, unknown>
          return {
            min: typeof bande.min === 'number' ? bande.min : null,
            max: typeof bande.max === 'number' ? bande.max : null,
            score: typeof bande.score === 'number' ? bande.score : NaN,
          }
        })
        problemes.push(...problemesBandes(`${quoi}, ${mesure}`, bandes, scoreMax))
        regleElements.push({ mesure, poids: poids > 0 ? poids : 1, bandes })
      }
    } else {
      if (elements.length > 0) problemes.push(`${quoi} : un axe jugé ne lit aucune mesure.`)
      for (const [champ, valeur] of [
        ['exemple_cinq', texte(c.exemple_cinq)],
        ['exemple_deux', texte(c.exemple_deux)],
      ] as const) {
        const mots = compterMots(valeur)
        if (mots < MOTS_MIN_EXEMPLE)
          problemes.push(
            `${quoi} : ${champ} fait ${mots} mots ; écris une vraie transcription de prise de 110 à 160 mots.`,
          )
      }
    }

    const regle = RegleCritereV1Schema.safeParse({
      version: 1,
      score_max: scoreMax > 0 ? scoreMax : 5,
      elements: regleElements,
    })
    criteres.push({
      cle,
      nom,
      definition,
      source,
      exemple_cinq: source === 'jugement' ? texte(c.exemple_cinq) : null,
      exemple_deux: source === 'jugement' ? texte(c.exemple_deux) : null,
      regle: regle.success ? regle.data : { version: 1, score_max: 5, elements: [] },
      ordre: index,
      pourquoi,
    })
  })

  const questions = (Array.isArray(brut.questions) ? brut.questions : [])
    .map(texte)
    .filter((q) => q !== '' && !contientFormuleInterdite(q))
    .slice(0, 3)
  // The order the grid puts people in is only worth checking once every axis holds.
  const calibrage = calibrer(criteres, poids)
  if (problemes.length === 0) problemes.push(...problemesCalibrage(calibrage, criteres))
  return { proposition: { criteres, questions, calibrage }, problemes }
}

/**
 * Bands that cover every value once: open below and above, each one starting where the last
 * one ended, the best score equal to the axis maximum so the axis can be reached in full.
 */
export function problemesBandes(
  quoi: string,
  bandes: ReadonlyArray<{ min: number | null; max: number | null; score: number }>,
  scoreMax: number,
): string[] {
  const problemes: string[] = []
  if (bandes.length < 2) return [`${quoi} : il faut au moins deux bandes.`]
  if (bandes[0]?.min !== null) problemes.push(`${quoi} : la première bande doit avoir min null.`)
  if (bandes[bandes.length - 1]?.max !== null)
    problemes.push(`${quoi} : la dernière bande doit avoir max null.`)
  for (let i = 0; i < bandes.length; i += 1) {
    const bande = bandes[i]
    if (!bande) continue
    if (!Number.isFinite(bande.score) || bande.score < 0)
      problemes.push(`${quoi} : la bande ${i + 1} a un score invalide.`)
    if (bande.min !== null && bande.max !== null && bande.min >= bande.max)
      problemes.push(`${quoi} : la bande ${i + 1} a un min plus grand que son max.`)
    const suivante = bandes[i + 1]
    if (suivante && bande.max !== suivante.min)
      problemes.push(
        `${quoi} : la bande ${i + 1} finit à ${bande.max} et la suivante commence à ${suivante.min} ; elles doivent se toucher.`,
      )
  }
  const meilleur = Math.max(...bandes.map((b) => (Number.isFinite(b.score) ? b.score : 0)))
  if (scoreMax > 0 && meilleur !== scoreMax)
    problemes.push(`${quoi} : le meilleur score de bande doit valoir ${scoreMax}.`)
  return problemes
}

interface ReponseChat {
  choices?: Array<{ message?: { content?: string | null } }>
}

export interface Redacteur {
  rediger(messages: Array<{ role: string; content: string }>): Promise<string>
}

export class RedacteurOpenAI implements Redacteur {
  constructor(private readonly config: ConfigOpenAI) {}

  async rediger(messages: Array<{ role: string; content: string }>): Promise<string> {
    const lu = await appelerJson<ReponseChat>(
      this.config,
      '/v1/chat/completions',
      {
        model: MODELE_GRILLE,
        temperature: 0.2,
        messages,
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'grille', strict: true, schema: SCHEMA_GRILLE },
        },
      },
      150_000,
    )
    return lu.choices?.[0]?.message?.content ?? '{}'
  }
}

/** How many times a draft that fails the checks goes back to be corrected. */
export const CORRECTIONS_MAX = 2

/** The names of the axes of the version she is correcting that a draft no longer carries. */
export function axesDisparus(
  actuelle: readonly Pick<CritereExistant, 'cle' | 'nom'>[] | null,
  criteres: readonly Pick<CriterePropose, 'cle' | 'nom'>[],
): string[] {
  if (!actuelle) return []
  return actuelle
    .filter((a) => !criteres.some((c) => c.cle === a.cle || c.nom === a.nom))
    .map((a) => a.nom)
}

/**
 * Drafts, checks, and sends the problems back until the grid holds or the corrections run out.
 * What comes back always passed the checks; when the model never gets there, the caller says so
 * rather than showing Rebecca a grid the editor would refuse.
 */
export async function proposerGrille(
  redacteur: Redacteur,
  contexte: ContexteGrille,
): Promise<{ proposition: PropositionGrille | null; problemes: string[] }> {
  const consigne =
    contexte.consignes.trim() === ''
      ? "Rebecca n'a encore rien dit : propose la grille à partir de ce qui est décidé."
      : `Ce que Rebecca a dit, mot pour mot :\n« ${contexte.consignes.trim()} »`
  const messages = [
    { role: 'system', content: consignesGrille(contexte) },
    { role: 'user', content: consigne },
  ]
  let problemes: string[] = []
  let rappelFait = false
  let corrections = 0
  while (corrections <= CORRECTIONS_MAX) {
    const brut = await redacteur.rediger(messages)
    let lu: GrilleBrute
    try {
      lu = JSON.parse(brut) as GrilleBrute
    } catch {
      problemes = ['La réponse ne se lit pas comme un objet JSON.']
      corrections += 1
      continue
    }
    const verifie = verifierGrille(lu, contexte.poids)
    if (verifie.problemes.length === 0) {
      // An axis of her version that vanished is sent back once, without using up a correction:
      // the second answer stands, since she may have asked for it to go.
      const disparus = axesDisparus(contexte.actuelle, verifie.proposition.criteres)
      if (disparus.length === 0 || rappelFait)
        return { proposition: verifie.proposition, problemes: [] }
      rappelFait = true
      messages.push(
        { role: 'assistant', content: brut },
        {
          role: 'user',
          content: `Ces axes de sa version ne sont plus dans la grille : ${disparus.map((nom) => `« ${nom} »`).join(', ')}. Remets-les tels quels, sauf si ce que Rebecca vient de dire demande de les retirer, et renvoie la grille entière.`,
        },
      )
      continue
    }
    problemes = verifie.problemes
    corrections += 1
    messages.push(
      { role: 'assistant', content: brut },
      {
        role: 'user',
        content: `La grille ne passe pas les vérifications :\n- ${problemes.join('\n- ')}\nCorrige ces points, garde tout le reste, et renvoie la grille entière.`,
      },
    )
  }
  return { proposition: null, problemes }
}
