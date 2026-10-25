/**
 * The live chat of « En direct »: each reaction of the audience becomes a line from a viewer
 * (src/i18n/dialogues.ts). The same line never comes twice in a row, nor the same viewer.
 */
import { dialogues } from '@/i18n/dialogues'

import type { Reaction } from './public'

export type TonMessage = 'bien' | 'mal' | 'neutre'

export interface MessageChat {
  id: number
  nom: string
  texte: string
  ton: TonMessage
}

const TONS: Record<Reaction['type'], TonMessage> = {
  bien: 'bien',
  bellePause: 'bien',
  retour: 'neutre',
  blanc: 'mal',
  bequille: 'mal',
  tropBas: 'mal',
  tropFort: 'mal',
  respire: 'mal',
  motSaute: 'mal',
}

export class Chat {
  private compteur = 0
  private dernierNom = ''
  private readonly dernieres = new Map<string, string>()

  constructor(private readonly alea: () => number = Math.random) {}

  private choisir<T>(liste: readonly T[], eviter?: T): T {
    const possibles = liste.length > 1 ? liste.filter((x) => x !== eviter) : liste
    return possibles[Math.floor(this.alea() * possibles.length)] ?? liste[0]!
  }

  reagir(reactions: readonly Reaction[]): MessageChat[] {
    return reactions.map((reaction) => {
      const lignes = dialogues.enDirect.chat[reaction.type]
      const ligne = this.choisir(lignes, this.dernieres.get(reaction.type))
      this.dernieres.set(reaction.type, ligne)
      const nom = this.choisir(dialogues.enDirect.spectateurs, this.dernierNom)
      this.dernierNom = nom
      const texte =
        reaction.type === 'bequille'
          ? ligne.replaceAll('{{mot}}', reaction.mot).replaceAll('{{n}}', String(reaction.total))
          : ligne
      this.compteur += 1
      return { id: this.compteur, nom, texte, ton: TONS[reaction.type] }
    })
  }
}
