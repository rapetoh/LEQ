// The sheet that rises over the city's map: a place's, or a neighbour's house. One container for
// both, so they share the shade, the spring, the handle and the close button; `actions` sits
// beside the close button (a house's menu).
import type { ReactNode } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native'
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated'

import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces } from '@/theme/tokens'

export function FeuilleVille({
  onFermer,
  onLayout,
  actions,
  children,
}: {
  onFermer: () => void
  /** The height the sheet covers: the map keeps the walking character above it. */
  onLayout?: ((e: LayoutChangeEvent) => void) | undefined
  actions?: ReactNode
  children: ReactNode
}) {
  const theme = useTheme()
  const { height } = useWindowDimensions()
  const espaceBarre = useEspaceBarreOnglets()
  return (
    <>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onFermer}
        accessibilityRole="button"
        accessibilityLabel={t('commun.fermer')}
      >
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(200)}
          style={[StyleSheet.absoluteFill, styles.ombre]}
        />
      </Pressable>
      <Animated.View
        // A ratio, not a damping: Reanimated 4's springs weigh 4 with a stiffness of 900, where
        // damping(18) bounced the sheet past its place from the bottom of the screen.
        entering={SlideInDown.springify(450).dampingRatio(0.9)}
        exiting={SlideOutDown.duration(200)}
        style={[
          styles.feuille,
          {
            backgroundColor: theme.fond,
            maxHeight: Math.round(height * 0.72),
            paddingBottom: espaceBarre,
          },
        ]}
        onLayout={onLayout}
      >
        <View style={[styles.poignee, { backgroundColor: theme.bordure }]} />
        <View style={styles.coin}>
          {actions}
          <Pressable
            onPress={onFermer}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('commun.fermer')}
            style={[styles.rond, { backgroundColor: theme.carteDouce }]}
          >
            <Icone sf="xmark" material="close" taille={14} couleur={theme.texte} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.contenu} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </Animated.View>
    </>
  )
}

/** A round button of the sheet's corner, the size of the close button. */
export function BoutonCoin({
  sf,
  material,
  libelle,
  onPress,
  desactive = false,
}: {
  sf: Parameters<typeof Icone>[0]['sf']
  material: Parameters<typeof Icone>[0]['material']
  libelle: string
  onPress: () => void
  desactive?: boolean
}) {
  const theme = useTheme()
  return (
    <Pressable
      onPress={onPress}
      disabled={desactive}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: desactive }}
      style={({ pressed }) => [
        styles.rond,
        { backgroundColor: theme.carteDouce },
        (pressed || desactive) && styles.presse,
      ]}
    >
      <Icone sf={sf} material={material} taille={16} couleur={theme.texte} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  ombre: { backgroundColor: 'rgba(0, 22, 54, 0.18)' },
  feuille: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: espaces.s,
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  poignee: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: espaces.xs },
  coin: {
    position: 'absolute',
    top: espaces.m,
    right: espaces.m,
    flexDirection: 'row',
    gap: espaces.xs,
    zIndex: 2,
  },
  rond: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presse: { opacity: 0.6 },
  contenu: {
    paddingHorizontal: espaces.l,
    paddingTop: espaces.xs,
    paddingBottom: espaces.m,
  },
})
