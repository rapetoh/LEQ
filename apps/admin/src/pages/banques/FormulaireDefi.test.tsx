import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { saisieVierge, type ModeleActe } from '../../modele/defis'
import { FormulaireDefi } from './FormulaireDefi'

const ACTES: ModeleActe[] = [
  {
    ordre: 1,
    titre: 'Poser sa voix',
    sous_titre: null,
    objectif: null,
    cree_le: 'x',
    modifie_le: 'x',
  },
]

function formulaire(noteMax: number | null) {
  const onEnregistrer = vi.fn()
  render(
    <MemoryRouter>
      <FormulaireDefi
        initiale={{
          ...saisieVierge(1, 1),
          cle: 'dire_bonjour',
          titre: 'Dire bonjour',
          consigne: 'Dis-le.',
          competence: 'voix',
          seuil_reussite: '40',
        }}
        actes={ACTES}
        creation={false}
        competences={['voix']}
        clesPrises={[]}
        enregistrement={false}
        noteMax={noteMax}
        onEnregistrer={onEnregistrer}
      />
    </MemoryRouter>,
  )
  return onEnregistrer
}

// The error replaces the help under the field: a threshold above the grid names the maximum.
describe('le seuil de réussite', () => {
  it('says the scale, then the maximum when the number is above it', async () => {
    const onEnregistrer = formulaire(30)
    expect(screen.getByText('Sur 30.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(screen.getByText('30 au maximum.')).toBeTruthy()
    expect(screen.queryByText('Sur 30.')).toBeNull()
    expect(onEnregistrer).not.toHaveBeenCalled()
  })

  it('shows no help line while the scale is loading', () => {
    formulaire(null)
    expect(screen.queryByText(/^Sur /)).toBeNull()
    expect(screen.queryByText(/grille/)).toBeNull()
  })
})
