import { render } from '@testing-library/react-native'

import OngletsLayout from '@/app/(onglets)/_layout'
import { useDrapeaux } from '@/services/configuration'
import { FournisseurTheme } from '@/theme/ThemeProvider'

// The layout decides which tabs exist; expo-router's Tabs is replaced by a flat list that
// renders a tab's title unless href is null, which is how expo-router removes a tab.
const mockPile = {
  dispatch: jest.fn(),
  addListener: () => () => undefined,
  getState: () => undefined,
}

jest.mock('expo-router', () => {
  const React = require('react')
  const { Text, View } = require('react-native')
  const Tabs = ({ children }: { children: React.ReactNode }) => <View>{children}</View>
  Tabs.Screen = ({
    name,
    options,
  }: {
    name: string
    options?: { title?: string; href?: unknown }
  }) => (options?.href === null ? null : <Text>{options?.title ?? name}</Text>)
  return { Tabs, useNavigation: () => mockPile }
})

jest.mock('@/components/ui/Icone', () => ({ Icone: () => null }))

jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn() }))
// The tabs' data is fetched ahead by a component that renders nothing; it is not what this
// test is about.
jest.mock('@/components/Prechargement', () => ({ Prechargement: () => null }))

const useDrapeauxMock = useDrapeaux as jest.Mock

async function rendre(arene: boolean, duels = false, face_a_face = false) {
  useDrapeauxMock.mockReturnValue({
    data: { arene, duels, face_a_face },
    isPending: false,
    isError: false,
  })
  return render(
    <FournisseurTheme>
      <OngletsLayout />
    </FournisseurTheme>,
  )
}

describe('OngletsLayout', () => {
  it('shows four tabs and no Arena tab while its three parts are all off', async () => {
    const ecran = await rendre(false)
    expect(ecran.queryByText("L'Arène")).toBeNull()
    expect(ecran.getByText("Aujourd'hui")).toBeTruthy()
    expect(ecran.getByText('Défis')).toBeTruthy()
    expect(ecran.getByText('Progrès')).toBeTruthy()
    expect(ecran.getByText('Moi')).toBeTruthy()
  })

  it('adds the Arena tab in second position when drapeaux.arene is on', async () => {
    const ecran = await rendre(true)
    const libelles = ["Aujourd'hui", "L'Arène", 'Défis', 'Progrès', 'Moi']
    for (const libelle of libelles) expect(ecran.getByText(libelle)).toBeTruthy()
    const ordre = libelles.map((libelle) => ecran.getByText(libelle))
    expect(ordre.map((noeud) => noeud.props.children)).toEqual(libelles)
  })

  it('keeps the Arena tab when only the duels or the face-à-face are on', async () => {
    expect((await rendre(false, true, false)).getByText("L'Arène")).toBeTruthy()
    expect((await rendre(false, false, true)).getByText("L'Arène")).toBeTruthy()
  })
})
