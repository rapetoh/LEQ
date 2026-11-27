import { Tabs, useNavigation } from 'expo-router'
import { useEffect } from 'react'

import { BarreOnglets, type DefinitionOnglet } from '@/components/BarreOnglets'
import { Prechargement } from '@/components/Prechargement'
import { t } from '@/i18n/fr'
import { useDrapeaux } from '@/services/configuration'
import { tenirPileRacine } from '@/services/onglets'
import { useTheme } from '@/theme/ThemeProvider'

// Bottom tabs: Aujourd'hui, L'Arène (only when the flag is on, per mockup C0), Défis, Jeux,
// Progrès, Moi. With the flag « ville », La Ville takes the place of Défis and Jeux
// (docs/VILLE.md): five tabs, the city in the middle. The bar itself is the mockup's floating
// pill (components/BarreOnglets.tsx).

const ONGLETS: DefinitionOnglet[] = [
  { nom: 'aujourdhui', titre: t('onglets.aujourdhui'), sf: 'house.fill', material: 'home' },
  { nom: 'arene', titre: t('onglets.arene'), sf: 'flame.fill', material: 'local-fire-department' },
  { nom: 'defis', titre: t('onglets.defis'), sf: 'flag.fill', material: 'flag' },
  { nom: 'jeux', titre: t('onglets.jeux'), sf: 'gamecontroller.fill', material: 'sports-esports' },
  { nom: 'ville', titre: t('onglets.ville'), sf: 'building.2.fill', material: 'location-city' },
  { nom: 'progres', titre: t('onglets.progres'), sf: 'diamond.fill', material: 'show-chart' },
  { nom: 'moi', titre: t('onglets.moi'), sf: 'person.fill', material: 'person' },
]

export default function OngletsLayout() {
  const theme = useTheme()
  const drapeaux = useDrapeaux()
  // Hands the root stack to allerAOnglet (services/onglets.ts), so a tab is reached by going
  // back to these tabs, never by stacking a second copy of them.
  const pile = useNavigation()
  useEffect(() => tenirPileRacine(pile), [pile])
  // What is under the tabs, in the development console: a walk on the simulator reads it.
  useEffect(() => {
    if (!__DEV__) return
    return pile.addListener('state', () =>
      console.info(`pile: ${(pile.getState()?.routes ?? []).map((r) => r.name).join(' > ')}`),
    )
  }, [pile])
  // The tab holds three things: the week's subject, the duels and the face-à-face. It stays as
  // long as one of them is on; switching the Arena off used to take the other two with it.
  const areneActive =
    drapeaux.data?.arene === true ||
    drapeaux.data?.duels === true ||
    drapeaux.data?.face_a_face === true
  const villeActive = drapeaux.data?.ville === true
  const cache = (nom: string) =>
    (nom === 'arene' && !areneActive) ||
    (nom === 'ville' && !villeActive) ||
    ((nom === 'defis' || nom === 'jeux') && villeActive)
  const visibles = ONGLETS.filter((o) => !cache(o.nom))

  return (
    <>
      <Prechargement />
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.fond } }}
        tabBar={(props) => (
          <BarreOnglets state={props.state} navigation={props.navigation} onglets={visibles} />
        )}
      >
        {ONGLETS.map((onglet) => (
          <Tabs.Screen
            key={onglet.nom}
            name={onglet.nom}
            options={{
              title: onglet.titre,
              ...(cache(onglet.nom) ? { href: null } : {}),
              // La Ville mounts with the others: its page builds the city before the tab is opened.
              ...(onglet.nom === 'ville' && villeActive ? { lazy: false } : {}),
            }}
          />
        ))}
      </Tabs>
    </>
  )
}
