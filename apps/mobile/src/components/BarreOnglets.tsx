import { BlurView } from 'expo-blur'
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

// The tab bar of the mockup: a floating pill centred at the bottom, round icons, and the
// current tab opened into a bleu nuit pill with its icon in "or" and its name.
//
// It is glass, as iOS draws its own bars and the Dock: Liquid Glass where the system has it
// (iOS 26 and later), a system blur material before that, and the screen scrolls visibly behind
// it. It was a 94 % opaque cream until 2026-10-10.
//
// It floats over the screens: every scrolling tab has to leave room for it. The empty Progrès screen did not, and its one button sat entirely behind
// the pill, unreadable and barely tappable.

/** Height of the floating pill: a tab is 42 high inside 7 of padding on each side. */
export const HAUTEUR_BARRE_ONGLETS = 56

const VERRE_LIQUIDE = Platform.OS === 'ios' && isLiquidGlassAvailable()

/** What a tab screen must leave free at the bottom so the bar covers none of its content. */
export function useEspaceBarreOnglets(): number {
  const insets = useSafeAreaInsets()
  return HAUTEUR_BARRE_ONGLETS + insets.bottom + espaces.xs + espaces.l
}

export type DefinitionOnglet = { nom: string; titre: string; sf: NomSF; material: NomMaterial }

type Route = { key: string; name: string }
type Props = {
  state: { index: number; routes: Route[] }
  navigation: {
    emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented: boolean
    }
    navigate: (nom: string) => void
  }
  onglets: readonly DefinitionOnglet[]
}

export function BarreOnglets({ state, navigation, onglets }: Props) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const routeCourante = state.routes[state.index]?.name
  return (
    <View
      pointerEvents="box-none"
      style={[styles.zone, { paddingBottom: insets.bottom + espaces.xs }]}
    >
      <View style={styles.pilule}>
        {VERRE_LIQUIDE ? (
          <GlassView
            style={styles.matiere}
            glassEffectStyle="regular"
            colorScheme={theme.sombre ? 'dark' : 'light'}
          />
        ) : Platform.OS === 'ios' ? (
          <BlurView
            style={styles.matiere}
            intensity={80}
            tint={theme.sombre ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          />
        ) : (
          // Android blurs poorly behind a moving list; a near-opaque surface reads better there.
          <View
            style={[
              styles.matiere,
              {
                backgroundColor: theme.sombre
                  ? 'rgba(13, 42, 78, 0.94)'
                  : 'rgba(250, 248, 244, 0.94)',
              },
            ]}
          />
        )}
        {onglets.map((onglet) => {
          const route = state.routes.find((r) => r.name === onglet.nom)
          if (!route) return null
          const actif = routeCourante === onglet.nom
          const aller = () => {
            const evenement = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            })
            if (!actif && !evenement.defaultPrevented) navigation.navigate(onglet.nom)
          }
          return (
            <Pressable
              key={onglet.nom}
              accessibilityRole="tab"
              accessibilityState={{ selected: actif }}
              accessibilityLabel={onglet.titre}
              onPress={aller}
              style={[
                styles.onglet,
                actif && { backgroundColor: couleurs.bleuNuit, paddingHorizontal: 14 },
              ]}
            >
              <Icone
                sf={onglet.sf}
                material={onglet.material}
                taille={20}
                couleur={actif ? couleurs.or : theme.sombre ? couleurs.encre3 : couleurs.encre}
              />
              {actif ? <Text style={styles.libelle}>{onglet.titre}</Text> : null}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  pilule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    padding: 7,
    borderRadius: rayons.pilule,
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  // The material sits behind the tabs, clipped to the pill; the pill itself keeps its shadow.
  matiere: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: rayons.pilule,
    overflow: 'hidden',
  },
  onglet: {
    height: 42,
    minWidth: 42,
    borderRadius: rayons.pilule,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaces.xs,
  },
  libelle: { fontFamily: polices.extraBold, fontSize: 12.5, color: couleurs.blanc },
})
