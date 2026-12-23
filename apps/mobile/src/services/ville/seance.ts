/**
 * One spoken step of a scene, live: the microphone and the listening (services/microJeu.ts), the
 * words as the phone recognises them, cut into finished phrases, each phrase read by the judge
 * of phrases on the server, and the silences, the filler words and the speaking time. The screen
 * steps it ten times a second and draws the audience from it; nothing of the voice is kept.
 *
 * A phrase ends when the recogniser finalises it or after 0.8 s of silence, whichever comes
 * first, and is read while it is still being said, every four new words. Each reading comes back
 * in 1.3 to 2.4 s (docs/VILLE.md, « One judgement, two uses »). Without network the phrases wait and are judged when `fermer` is called; if they still
 * cannot be, the bilan says so instead of guessing.
 */
import type { Blanc, PhraseJugee } from '@leq/domaine'

import type { TexteReconnu } from '../../../modules/leq-ecoute'
import type { EtatVoix } from '../ecoute'
import { MicroJeu } from '../microJeu'
import { CompteurExpressions, normaliser, SuiviMots, type Mot } from '../mots'

/** Filler words the recogniser writes (it never writes « euh »). */
export const BEQUILLES = [
  'du coup',
  'en fait',
  'genre',
  'voilà',
  'tu vois',
  'en gros',
  'bah',
  'ben',
]

/** A pause this long ends a phrase the recogniser has not finalised. */
const FIN_DE_PHRASE_S = 0.8
/** While a phrase goes on, what is said so far is read again every few new words. */
const MOTS_PAR_LECTURE = 4
const MS_ENTRE_LECTURES = 900
/**
 * A phrase never runs longer than this: someone who speaks for 45 s without a breath long enough
 * to end a phrase gave the judge one block of 700 characters, which it refused, and the screen
 * waited for « the network » forever (2026-11-27). About 280 characters, well under its limit.
 */
const MOTS_PAR_PHRASE_MAX = 45
/** A recognised word time further behind its text's arrival than this is taken as unknown. */
const RETARD_MAX_S = 5

/**
 * A refusal that comes back the same however often it is asked (the phrase, the scene): the
 * phrase is counted as judged with nothing in it, never left waiting for a network that is fine.
 */
function refusDefinitif(erreur: unknown): boolean {
  const statut = (erreur as { statut?: unknown } | null)?.statut
  return statut === 400 || statut === 403 || statut === 404 || statut === 413 || statut === 422
}

/**
 * The person is no longer signed in on this phone (`poster` in donnees.ts answers 401 only once
 * the session could not be renewed): nothing said from now on can be judged, so the step stops
 * instead of waiting for a network that is fine (2026-12-23).
 */
function sessionFinie(erreur: unknown): boolean {
  return (erreur as { statut?: unknown } | null)?.statut === 401
}

export interface PhraseEntendue {
  t: number
  texte: string
  /** What the step was at when the phrase ended (the question being answered). */
  etiquette?: number
}

export interface OptionsSeance {
  /** Reads a phrase; absent for a step that only listens to the voice. */
  juger?: (contexte: string[], phrase: PhraseEntendue) => Promise<string[]>
  /** Labels each phrase as it ends: the question being answered. */
  etiqueter?: () => number
  /** Words the recogniser leans on: a text to read, the words to place. */
  motsCles?: string[]
  /** Called on each judged phrase, so the audience reacts at once. */
  surJugee?: (j: PhraseJugee, phrase: PhraseEntendue) => void
  /** Called on each finished phrase, judged or not. */
  surPhrase?: (p: PhraseEntendue) => void
  /** Called on each filler word, the moment it is recognised. */
  surBequille?: (mot: string, t: number) => void
  /** Other expressions to catch as they are said: words to place, connectors, banned words. */
  guetter?: string[]
  surGuette?: (expression: string, t: number) => void
}

export interface BilanSeance {
  dureeS: number
  paroleS: number
  phrases: PhraseEntendue[]
  jugees: PhraseJugee[]
  blancs: Blanc[]
  bequilles: { mot: string; t: number }[]
  /** Seconds before the first word, or null when nothing was said. */
  demarrageS: number | null
  motsParMinute: number | null
  /** Words were expected and none came: the recogniser was not running. */
  motsAbsents: boolean
  /** Phrases that could not be judged (no network): the verdict cannot rest on them. */
  nonJugees: number
  texte: string
}

