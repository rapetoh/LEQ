// What every step of a scene shares: its contract with the scene (what it receives, what it gives
// back), the pieces drawn over the 3D stage (the sheet, a character's line, an objective, the
// countdown, a gauge), and the microphone's life for a spoken step (permission, recogniser,
// countdown on the open microphone, ten steps a second, the end).
import type { ApparenceVille, Blanc, EtapeDe, Mecanique, Moment, Rang } from '@leq/domaine'
import type { Commande } from '@leq/ville/protocole'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, {
  FadeIn,
  FadeInUp,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { Sons } from '@/services/enDirect/sons'
import { demanderMicro } from '@/services/micro'
import type { PersonnageVu, TourConversation } from '@/services/ville/donnees'
import type { MiseEnScene, Plateau } from '@/services/ville/scene'
import { useMinuteries } from '@/hooks/useMinuteries'
import { Seance, type BilanSeance, type OptionsSeance } from '@/services/ville/seance'
import { vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// ── The contract ──────────────────────────────────────────────────────────────────────────

export interface LigneBilan {
  texte: string
  /** true: done; false: missed; null: a plain fact. */
  ok: boolean | null
  /** A second line under it: why it counts. */
  detail?: string
}

export interface ResultatEtape {
  mecanique: Mecanique
  /** null for a preparation that is not judged (observer). */
  gagnee: boolean | null
  parlee: boolean
  moments: Moment[]
  lignes: LigneBilan[]
  conseil: string | null
  /** What a character decided, in their own words. */
  decision?: { par: string; texte: string }
  mesures?: { paroleS: number; blancs: number; motsParMinute: number | null; bequilles: number }
  /** What a spoken step heard: kept with the play (text and times) and read by the retour. */
  parole?: ParoleEtape
  resultat: Record<string, unknown>
}

/**
 * The words of a spoken step as the phone recognised them, with their times, and what the step
 * measured around them. Text only: nothing of the voice is kept.
 */
export interface ParoleEtape {
  phrases: { t: number; texte: string; question?: number }[]
  /** Silences longer than the difficulty allows, a character's lines left out. */
  silences: { t: number; duree: number }[]
  bequilles: { t: number; mot: string }[]
  paroleS: number
  motsParMinute: number | null
  /** A conversation or a debate, both sides, in order. */
  tours?: TourConversation[]
  /** The targets reached: pieces, elements (« Répondre »: `question:cle`), cards. */
  cites?: string[]
  /** What was drawn: the subject, the cards. */
  tirage?: string[]
  /** The reason the character gave at the end of a conversation or a debate. */
  raison?: string
}

export type EchecEtape = 'micro' | 'mots' | 'interrompu' | 'rien' | 'session'

export interface ContexteScene {
  scenarioId: string
  rang: Rang
  plateau: Plateau
  envoyer: (c: Commande) => void
  /** A character's name as the city writes it. */
  nom: (cle: string) => string
  decor: MiseEnScene
  personnages: ReadonlyMap<string, PersonnageVu>
  moi: ApparenceVille | null
  /** How many passers-by the decor's crowd holds (0 without a crowd). */
  tailleFoule: number
  /** The decor's named viewpoints. */
  vues: readonly string[]
  /** Asks the person whether to go on in a noisy room. */
  bruit: () => Promise<boolean>
  /** Who hears a tap on someone in the decor (the decor then takes taps); null stops it. */
  surToucher: (f: ((cle: string, place: string) => void) | null) => void
  haut: number
  bas: number
}

export interface PropsEtape<M extends Mecanique> {
  etape: EtapeDe<M>
  index: number
  ctx: ContexteScene
  surFin: (r: ResultatEtape) => void
  surEchec: (e: EchecEtape) => void
}

/** Moves the camera to the first of these views the decor has. */
export function cadrer(ctx: ContexteScene, ...preferences: string[]): void {
  const vue = preferences.find((v) => ctx.vues.includes(v))
  if (vue) ctx.plateau.camera(vue)
}

/**
 * For a step read on a tall sheet (a text to cut, a plan, ideas to sort): the camera frames the
 * scene's cast together, from above, whatever views the decor was drawn with.
 */
export function useCadrageDistribution(ctx: ContexteScene): void {
  const { envoyer, decor } = ctx
  useEffect(() => {
    const places = decor.distribution.map((d) => d.place)
    if (places.length > 0) envoyer({ type: 'cadrerSur', places })
  }, [envoyer, decor])
}

/**
 * For a spoken step: the first of these views the decor has; when only the wide one would do,
 * the view the scene's author chose (a decor's own speaking view: the station's microphone, the
 * doctor's desk), then the wide one.
 */
export function cadrerParole(ctx: ContexteScene, ...preferences: string[]): void {
  const propre = preferences.find((v) => v !== 'large' && ctx.vues.includes(v))
  const auteur = ctx.decor.vue && ctx.vues.includes(ctx.decor.vue) ? ctx.decor.vue : undefined
  cadrer(ctx, ...(propre ? [propre] : []), ...(auteur ? [auteur] : []), 'large')
}

/** A stable shuffle that never leaves the list in its own order. */
export function melanger<T>(liste: readonly T[], graine: number): T[] {
  const copie = liste.map((x, i) => ({ x, i }))
  let s = graine
  for (let i = copie.length - 1; i > 0; i -= 1) {
    s = (s * 9301 + 49297) % 233280
    const j = Math.floor((s / 233280) * (i + 1))
    ;[copie[i], copie[j]] = [copie[j]!, copie[i]!]
  }
  if (copie.length > 1 && copie.every((c, k) => c.i === k)) copie.push(copie.shift()!)
  return copie.map((c) => c.x)
}

/** Minutes and seconds left: « 1:05 ». */
export function horloge(s: number): string {
  const total = Math.max(0, Math.ceil(s))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/**
 * Silences heard while a character speaks are the character's, not the person's. A silence that
 * began before a line and ran through it is cut in two: the pause before the line and the time
 * the person took to answer it, each kept only if it lasted (2026-12-23: a pause of a second
 * before the objection counted the whole objection as the person's silence).
 */
export function sansLesRepliques(
  blancs: readonly Blanc[],
  plages: readonly [number, number][],
): Blanc[] {
  const triees = [...plages].sort((x, y) => x[0] - y[0])
  const sortie: Blanc[] = []
  const garder = (debut: number, fin: number) => {
    if (fin - debut >= 0.8) sortie.push({ t: debut, duree: fin - debut })
  }
  for (const b of blancs) {
    let debut = b.t
    const fin = b.t + b.duree
    for (const [a, z] of triees) {
      if (z <= debut || a >= fin) continue
      garder(debut, a)
      debut = Math.max(debut, z)
    }
    garder(debut, fin)
  }
  return sortie
}

/** The measures a spoken step adds to the ledger. */
export function mesuresDe(
  b: BilanSeance,
  blancMaxS: number,
): NonNullable<ResultatEtape['mesures']> {
  return {
    paroleS: b.paroleS,
    blancs: b.blancs.filter((x) => x.duree > blancMaxS).length,
    motsParMinute: b.motsParMinute,
    bequilles: b.bequilles.length,
  }
}

/** What a spoken step heard, for the ledger and the retour. */
export function paroleDe(
  b: BilanSeance,
  blancMaxS: number,
  extra: Pick<ParoleEtape, 'tours' | 'cites' | 'tirage' | 'raison'> = {},
): ParoleEtape {
  return {
    phrases: b.phrases.map((p) => ({
      t: Math.round(p.t * 10) / 10,
      texte: p.texte,
      ...(p.etiquette !== undefined ? { question: p.etiquette } : {}),
    })),
    silences: b.blancs
      .filter((x) => x.duree > blancMaxS)
      .map((x) => ({ t: Math.round(x.t * 10) / 10, duree: Math.round(x.duree * 10) / 10 })),
    bequilles: b.bequilles.map((x) => ({ t: Math.round(x.t * 10) / 10, mot: x.mot })),
    paroleS: Math.round(b.paroleS * 10) / 10,
    motsParMinute: b.motsParMinute,
    ...(extra.tours ? { tours: extra.tours } : {}),
    ...(extra.cites ? { cites: extra.cites } : {}),
    ...(extra.tirage ? { tirage: extra.tirage } : {}),
    ...(extra.raison ? { raison: extra.raison } : {}),
  }
}

/** Filler words heard, as moments: the result says them in one line. */
export function momentsBequilles(b: BilanSeance): Moment[] {
  return b.bequilles.map((x) => ({ t: x.t, genre: 'bequille' as const, detail: x.mot, effet: -1 }))
}

/** Silences longer than the rank allows, as moments. */
export function momentsBlancs(b: BilanSeance, blancMaxS: number): Moment[] {
  return b.blancs
    .filter((x) => x.duree > blancMaxS)
    .map((x) => ({ t: x.t, genre: 'blanc' as const, detail: x.duree.toFixed(1), effet: -1 }))
}

// ── The pieces drawn over the stage ───────────────────────────────────────────────────────

export const FOND_FEUILLE = '#071A3D'

/** The sheet at the bottom of the stage, where a step explains itself and where it ends. */
/**
 * Told the height of the sheet on screen, so the stage keeps its subject in the band above it
 * (the scene's page shifts its camera there).
 */
export const HauteurFeuille = createContext<((hauteur: number) => void) | null>(null)

/**
 * Told the height of what a step lays over the top of the stage (the live readings, a
 * character's line), so the camera keeps faces below it. Without it the line covered the face
 * of the one saying it (Rétor's objection, 2026-12-24).
 */
export const HauteurHaut = createContext<((hauteur: number) => void) | null>(null)

/** For a step's top layer: its height goes to the camera, and back to nothing when it leaves. */
export function useMesureHaut(): (e: LayoutChangeEvent) => void {
  const surHauteur = useContext(HauteurHaut)
  useEffect(() => () => surHauteur?.(0), [surHauteur])
  return useCallback(
    (e: LayoutChangeEvent) => surHauteur?.(e.nativeEvent.layout.height),
    [surHauteur],
  )
}

/**
 * For a step's live panel at the bottom (the voice, the file, the buttons), which is not a
 * `Feuille`: the camera keeps the stage above it as it does above a sheet.
 */
export function useMesureBas(): (e: LayoutChangeEvent) => void {
  const surHauteur = useContext(HauteurFeuille)
  return useCallback(
    (e: LayoutChangeEvent) => surHauteur?.(e.nativeEvent.layout.height),
    [surHauteur],
  )
}

export function Feuille({
  children,
  bas,
  style,
}: {
  children: ReactNode
  bas: number
  style?: StyleProp<ViewStyle>
}) {
  const surHauteur = useContext(HauteurFeuille)
  return (
    <Animated.View
      entering={FadeInUp.duration(300)}
      exiting={FadeOut.duration(160)}
      // A sheet whose content grows (the result once the play is saved, an answer's explanation)
      // rises to its new height instead of jumping.
      layout={LinearTransition.duration(280)}
      onLayout={(e) => surHauteur?.(e.nativeEvent.layout.height)}
      style={[styles.feuille, { paddingBottom: bas + espaces.m }, style]}
    >
      {children}
    </Animated.View>
  )
}

export function Surtitre({ children }: { children: string }) {
  return <Text style={styles.surtitre}>{children.toUpperCase()}</Text>
}

export function TitreFeuille({ children }: { children: string }) {
  return <Text style={styles.titre}>{children}</Text>
}

export function Texte({ children, faible }: { children: string; faible?: boolean }) {
  return <Text style={[styles.texte, faible && styles.texteFaible]}>{children}</Text>
}

type GenreLigne = 'cible' | 'temps' | 'voix' | 'mot' | 'foule' | 'balance' | 'question'

const ICONES: Record<
  GenreLigne,
  { sf: Parameters<typeof Icone>[0]['sf']; material: Parameters<typeof Icone>[0]['material'] }
> = {
  cible: { sf: 'scope', material: 'gps-fixed' },
  temps: { sf: 'clock.fill', material: 'schedule' },
  voix: { sf: 'mic.fill', material: 'mic' },
  mot: { sf: 'text.quote', material: 'format-quote' },
  foule: { sf: 'person.3.fill', material: 'groups' },
  balance: { sf: 'building.columns.fill', material: 'account-balance' },
  question: { sf: 'questionmark.bubble.fill', material: 'help' },
}

/** One thing to do, in the brief: an icon and a sentence. */
export function Objectif({ genre, children }: { genre: GenreLigne; children: string }) {
  const i = ICONES[genre]
  return (
    <View style={styles.ligne}>
      <Icone sf={i.sf} material={i.material} taille={16} couleur={couleurs.or} />
      <Text style={styles.ligneTexte}>{children}</Text>
    </View>
  )
}

export function Objectifs({ children }: { children: ReactNode }) {
  return <View style={styles.objectifs}>{children}</View>
}

/** A line of the result: done, missed, or a plain fact. */
export function LigneResultat({ ligne }: { ligne: LigneBilan }) {
  const ok = ligne.ok
  return (
    <View style={styles.ligneResultat}>
      <View style={styles.ligne}>
        {/* One column for every mark, so a plain fact's small dot keeps its text aligned. */}
        <View style={styles.marqueLigne}>
          <Icone
            sf={
              ok === true
                ? 'checkmark.circle.fill'
                : ok === false
                  ? 'xmark.circle.fill'
                  : 'circle.fill'
            }
            material={ok === true ? 'check-circle' : ok === false ? 'cancel' : 'circle'}
            taille={ok === null ? 8 : 18}
            couleur={
              ok === true
                ? couleurs.vertSurNuit
                : ok === false
                  ? couleurs.orangeSurNuit
                  : couleurs.encre2
            }
          />
        </View>
        <Text style={[styles.ligneTexte, ok === false && styles.ligneManquee]}>{ligne.texte}</Text>
      </View>
      {ligne.detail ? <Text style={styles.ligneDetail}>{ligne.detail}</Text> : null}
    </View>
  )
}

/** A character's line, over the stage: who speaks and what they say, or the dots of a reply. */
export function Replique({
  nom,
  texte,
  attente = false,
  personne = false,
  lignes,
}: {
  nom: string
  texte?: string
  attente?: boolean
  personne?: boolean
  /** Keeps the end of a long text in view (what is being said). */
  lignes?: number
}) {
  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      style={[styles.bulle, personne && styles.bullePersonne]}
    >
      <Text style={[styles.bulleNom, personne && styles.bulleNomPersonne]}>
        {nom.toUpperCase()}
      </Text>
      {attente ? (
        <Points />
      ) : (
        <Text
          style={[styles.bulleTexte, personne && styles.bulleTextePersonne]}
          {...(lignes ? { numberOfLines: lignes, ellipsizeMode: 'head' as const } : {})}
        >
          {texte}
        </Text>
      )}
    </Animated.View>
  )
}

function Points() {
  return (
    <View style={styles.points}>
      {[0, 1, 2].map((i) => (
        <Point key={i} delai={i * 160} />
      ))}
    </View>
  )
}

function Point({ delai }: { delai: number }) {
  const o = useSharedValue(0.25)
  const minuteries = useMinuteries()
  useEffect(
    () =>
      minuteries.apres(delai, () => {
        o.set(
          withRepeat(
            withSequence(withTiming(1, { duration: 320 }), withTiming(0.25, { duration: 320 })),
            -1,
          ),
        )
      }),
    [o, delai, minuteries],
  )
  const style = useAnimatedStyle(() => ({ opacity: o.get() }))
  return <Animated.View style={[styles.point, style]} />
}

/** The big 3, 2, 1 in the middle of the stage. */
export function CompteARebours({ n }: { n: number }) {
  if (n <= 0) return null
  return (
    <View style={styles.centre} pointerEvents="none">
      <Animated.Text
        key={n}
        entering={ZoomIn.springify(400).dampingRatio(0.6)}
        style={styles.compte}
      >
        {String(n)}
      </Animated.Text>
    </View>
  )
}

/** A bar that fills: the crowd, the way to a goal, a held sound. */
export function Jauge({ valeur, couleur = couleurs.or }: { valeur: number; couleur?: string }) {
  const largeur = `${Math.round(Math.max(0, Math.min(1, valeur)) * 100)}%` as const
  return (
    <View style={styles.jauge}>
      <View style={[styles.jaugeRemplie, { width: largeur, backgroundColor: couleur }]} />
    </View>
  )
}

/** The voice's loudness for a meter, 0 to 1, from the listening's dBFS. */
export function niveauVoix(niveauDb: number): number {
  return Math.max(0, Math.min(1, (niveauDb + 55) / 40))
}

/**
 * What tells the person they are heard, the instant they speak: a microphone whose halo breathes
 * with the voice, and their last words as the phone recognises them.
 */
export function RetourVoix({
  niveau,
  parle,
  texte,
  invite,
}: {
  niveau: number
  parle: boolean
  texte: string
  /** Said while nothing is heard yet (« À toi »). */
  invite?: string
}) {
  const halo = useSharedValue(0)
  useEffect(() => {
    halo.set(withTiming(parle ? niveau : 0, { duration: 90 }))
  }, [halo, niveau, parle])
  const styleHalo = useAnimatedStyle(() => ({
    // The halo stays inside its slot: grown to twice the button, it covered the first words of
    // the transcript (2026-12-24).
    transform: [{ scale: 1 + halo.get() * 0.3 }],
    opacity: 0.25 + halo.get() * 0.55,
  }))
  const vide = texte.trim() === ''
  return (
    <View style={styles.retour} pointerEvents="none">
      <View style={styles.retourMicro}>
        <Animated.View style={[styles.retourHalo, styleHalo]} />
        <View style={[styles.retourRond, parle && styles.retourRondActif]}>
          <Icone
            sf="mic.fill"
            material="mic"
            taille={16}
            couleur={parle ? couleurs.bleuNuit : couleurs.blanc}
          />
        </View>
      </View>
      <Text
        style={[styles.retourTexte, vide && styles.retourInvite]}
        numberOfLines={2}
        ellipsizeMode="head"
      >
        {vide ? (invite ?? '') : texte}
      </Text>
    </View>
  )
}

/** A word to say or to avoid, lit once it is said. */
export function Puce({ texte, etat }: { texte: string; etat: 'attente' | 'fait' | 'alerte' }) {
  return (
    <View
      style={[
        styles.puce,
        etat === 'fait' && styles.puceFaite,
        etat === 'alerte' && styles.puceAlerte,
      ]}
    >
      {etat === 'fait' ? (
        <Icone sf="checkmark" material="check" taille={12} couleur={couleurs.bleuNuit} />
      ) : null}
      <Text style={[styles.puceTexte, etat === 'fait' && styles.puceTexteFaite]}>{texte}</Text>
    </View>
  )
}

/** The glass panel the live readings sit in, at the top of the stage. */
export function Vitre({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.vitre, style]}>{children}</View>
}

/** No network at the end of a step: the verdict waits for the phrases to be read. */
export function AttenteReseau({
  bas,
  onReessayer,
}: {
  bas: number
  onReessayer: () => Promise<void>
}) {
  const [enCours, setEnCours] = useState(false)
  return (
    <Feuille bas={bas}>
      <Texte>{t('ville.scene.horsLigne')}</Texte>
      <Bouton
        libelle={t('ville.scene.reessayer')}
        chargement={enCours}
        onPress={() => {
          setEnCours(true)
          void onReessayer().finally(() => setEnCours(false))
        }}
      />
    </Feuille>
  )
}

/** The button that ends a turn or a speech early. */
export function BoutonFini({
  onPress,
  style,
}: {
  onPress: () => void
  style?: StyleProp<ViewStyle>
}) {
  return (
    <Animated.View entering={FadeIn.duration(200)} style={style}>
      <Bouton libelle={t('ville.scene.jaiFini')} onPress={onPress} variante="nuit" />
    </Animated.View>
  )
}

/**
 * A character who listens like a person: when the person starts speaking they look at them, and
 * every few seconds of speech they nod a little. What the person says that counts (a piece, an
 * answer) gets the stronger reaction, from the step.
 */
export class Ecouteur {
  private parlait = false
  private depuisHochement = 0

  constructor(
    private readonly plateau: Plateau,
    private readonly cle: string,
  ) {}

  suivre(parle: boolean, dt: number): void {
    if (parle && !this.parlait) this.plateau.agir(this.cle, { nom: 'regarder', cible: 'toi' })
    this.parlait = parle
    if (!parle) return
    this.depuisHochement += dt
    if (this.depuisHochement >= 4.5) {
      this.depuisHochement = 0
      this.plateau.agir(this.cle, { nom: 'hocher' })
    }
  }
}

// ── The microphone of a spoken step ───────────────────────────────────────────────────────

export interface Lancement {
  options: OptionsSeance
  plateau: Plateau
  surEchec: (e: EchecEtape) => void
  /** Called ten times a second once the step runs. */
  surTic: (s: Seance) => void
  /** The 3, 2, 1 before the first word; a turn in a conversation starts without it. */
  compte?: boolean
  /** Asked when the room is loud: true goes on, false leaves the step. */
  bruit?: () => Promise<boolean>
  /** False for a step judged on the voice alone: it plays on when words cannot be recognised. */
  motsRequis?: boolean
}

/** A room louder than this (dBFS of its noise floor) is said to be noisy. */
const SEUIL_BRUIT_DB = -38

/**
 * The microphone's life for one spoken step: asked, opened with the recogniser, the countdown
 * on the open microphone, the step's ten ticks a second, the end. Leaving the screen gives the
 * microphone back whatever the moment: the session is abandoned, every wait of the sequence
 * stops for good (useMinuteries), and a sequence still between two steps checks it is alive.
 */
export function useSeanceEtape() {
  const minuteries = useMinuteries()
  const seance = useRef<Seance | null>(null)
  const sons = useRef<Sons | null>(null)
  const boucle = useRef<(() => void) | null>(null)
  const [compte, setCompte] = useState(0)

  const arreterBoucle = useCallback(() => {
    boucle.current?.()
    boucle.current = null
  }, [])

  useEffect(
    () => () => {
      arreterBoucle()
      const s = seance.current
      seance.current = null
      void s?.abandonner()
      void sons.current?.fermer()
    },
    [arreterBoucle],
  )

  const lancer = useCallback(
    async ({
      options,
      plateau,
      surEchec,
      surTic,
      compte: avecCompte = true,
      bruit,
      motsRequis = true,
    }: Lancement) => {
      if (!minuteries.vivant()) return null
      if ((await demanderMicro()) !== 'accorde') {
        if (minuteries.vivant()) surEchec('micro')
        return null
      }
      if (!minuteries.vivant()) return null
      const s = new Seance(options)
      seance.current = s
      /** The screen is still there and this is still its session. */
      const encore = () => minuteries.vivant() && seance.current === s
      const lacher = async () => {
        await s.abandonner()
        if (seance.current === s) seance.current = null
        return null
      }
      let fini = false
      const arreterSur = (e: EchecEtape) => {
        if (fini) return
        fini = true
        arreterBoucle()
        // The step's own ending, if one is under way, finds no session and gives no result.
        if (seance.current === s) seance.current = null
        void s.abandonner()
        if (minuteries.vivant()) surEchec(e)
      }
      // Signed out while speaking: nothing more can be judged, the step stops at once.
      s.quandSessionFinie(() => arreterSur('session'))
      try {
        await s.ouvrir(
          () => arreterSur('interrompu'),
          motsRequis ? () => arreterSur('mots') : undefined,
        )
      } catch {
        if (!encore()) return lacher()
        surEchec('interrompu')
        return null
      }
      if (!encore()) return lacher()
      if (motsRequis && !s.motsDisponibles) {
        await s.abandonner()
        surEchec('mots')
        return null
      }
      // Half a second of the room before anything: a loud one is said before the step starts.
      await minuteries.attendre(500)
      if (bruit && s.micro.ecoute.bruit() > SEUIL_BRUIT_DB && !(await bruit())) return lacher()
      if (!encore()) return lacher()
      await plateau.renouveler()
      if (!encore()) return lacher()
      const lesSons = sons.current ?? new Sons()
      sons.current = lesSons
      await lesSons.charger()
      if (!minuteries.vivant()) {
        // The screen went while the sounds loaded: its cleanup ran before they existed.
        void lesSons.fermer()
        return lacher()
      }
      if (!encore()) return lacher()
      if (avecCompte) {
        for (const n of [3, 2, 1]) {
          await minuteries.attendre(n === 3 ? 350 : 700)
          if (!encore()) return lacher()
          setCompte(n)
          s.micro.assourdir(lesSons.jouer('tic', 0.7) + 60)
          vibrerLeger()
        }
        await minuteries.attendre(700)
        if (!encore()) return lacher()
        setCompte(0)
        s.micro.assourdir(lesSons.jouer('top', 0.8) + 80)
      }
      s.demarrer()
      arreterBoucle()
      boucle.current = minuteries.chaque(100, () => {
        s.avancer(0.1)
        surTic(s)
      })
      return s
    },
    [arreterBoucle, minuteries],
  )

  /**
   * Ends the step and answers its bilan; the session stays for the closing sound. Closing waits
   * for the last phrases to be judged (seconds): a person who left meanwhile gets nothing, so no
   * result is written for a scene they quit.
   */
  const arreter = useCallback(async () => {
    arreterBoucle()
    const s = seance.current
    if (!s) return null
    const bilan = await s.fermer({ garderSession: true })
    return minuteries.vivant() && seance.current === s ? bilan : null
  }, [arreterBoucle, minuteries])

  /** Judges again the phrases the network missed; nothing once the screen is gone. */
  const rejuger = useCallback(async () => {
    const s = seance.current
    if (!s) return null
    const bilan = await s.rejuger()
    return minuteries.vivant() && seance.current === s ? bilan : null
  }, [minuteries])

  /** Gives the session back once the step's last sound has played. */
  const liberer = useCallback(async () => {
    const s = seance.current
    seance.current = null
    await s?.liberer()
  }, [])

  const jouer = useCallback((nom: 'gagne' | 'perdu' | 'etoile' | 'tic' | 'top', volume = 1) => {
    return sons.current?.jouer(nom, volume) ?? 0
  }, [])

  return { compte, lancer, arreter, rejuger, liberer, jouer, seance, minuteries }
}

const styles = StyleSheet.create({
  feuille: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: FOND_FEUILLE,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.25)',
    paddingHorizontal: espaces.xl,
    paddingTop: espaces.xl,
    gap: espaces.s,
  },
  surtitre: { fontFamily: polices.extraBold, fontSize: 11, letterSpacing: 1.4, color: couleurs.or },
  titre: { ...typographie.titreSection, fontSize: 22, lineHeight: 28, color: couleurs.blanc },
  texte: { ...typographie.corps, color: couleurs.encre3 },
  texteFaible: { color: couleurs.encre2, fontSize: 14, lineHeight: 20 },
  objectifs: { gap: 8, paddingVertical: espaces.xxs },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ligneTexte: {
    ...typographie.corpsFort,
    fontSize: 15,
    lineHeight: 21,
    color: couleurs.blanc,
    flex: 1,
  },
  ligneManquee: { color: couleurs.encre3 },
  marqueLigne: { width: 18, alignItems: 'center' },
  ligneResultat: { gap: 2 },
  ligneDetail: { ...typographie.petit, color: couleurs.encre2, paddingLeft: 28 },
  bulle: {
    alignSelf: 'flex-start',
    maxWidth: '92%',
    backgroundColor: couleurs.blanc,
    borderRadius: rayons.xl,
    borderTopLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 3,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  bullePersonne: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(2, 8, 23, 0.78)',
    borderTopLeftRadius: rayons.xl,
    borderTopRightRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.35)',
  },
  bulleNom: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    letterSpacing: 1.2,
    color: couleurs.orange,
  },
  bulleNomPersonne: { color: couleurs.or },
  bulleTexte: { fontFamily: polices.bold, fontSize: 16, lineHeight: 22, color: couleurs.bleuNuit },
  bulleTextePersonne: { color: couleurs.blanc, fontFamily: polices.semiBold },
  points: { flexDirection: 'row', gap: 5, paddingVertical: 7 },
  point: { width: 7, height: 7, borderRadius: 4, backgroundColor: couleurs.encre },
  centre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  compte: {
    fontFamily: polices.extraBold,
    fontSize: 140,
    lineHeight: 150,
    color: couleurs.blanc,
    textShadowColor: 'rgba(255, 189, 89, 0.8)',
    textShadowRadius: 30,
  },
  jauge: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  jaugeRemplie: { height: 8, borderRadius: 4 },
  puce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    borderWidth: 1,
    borderColor: couleurs.voileFort,
    backgroundColor: 'rgba(2, 8, 23, 0.55)',
  },
  puceFaite: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  puceAlerte: { backgroundColor: 'rgba(255, 45, 85, 0.85)', borderColor: '#FF2D55' },
  puceTexte: { fontFamily: polices.bold, fontSize: 13, color: couleurs.blanc },
  puceTexteFaite: { color: couleurs.bleuNuit },
  retour: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    backgroundColor: 'rgba(2, 8, 23, 0.72)',
    borderRadius: rayons.pilule,
    paddingLeft: 6,
    paddingRight: espaces.m,
    paddingVertical: 6,
    minHeight: 52,
  },
  retourMicro: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  retourHalo: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: couleurs.or,
  },
  retourRond: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  retourRondActif: { backgroundColor: couleurs.or },
  retourTexte: {
    flex: 1,
    fontFamily: polices.semiBold,
    fontSize: 15,
    lineHeight: 20,
    color: couleurs.blanc,
  },
  retourInvite: { fontFamily: polices.extraBold, color: couleurs.encre3 },
  vitre: {
    backgroundColor: 'rgba(2, 8, 23, 0.62)',
    borderRadius: rayons.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: espaces.s,
    gap: espaces.xs,
  },
})

export const stylesEtape = styles
