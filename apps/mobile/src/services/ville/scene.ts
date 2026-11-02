// What a scene needs around its steps: the decor command built from the scenario's stage and
// the characters' looks, the light of the person's hour, the names of the four difficulties, how
// long a scenario takes, and the voice of a character on stage (its line spoken, its mouth moving).
import {
  estParlee,
  REGLAGES_RANG,
  type ApparenceVille,
  type Rang,
  type Scenario,
} from '@leq/domaine'
import type { Acteur, Action, Apparence, Commande, Moment as Lumiere } from '@leq/ville/protocole'

import { t } from '@/i18n/fr'

import type { PersonnageVu } from './donnees'
import { VoixScene } from './voix'

export type MiseEnScene = Scenario['decor']

/** The person's character before they make their own: the city's « toi ». */
export const APPARENCE_PAR_DEFAUT: ApparenceVille = {
  peau: '#a0643f',
  cheveux: { style: 'afro', couleur: '#231c1a' },
  tenue: 'chemise',
  haut: '#FFBD59',
  bas: '#26334f',
  chaussures: '#f4f1ea',
}

/** A look as the page reads it: the fields left out are absent, never undefined. */
export function versApparence(a: ApparenceVille): Apparence {
  return Object.fromEntries(
    Object.entries(a).filter(([, v]) => v !== undefined),
  ) as unknown as Apparence
}

/** The light of the person's own hour (the same cut as the page's `momentDe`). */
export function lumiereDe(heure = new Date().getHours()): Lumiere {
  if (heure >= 6 && heure < 10) return 'matin'
  if (heure >= 10 && heure < 18) return 'jour'
  if (heure >= 18 && heure < 21) return 'soir'
  return 'nuit'
}

/** The decor of a stage, with its cast dressed as the database says and « toi » as the person. */
export function commandeDecor(
  mise: MiseEnScene,
  personnages: ReadonlyMap<string, PersonnageVu>,
  moi: ApparenceVille | null,
): Commande {
  const acteurs: Acteur[] = []
  for (const d of mise.distribution) {
    const apparence =
      d.personnage === 'toi'
        ? (moi ?? APPARENCE_PAR_DEFAUT)
        : personnages.get(d.personnage)?.apparence
    if (!apparence) continue
    acteurs.push({ cle: d.personnage, place: d.place, apparence: versApparence(apparence) })
  }
  return {
    type: 'decor',
    decor: mise.cle,
    acteurs,
    moment: lumiereDe(),
    ...(mise.vue ? { vue: mise.vue } : {}),
    options: mise.options,
  }
}

export function nomNiveau(rang: Rang): string {
  return t(`ville.niveaux.n${rang}`)
}

/** About how long a scenario takes at a rank, in seconds: speaking time plus reading time. */
export function dureeEstimeeS(scenario: Scenario, rang: Rang): number {
  const k = REGLAGES_RANG[rang].duree
  let total = 0
  for (const e of scenario.etapes) {
    switch (e.mecanique) {
      case 'plaider':
      case 'tenir':
      case 'raconter':
        total += e.duree_s * k + 15
        break
      case 'improviser':
        total += e.preparation_s + e.duree_s * k + 10
        break
      case 'repondre':
        total += e.questions.reduce((s, q) => s + Math.min(q.duree_max_s, 35) + 6, 0)
        break
      case 'dialoguer':
        total += e.tours_max * 22
        break
      case 'debattre':
        total += e.tours * (e.duree_tour_s * k + 20)
        break
      case 'dire':
        total += e.duree_cible_s + 15
        break
      case 'echauffer':
        total += e.exercices.length * 15
        break
      case 'observer':
        total += e.duree_s
        break
      case 'choisir':
        total += e.manches.length * 25
        break
      case 'juger':
        total += 60
        break
      case 'ordonner':
        total += 40
        break
      case 'reperer':
        total += 45
        break
    }
  }
  return total
}

export function scenarioParle(scenario: Scenario): boolean {
  return scenario.etapes.some((e) => estParlee(e.mecanique))
}

/** The most a person may pick: the next difficulty after their best win, never past four. */
export function niveauMax(meilleur: number | null): Rang {
  return Math.min(4, (meilleur ?? 0) + 1) as Rang
}

/**
 * A character's voice on stage: the line spoken, the mouth moving while it plays, and the
 * listening made deaf for its length so the line is never taken for the person's words. When the
 * line cannot be heard, the mouth moves for the time it takes to read it.
 */
export class Plateau {
  private voix = new VoixScene()
  private fermee = false
  private sortie: ((c: Commande) => void) | null = null
  private readonly file: Commande[] = []

  /** Where the commands go: the scene's page, once it is mounted. Earlier ones wait. */
  brancher(sortie: (c: Commande) => void): void {
    this.sortie = sortie
    for (const c of this.file.splice(0)) sortie(c)
  }

  private envoyer(c: Commande): void {
    if (this.sortie) this.sortie(c)
    else this.file.push(c)
  }

  agir(cle: string, action: Action): void {
    if (!this.fermee) this.envoyer({ type: 'acteur', cle, action })
  }

  camera(vue: string): void {
    if (!this.fermee) this.envoyer({ type: 'camera', vue })
  }

  /**
   * A new audio context, once the microphone has claimed the session: a context opened before
   * the session changes category loses its output (the debate's lesson, services/sons.ts).
   */
  async renouveler(): Promise<void> {
    const ancienne = this.voix
    this.voix = new VoixScene()
    await ancienne.fermer()
  }

  /**
   * Says a written line (or a reply that came with its audio); resolves when it has been said.
   * `assourdir` is told for how long the phone speaks.
   */
  dire(
    personnage: string,
    texte: string,
    {
      audio,
      assourdir,
      surDebut,
    }: {
      audio?: string | null
      assourdir?: (ms: number) => void
      /** Called when the voice starts, with its length; 0 when there is no voice. */
      surDebut?: (ms: number) => void
    } = {},
  ): Promise<void> {
    return new Promise((fini) => {
      let termine = false
      let joue = false
      const finir = () => {
        if (termine) return
        termine = true
        this.agir(personnage, { nom: 'parler', actif: false })
        fini()
      }
      this.agir(personnage, { nom: 'parler', actif: true })
      const surFin = () => {
        if (joue) finir()
      }
      const jouer =
        audio !== undefined
          ? this.voix.direAudio(audio, surFin)
          : this.voix.dire(personnage, texte, surFin)
      void jouer.then((ms) => {
        surDebut?.(ms)
        if (ms > 0) {
          joue = true
          assourdir?.(ms + 150)
          setTimeout(finir, ms + 600)
          return
        }
        // No voice: the bubble stays while the line would be read.
        setTimeout(finir, Math.min(6000, 900 + texte.length * 45))
      })
    })
  }

  arreter(): void {
    this.voix.arreter()
  }

  async fermer(): Promise<void> {
    this.fermee = true
    await this.voix.fermer()
  }
}