export class Seance {
  readonly micro = new MicroJeu()
  private readonly suivi = new SuiviMots()
  private readonly compteur = new CompteurExpressions(BEQUILLES)
  private readonly guet: CompteurExpressions | null
  private debutMicroMs = 0
  private debutMs = 0
  /** Recognised time (s) of the end of the last word already given to a phrase. */
  private coupeA = -1
  /** Partial readings of the phrase going on: words read last time, when, one at a time. */
  private motsLus = 0
  private derniereLectureMs = 0
  private lectureEnCours = false
  private paroleS = 0
  private dernierSon = 0
  private premierMot: number | null = null
  private readonly phrases: PhraseEntendue[] = []
  private readonly jugees: PhraseJugee[] = []
  private readonly blancs: Blanc[] = []
  private readonly bequilles: { mot: string; t: number }[] = []
  private readonly enAttente: PhraseEntendue[] = []
  private readonly encours = new Set<Promise<void>>()
  private motsRecus = false
  private finie = false
  private surSessionFinie: (() => void) | null = null

  constructor(private readonly options: OptionsSeance = {}) {
    this.guet = options.guetter?.length ? new CompteurExpressions(options.guetter) : null
    this.micro.ecoute.surEvenement((e) => {
      if (this.debutMs === 0) return
      const t = this.temps()
      if (e.type === 'parole') {
        if (this.premierMot === null) this.premierMot = t
        else if (e.apresSilenceS >= 0.8)
          this.blancs.push({ t: Math.max(0, t - e.apresSilenceS), duree: e.apresSilenceS })
      }
      if (e.type === 'silence') this.dernierSon = t
    })
  }

  /**
   * Opens the microphone: the countdown runs on it, so the first moments learn the room.
   * `surSansMots` is told when the recogniser fails after starting.
   */
  async ouvrir(surInterruption: () => void, surSansMots?: () => void): Promise<void> {
    this.debutMicroMs = Date.now()
    await this.micro.demarrer({
      mots: true,
      motsCles: this.options.motsCles ?? [],
      surTexte: (texte: TexteReconnu) => this.recevoir(texte),
      surInterruption,
      ...(surSansMots ? { surErreurMots: () => surSansMots() } : {}),
    })
  }

  /** Told once when the judge says the person is no longer signed in. */
  quandSessionFinie(f: () => void): void {
    this.surSessionFinie = f
  }

  private sessionPerdue(): void {
    const f = this.surSessionFinie
    this.surSessionFinie = null
    f?.()
  }

  /** The step starts now: its clock, its silences, its audience. */
  demarrer(): void {
    this.debutMs = Date.now()
  }

  get demarree(): boolean {
    return this.debutMs !== 0
  }

  temps(): number {
    return this.debutMs === 0 ? 0 : (Date.now() - this.debutMs) / 1000
  }

  voix(): EtatVoix {
    return this.micro.ecoute.etat()
  }

  /** The silence going on, the wait before the first word included. */
  silenceS(): number {
    const v = this.voix()
    if (v.parle) return 0
    return this.premierMot === null ? this.temps() : v.silenceS
  }

  /** What is being said right now, not yet a finished phrase. */
  enCours(): string {
    return this.motsEnCours()
      .map((m) => m.brut)
      .join(' ')
  }

  /** The words of the phrase going on: after the last cut, by their time. */
  private motsEnCours(): Mot[] {
    return this.suivi.mots().filter((m) => m.debut > this.coupeA + 0.01)
  }

  /** The last words heard, provisional ones included: what the screen shows as a caption. */
  texteRecent(n = 14): string {
    return this.suivi
      .mots()
      .slice(-n)
      .map((m) => m.brut)
      .join(' ')
  }

  phrasesDites(): readonly PhraseEntendue[] {
    return this.phrases
  }

  /** The silences that ended so far (the one going on is `silenceS`). */
  blancsVus(): readonly Blanc[] {
    return this.blancs
  }

  /** Every word heard since the microphone opened, provisional ones included. */
  mots(): Mot[] {
    return this.suivi.mots()
  }

  /** True once the recogniser runs. */
  get motsDisponibles(): boolean {
    return this.micro.motsDisponibles
  }

  /** Ends the phrase going on now, without waiting for the silence (a turn handed over). */
  finirPhrase(): void {
    this.couperPhrase()
  }

