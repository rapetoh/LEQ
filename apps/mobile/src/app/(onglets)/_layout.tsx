import { Tabs } from 'expo-router'

import { BarreOnglets, type DefinitionOnglet } from '@/components/BarreOnglets'
import { Prechargement } from '@/components/Prechargement'
import { t } from '@/i18n/fr'
import { useDrapeaux } from '@/services/configuration'
import { useTheme } from '@/theme/ThemeProvider'

// Bottom tabs: Aujourd'hui, L'Arène (only when the flag is on, per mockup C0), Défis, Jeux,
// Progrès, Moi. « Jeux » replaces « Défis » once « En direct » is validated (docs/JEUX.md).
// The bar itself is the mockup's floating pill (components/BarreOnglets.tsx).

const ONGLETS: DefinitionOnglet[] = [
  { nom: 'aujourdhui', titre: t('onglets.aujourdhui'), sf: 'house.fill', material: 'home' },
  { nom: 'arene', titre: t('onglets.arene'), sf: 'flame.fill', material: 'local-fire-department' },
  { nom: 'defis', titre: t('onglets.defis'), sf: 'flag.fill', material: 'flag' },
  { nom: 'jeux', titre: t('onglets.jeux'), sf: 'gamecontroller.fill', material: 'sports-esports' },
  { nom: 'progres', titre: t('onglets.progres'), sf: 'diamond.fill', material: 'show-chart' },
  { nom: 'moi', titre: t('onglets.moi'), sf: 'person.fill', material: 'person' },
]

export default function OngletsLayout() {
  const theme = useTheme()
  const drapeaux = useDrapeaux()
  // The tab holds three things: the week's subject, the duels and the face-à-face. It stays as
  // long as one of them is on; switching the Arena off used to take the other two with it.
  const areneActive =
    drapeaux.data?.arene === true ||
    drapeaux.data?.duels === true ||
    drapeaux.data?.face_a_face === true
  const visibles = ONGLETS.filter((o) => o.nom !== 'arene' || areneActive)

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
              ...(onglet.nom === 'arene' && !areneActive ? { href: null } : {}),
            }}
          />
        ))}
      </Tabs>
    </>
  )
}
