import { describe, expect, it } from 'vitest'

import { MESURES_PRISE, REPONSE_MODELE, TRANSCRIPTION_PRISE } from '../retour/fixtures/prise.js'
import type { ContexteRetour } from '../retour/redaction.js'
import { ErreurOpenAI, REGLES_ECRITURE } from './client.js'
import {
  consigneRetour,
  entreeRetour,
  MODELE_RETOUR,
  RedacteurOpenAI,
  rejouable,
  schemaRetour,
  type TransportRetour,
} from './redacteur.js'

const CONFIG = { cle: 'sk-test' }

const CONTEXTE: ContexteRetour = {
  type: 'etape',
  transcription: TRANSCRIPTION_PRISE,
  mesures: MESURES_PRISE,
  sujet: {
    titre: 'Se présenter sans se presser',
    consigne: "Présente-toi en une minute. Prends ton temps, tu n'as pas besoin de tout dire.",
    focus: 'ton débit',
    texteLu: null,
    jeu: null,
  },
}

/** The answer the model gives, without any banned shape. */
const PROPRE = {
  ...REPONSE_MODELE,
  a_reprendre: [
    {
      titre: 'Tu as coupé ton idée en plein milieu',
      citation: "c'est, euh, c'est le moment où",
      t: 13,
      explication:
        "Le silence d'une seconde et demie arrive au milieu de la phrase, puis le « euh » et le « c'est » répété la relancent.",
    },
  ],
}

function reponse(contenu: unknown) {
  return {
    choices: [
      { message: { content: typeof contenu === 'string' ? contenu : JSON.stringify(contenu) } },
    ],
    usage: { prompt_tokens: 2100, completion_tokens: 480 },
  }
}

/** A transport that answers, in order, each of `reponses`; an Error is thrown instead. */
function transport(...reponses: unknown[]) {
  const corps: Array<Record<string, unknown>> = []
  const envoyer: TransportRetour = async (c) => {
    corps.push(c)
    const suivante = reponses.shift()
    if (suivante instanceof Error) throw suivante
    return suivante
  }
  return { envoyer, corps }
}

describe('RedacteurOpenAI', () => {
  it('writes the feedback in one call, with gpt-6-luna and a strict schema', async () => {
    const t = transport(reponse(PROPRE))
    const consomme: number[] = []
    const retour = await new RedacteurOpenAI(CONFIG, { transport: t.envoyer }).rediger({
      ...CONTEXTE,
      surConsommation: (partie) => consomme.push(partie.jetons_entree),
    })
    expect(t.corps).toHaveLength(1)
    expect(t.corps[0]?.['model']).toBe(MODELE_RETOUR)
    expect(MODELE_RETOUR).toBe('gpt-6-luna')
    expect(consomme).toEqual([2100])
    expect(retour?.forces).toHaveLength(2)
    expect(retour?.a_reprendre[0]?.citation).toBe("c'est, euh, c'est le moment où")
    expect(retour?.a_reprendre[0]?.t).toBe(12.67)
    expect(retour?.focus).toBeDefined()
  })

  it('tries once more when the first call fails, and never a third time', async () => {
    const t = transport(new Error('This operation was aborted'), reponse(PROPRE))
    const retour = await new RedacteurOpenAI(CONFIG, { transport: t.envoyer }).rediger(CONTEXTE)
    expect(t.corps).toHaveLength(2)
    expect(retour).not.toBeNull()

    const deux = transport(new Error('timeout'), new ErreurOpenAI('HTTP 503', 503), reponse(PROPRE))
    await expect(
      new RedacteurOpenAI(CONFIG, { transport: deux.envoyer }).rediger(CONTEXTE),
    ).rejects.toThrow('HTTP 503')
    expect(deux.corps).toHaveLength(2)
  })

  it('takes a cut or empty answer for a failure worth the retry', async () => {
    const t = transport(reponse('{"bilan": "Tu as'), reponse(PROPRE))
    expect(
      await new RedacteurOpenAI(CONFIG, { transport: t.envoyer }).rediger(CONTEXTE),
    ).not.toBeNull()
    expect(t.corps).toHaveLength(2)
  })

  it('does not retry what will be refused again', async () => {
    const t = transport(new ErreurOpenAI('HTTP 401', 401), reponse(PROPRE))
    await expect(
      new RedacteurOpenAI(CONFIG, { transport: t.envoyer }).rediger(CONTEXTE),
    ).rejects.toThrow('HTTP 401')
    expect(t.corps).toHaveLength(1)
    expect(rejouable(new ErreurOpenAI('quota', 429))).toBe(true)
  })

  it('asks for one rewrite when a sentence carries a banned shape, and ships the rewrite', async () => {
    const t = transport(reponse(REPONSE_MODELE), reponse(PROPRE))
    const retour = await new RedacteurOpenAI(CONFIG, { transport: t.envoyer }).rediger(CONTEXTE)
    expect(t.corps).toHaveLength(2)
    const messages = t.corps[1]?.['messages'] as Array<{ role: string; content: string }>
    expect(messages.at(-1)?.content).toContain('construction interdite')
    expect(retour?.a_reprendre).toHaveLength(1)
  })

  it('keeps the first answer, minus its banned sentences, when the rewrite fails', async () => {
    const t = transport(reponse(REPONSE_MODELE), new Error('timeout'))
    const retour = await new RedacteurOpenAI(CONFIG, { transport: t.envoyer }).rediger(CONTEXTE)
    expect(retour?.forces).toHaveLength(2)
    expect(retour?.a_reprendre).toEqual([])
  })

  it('does not spend a third call on a rewrite after a retry', async () => {
    const t = transport(new Error('timeout'), reponse(REPONSE_MODELE), reponse(PROPRE))
    const retour = await new RedacteurOpenAI(CONFIG, { transport: t.envoyer }).rediger(CONTEXTE)
    expect(t.corps).toHaveLength(2)
    expect(retour?.a_reprendre).toEqual([])
  })
})

describe('the prompt', () => {
  it('asks for the focus only when the défi announced one', () => {
    expect(consigneRetour('ton débit')).toContain('le retour regarderait « ton débit »')
    expect(consigneRetour(null)).not.toContain('5. focus')
    expect(schemaRetour(true).schema.required).toContain('focus')
    expect(schemaRetour(false).schema.required).not.toContain('focus')
  })

  it('gives the model the défi, the measures and the timed transcript', () => {
    const entree = entreeRetour(CONTEXTE)
    expect(entree).toContain('Défi du jour : « Se présenter sans se presser ».')
    expect(entree).toContain('Mots béquilles : 3')
    expect(entree).toContain("[1.8] Bonjour, je m'appelle Camille")
  })

  it('carries no dash and no curly apostrophe of its own', () => {
    // The shared writing rules name the two dashes to ban them; the rest is ours.
    const texte = consigneRetour('ton débit').replace(REGLES_ECRITURE, '')
    expect(/[\u2013\u2014\u2019]/u.test(texte)).toBe(false)
  })
})