  avancer(dt: number): void {
    if (this.debutMs === 0 || this.finie) return
    if (this.voix().parle) this.paroleS += dt
    // A pause long enough ends the phrase the recogniser has not finalised yet.
    if (!this.voix().parle && this.voix().silenceS >= FIN_DE_PHRASE_S) this.couperPhrase()
  }

  private recevoir(texte: TexteReconnu): void {
    if (texte.mots.length > 0) this.motsRecus = true
    this.suivi.recevoir(texte)
    const mots = this.suivi.mots()
    if (this.debutMs !== 0) {
      for (const o of this.compteur.examiner(mots)) {
        const t = this.versTemps(o.debut)
        this.bequilles.push({ mot: o.expression, t })
        this.options.surBequille?.(o.expression, t)
      }
      if (this.guet) {
        for (const o of this.guet.examiner(mots))
          this.options.surGuette?.(o.expression, this.versTemps(o.debut))
      }
    }
    if (texte.definitif || this.motsEnCours().length >= MOTS_PAR_PHRASE_MAX) this.couperPhrase()
    else this.lirePartiel()
  }

  /**
   * While a phrase goes on, what is said so far is read every few words: a piece or an element
   * said in the middle of a long sentence moves the audience a second later, not after the pause.
   * A reading of a beginning is true of the whole phrase, so it counts like the final one.
   */
  private lirePartiel(): void {
    const juger = this.options.juger
    if (!juger || this.debutMs === 0 || this.finie || this.lectureEnCours) return
    const mots = this.motsEnCours()
    if (mots.length < this.motsLus + MOTS_PAR_LECTURE) return
    if (Date.now() - this.derniereLectureMs < MS_ENTRE_LECTURES) return
    this.motsLus = mots.length
    this.derniereLectureMs = Date.now()
    this.lectureEnCours = true
    const etiquette = this.options.etiqueter?.()
    const phrase: PhraseEntendue = {
      t: this.finDe(mots),
      texte: mots.map((m) => m.brut).join(' '),
      ...(etiquette !== undefined ? { etiquette } : {}),
    }
    const contexte = this.phrases.slice(-6).map((p) => p.texte)
    void juger(contexte, phrase)
      .then((cites) => {
        if (cites.length === 0) return
        const j = { t: phrase.t, cites }
        this.jugees.push(j)
        this.options.surJugee?.(j, phrase)
      })
      .catch((erreur: unknown) => {
        if (sessionFinie(erreur)) this.sessionPerdue()
      })
      .finally(() => {
        this.lectureEnCours = false
      })
  }

  /** Recognised time (seconds from the microphone's start) to the step's clock. */
  private versTemps(s: number): number {
    return Math.max(0, s - (this.debutMs - this.debutMicroMs) / 1000)
  }

  /**
   * When the last word of a phrase was said, on the step's clock. Apple's older recogniser (the
   * simulator's, and the one iPhones below iOS 26 use) can leave the times of its provisional
   * words at zero, or stale by tens of seconds (seen on 2026-12-23: « autre » at 17 s, arriving at
   * 45 s). A time that is not within a few seconds before the text's arrival is not one: the phrase
   * is dated when its text arrives, a fraction of a second late, so a piece said after the
   * objection is never read as said before it.
   */
  private finDe(mots: readonly Mot[]): number {
    const maintenant = this.temps()
    const fin = mots[mots.length - 1]!.fin
    const reconnu = fin > 0 ? this.versTemps(fin) : null
    return reconnu !== null && reconnu <= maintenant && reconnu >= maintenant - RETARD_MAX_S
      ? reconnu
      : maintenant
  }

  private couperPhrase(): void {
    const nouveaux = this.motsEnCours()
    if (nouveaux.length === 0) return
    // Past every word just cut, whatever order the recogniser listed them in: a word given to a
    // phrase is never given to the next one (a revised word listed last with an earlier time cut
    // the same phrase again on every tick, 2026-12-23).
    this.coupeA = Math.max(...nouveaux.map((m) => Math.max(m.debut, m.fin)))
    this.motsLus = 0
    const texte = nouveaux
      .map((m) => m.brut)
      .join(' ')
      .trim()
    if (normaliser(texte) === '' || this.debutMs === 0) return
    const etiquette = this.options.etiqueter?.()
    const phrase: PhraseEntendue = {
      t: this.finDe(nouveaux),
      texte,
      ...(etiquette !== undefined ? { etiquette } : {}),
    }
    this.phrases.push(phrase)
    this.options.surPhrase?.(phrase)
    this.lancerJugement(phrase)
  }

