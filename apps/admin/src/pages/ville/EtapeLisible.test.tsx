import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EtapeSceneSchema } from '@leq/domaine'
import { EtapeLisible } from './EtapeLisible'

// The silent steps of 2026-11-05, read the way Rebecca checks them: what is cut, which tone is
// right, who in the room carries the signal, where the breaths fall.

const lire = (etape: unknown) =>
  render(
    <EtapeLisible
      etape={EtapeSceneSchema.parse(etape)}
      index={0}
      total={1}
      noms={new Map([['sam', 'Sam']])}
    />,
  )

describe('EtapeLisible, the silent steps', () => {
  it('strikes through what a speech can do without', () => {
    lire({
      mecanique: 'couper',
      consigne: 'Touche ce qui ne sert à rien.',
      passages: [
        {
          segments: [
            { texte: 'Alors, euh,', superflu: true },
            { texte: 'le train part', superflu: false },
            { texte: 'à 8 h.', superflu: false },
          ],
          explication: "L'ouverture tourne en rond.",
        },
      ],
    })
    expect(screen.getByRole('heading', { name: "Va à l'essentiel" })).toBeInTheDocument()
    expect(screen.getByText('Alors, euh,').tagName).toBe('DEL')
    expect(screen.getByText('le train part').tagName).toBe('SPAN')
  })

  it('shows under each superfluous piece why it can go', () => {
    lire({
      mecanique: 'couper',
      consigne: 'Touche ce qui ne sert à rien.',
      passages: [
        {
          segments: [
            { texte: 'Alors, euh,', superflu: true, pourquoi: "Deux mots avant l'heure du train." },
            { texte: 'le train part', superflu: false },
            { texte: 'à 8 h,', superflu: false },
            { texte: 'je crois.', superflu: true, pourquoi: '« Je crois » fait douter de 8 h.' },
          ],
          explication: "L'ouverture tourne en rond.",
        },
      ],
    })
    const raison = screen.getByText("Deux mots avant l'heure du train.")
    expect(raison.closest('li')?.querySelector('del')?.textContent).toBe('Alors, euh,')
    expect(screen.getByText('« Je crois » fait douter de 8 h.').closest('li')).not.toBeNull()
    expect(screen.getAllByText('je crois.')).toHaveLength(2)
  })

  it('marks the right tone, and who says it', () => {
    lire({
      mecanique: 'ecouter_ton',
      consigne: 'Choisis le ton qui rassure.',
      manches: [
        {
          par: 'sam',
          phrase: 'Le train aura vingt minutes de retard.',
          question: 'Laquelle rassure le quai ?',
          versions: [
            { ton: 'Voix posée, débit lent.', juste: true, explication: 'Le calme se transmet.' },
            { ton: 'Voix pressée, aiguë.', juste: false, explication: "L'urgence inquiète." },
          ],
        },
      ],
    })
    expect(screen.getByText('Dite par Sam')).toBeInTheDocument()
    expect(screen.getAllByText('Juste')).toHaveLength(1)
  })

  it('names who is in the room, their face and gesture, and who to spot', () => {
    lire({
      mecanique: 'lire_salle',
      consigne: 'Trouve qui décroche.',
      manches: [
        {
          public: [
            { place: 'public1', expression: 'joie' },
            { place: 'public2', expression: 'ennui', geste: 'tete_baissee' },
            { place: 'public3', expression: 'neutre' },
          ],
          question: 'Qui décroche ?',
          cibles: ['public2'],
          explication: 'La tête baissée trahit le décrochage.',
        },
      ],
    })
    expect(screen.getByText('Personne 2 · Air ennuyé, tête baissée')).toBeInTheDocument()
    expect(screen.getAllByText('À repérer')).toHaveLength(1)
  })

  it('shows each breath of a text as a thin bar', () => {
    lire({
      mecanique: 'pauses',
      consigne: 'Place les pauses.',
      texte: 'Mesdames et messieurs / ce soir / nous fêtons dix ans.',
    })
    expect(screen.getAllByRole('img', { name: 'Pause' })).toHaveLength(2)
    expect(screen.queryByText(/\//)).toBeNull()
  })

  it('files each idea under its box', () => {
    lire({
      mecanique: 'tri',
      consigne: 'Range chaque idée.',
      categories: [
        { cle: 'pour', nom: 'Pour' },
        { cle: 'contre', nom: 'Contre' },
      ],
      elements: [
        { texte: 'Le prix baisse.', categorie: 'pour' },
        { texte: 'Le pneu est lisse.', categorie: 'contre' },
        { texte: 'Il est léger.', categorie: 'pour' },
        { texte: 'Il grince.', categorie: 'contre' },
      ],
    })
    const pour = screen.getByText('Pour').closest('div')!
    expect(pour.textContent).toContain('Le prix baisse.')
    expect(pour.textContent).not.toContain('Il grince.')
  })
})
