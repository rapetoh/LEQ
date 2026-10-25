/**
 * One segment on air: the microphone, the listening, the words and the audience, tied together
 * and stepped ten times a second by the screen. The screen reads `etat()` to draw, and gets the
 * reactions back from `avancer` for the chat. Nothing of the voice is kept: at the jingle, what
 * remains is the `Bilan`.
 */
import type { TexteReconnu } from '../../../modules/leq-ecoute'
import type { EtatVoix } from '../ecoute'
import { MicroJeu } from '../microJeu'
import { CompteurExpressions, suivreLecture, SuiviMots, type Lecture } from '../mots'
import { Public, VOLUME_VERT, type Reaction, type Signaux } from './public'
import type { Bilan } from './resultat'
import type { Segment } from './segments'

export interface EtatDirect {
  voix: EtatVoix
  spectateurs: number
  /** Seconds since the light went red. */
  t: number
  /** The prompter, when the segment has one. */
  lecture: Lecture | null
  motsDisponibles: boolean
}

export class Direct {
  readonly micro = new MicroJeu()
  private readonly suivi = new SuiviMots()
  private readonly public: Public
  private readonly compteur: CompteurExpressions | null
  private debutMs = 0
  private pauseFinie: Signaux['pauseFinie']
  private debutTirade: number | null = null
  private dernierParole = 0
  private paroleAvantPause = 0
  private pausesReussies = 0
  private paroleS = 0
  private vertS = 0
  private sautesVus = 0
  private lecture: Lecture | null = null
  private texteMotsCles: string[]
  private motsRecus = false

  constructor(
    private readonly segment: Segment,
    /** The prompter text, for a segment that has one. */
    private readonly texte: string | null = null,
  ) {
    this.public = new Public(segment.depart, {
      regles: segment.regles,
      blancMaxS: segment.blancMaxS,
      volume: VOLUME_VERT,
    })
    this.compteur = segment.bequilles ? new CompteurExpressions(segment.bequilles) : null
    this.texteMotsCles = texte ? texte.split(/\s+/).slice(0, 60) : [...(segment.bequilles ?? [])]
    this.micro.ecoute.surEvenement((e) => {
      if (e.type === 'parole') {
        if (this.debutTirade !== null || e.apresSilenceS > 0) {
          this.pauseFinie = { dureeS: e.apresSilenceS, paroleAvantS: this.paroleAvantPause }
        }
        if (e.apresSilenceS >= 0.5 || this.debutTirade === null) this.debutTirade = e.t
      }
      if (e.type === 'silence') {
        this.dernierParole = e.t
        this.paroleAvantPause = this.debutTirade === null ? 0 : e.t - this.debutTirade
      }
    })
  }

  private besoinDeMots(): boolean {
    return this.texte !== null || this.compteur !== null
  }

  /** Opens the microphone. The countdown runs on it: the first 0.3 s learn the room. */
  async ouvrir(surInterruption: () => void): Promise<void> {
    await this.micro.demarrer({
      mots: this.besoinDeMots(),
      motsCles: this.texteMotsCles,
      surTexte: (texte: TexteReconnu) => {
        if (texte.mots.length > 0) this.motsRecus = true
        this.suivi.recevoir(texte)
      },
      surInterruption,
    })
  }

  /** The light goes red now: the audience and the clock start. */
  prendreLAntenne(): void {
    this.debutMs = Date.now()
  }

  etat(): EtatDirect {
    return {
      voix: this.micro.ecoute.etat(),
      spectateurs: this.public.spectateurs,
      t: this.debutMs === 0 ? 0 : (Date.now() - this.debutMs) / 1000,
      lecture: this.lecture,
      motsDisponibles: this.micro.motsDisponibles,
    }
  }

  avancer(dt: number): Reaction[] {
    if (this.debutMs === 0) return []
    const t = (Date.now() - this.debutMs) / 1000
    const voix = this.micro.ecoute.etat()
    const mots = this.suivi.mots()
    const bequilles = this.compteur?.examiner(mots).map((o) => o.expression) ?? []

    let motsSautes = 0
    if (this.texte) {
      this.lecture = suivreLecture(this.texte, mots)
      const sautes = this.lecture.lus.slice(0, this.lecture.position).filter((lu) => !lu).length
      motsSautes = Math.max(0, sautes - this.sautesVus)
      this.sautesVus = Math.max(this.sautesVus, sautes)
    }

    if (voix.parle) {
      this.paroleS += dt
      const db = voix.volumeParoleDb
      if (db !== null && db >= VOLUME_VERT.min && db <= VOLUME_VERT.max) {
        this.vertS += dt
      }
    }
    // Before the first word, the wait counts as silence: the light is red, the air is dead.
    const silenceS = voix.parle ? 0 : this.dernierParole === 0 ? t : voix.silenceS
    const tiradeS = voix.parle && this.debutTirade !== null ? voix.t - this.debutTirade : 0
    const pauseFinie = this.pauseFinie
    this.pauseFinie = undefined
    if (
      pauseFinie &&
      pauseFinie.dureeS >= 0.5 &&
      pauseFinie.dureeS <= this.segment.blancMaxS &&
      pauseFinie.paroleAvantS >= 1.5
    ) {
      this.pausesReussies += 1
    }

    return this.public.avancer(dt, {
      t,
      parle: voix.parle,
      silenceS,
      volumeDb: voix.volumeParoleDb,
      bequilles,
      ...(pauseFinie ? { pauseFinie } : {}),
      tiradeS,
      motsSautes,
    })
  }

  /** The jingle: listening stops, the session stays for the end sounds (`liberer` after). */
  async rendreLAntenne(): Promise<Bilan> {
    await this.micro.arreter({ garderSession: true })
    const lecture = this.texte ? suivreLecture(this.texte, this.suivi.mots()) : null
    return {
      spectateurs: this.public.spectateurs,
      pertes: this.public.pertes(),
      bequilles: this.compteur?.total() ?? 0,
      pausesReussies: this.pausesReussies,
      partVolumeVert: this.paroleS > 0 ? this.vertS / this.paroleS : 0,
      texteLu: lecture !== null && lecture.position >= lecture.lus.length - 1,
      // A segment without words always « hears » them; one that counts words needs at least one.
      motsEntendus: !this.besoinDeMots() || this.motsRecus || this.paroleS < 4,
    }
  }

  async liberer(): Promise<void> {
    await this.micro.rendreSession()
  }

  /** Leaves without a result: the person quit, or a call took the microphone. */
  async abandonner(): Promise<void> {
    await this.micro.arreter()
  }
}