  private lancerJugement(phrase: PhraseEntendue): void {
    const juger = this.options.juger
    if (!juger) return
    const contexte = this.phrases
      .slice(0, -1)
      .slice(-6)
      .map((p) => p.texte)
    const travail = juger(contexte, phrase)
      .then((cites) => {
        const j = { t: phrase.t, cites }
        this.jugees.push(j)
        this.options.surJugee?.(j, phrase)
      })
      .catch((erreur: unknown) => {
        console.warn('ville: phrase non jugée', phrase.texte.length, messageDe(erreur))
        if (sessionFinie(erreur)) this.sessionPerdue()
        else if (refusDefinitif(erreur)) this.jugees.push({ t: phrase.t, cites: [] })
        else this.enAttente.push(phrase)
      })
    this.encours.add(travail)
    void travail.finally(() => this.encours.delete(travail))
  }

  private dureeFinale = 0

  /**
   * The end of the step: listening stops, the last phrase is cut, the phrases still being read
   * are waited for (a few seconds at most), and those that failed are tried once more. Those that
   * still fail stay in line: `rejuger` tries them again when the network is back.
   */
  fermer(options: { garderSession?: boolean } = {}): Promise<BilanSeance> {
    // Once: the clock running out and « J'ai fini » can land together, and a second close
    // counted the last silence twice (« 0:00 · silence de 5,4 s » on two lines, 2026-12-23).
    this.fermeture ??= this.fermerUneFois(options)
    return this.fermeture
  }

  private fermeture: Promise<BilanSeance> | null = null

  private async fermerUneFois({
    garderSession = false,
  }: { garderSession?: boolean } = {}): Promise<BilanSeance> {
    this.dureeFinale = this.temps()
    this.couperPhrase()
    this.finie = true
    // A silence still going on at the end is a silence too.
    if (this.premierMot !== null && this.dernierSon > 0 && !this.voix().parle) {
      const duree = this.dureeFinale - this.dernierSon
      if (duree >= 0.8) this.blancs.push({ t: this.dernierSon, duree })
    }
    await this.micro.arreter({ garderSession })
    const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms))
    await Promise.race([Promise.allSettled([...this.encours]), attendre(6000)])
    return this.rejuger()
  }

  /** Tries the phrases not judged yet; answers the bilan as it stands. */
  async rejuger(): Promise<BilanSeance> {
    const juger = this.options.juger
    if (juger && this.enAttente.length > 0) {
      const restantes: PhraseEntendue[] = []
      let horsSession = false
      for (const phrase of this.enAttente.splice(0)) {
        if (horsSession) {
          restantes.push(phrase)
          continue
        }
        try {
          const contexte = this.phrases
            .filter((p) => p.t < phrase.t)
            .slice(-6)
            .map((p) => p.texte)
          const cites = await juger(contexte, phrase)
          const j = { t: phrase.t, cites }
          this.jugees.push(j)
          this.options.surJugee?.(j, phrase)
        } catch (erreur) {
          if (sessionFinie(erreur)) {
            horsSession = true
            this.sessionPerdue()
            restantes.push(phrase)
          } else if (refusDefinitif(erreur)) this.jugees.push({ t: phrase.t, cites: [] })
          else restantes.push(phrase)
        }
      }
      this.enAttente.push(...restantes)
    }
    this.jugees.sort((a, b) => a.t - b.t)
    const nbMots = this.suivi.mots().length
    return {
      dureeS: this.dureeFinale,
      paroleS: this.paroleS,
      phrases: [...this.phrases],
      jugees: [...this.jugees],
      blancs: [...this.blancs],
      bequilles: [...this.bequilles],
      demarrageS: this.premierMot,
      motsParMinute:
        this.paroleS >= 5 && nbMots > 0 ? Math.round((nbMots / this.paroleS) * 60) : null,
      motsAbsents: !this.motsRecus && this.paroleS >= 4,
      nonJugees: this.enAttente.length,
      texte: this.phrases.map((p) => p.texte).join(' '),
    }
  }

  async liberer(): Promise<void> {
    await this.micro.rendreSession()
  }

  /** Leaves without a bilan: the person quit, or a call took the microphone. */
  async abandonner(): Promise<void> {
    this.finie = true
    await this.micro.arreter()
  }
}

function messageDe(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur)
}
