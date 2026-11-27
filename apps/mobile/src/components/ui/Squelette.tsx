import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { useMinuteries } from '@/hooks/useMinuteries'
import { useContexteTheme, useTheme } from '@/theme/ThemeProvider'
import { espaces, rayons } from '@/theme/tokens'

// What a screen shows while its data is on the way: the shape of what is coming, breathing
// softly, never the word « Chargement ». Most screens are prefetched and never show it; when one
// does, it holds the layout so nothing jumps when the content lands.

/** Waits a beat before showing anything: a load that answers in a blink shows nothing at all. */
function useApparition(delaiMs = 140): boolean {
  const [visible, setVisible] = useState(false)
  const minuteries = useMinuteries()
  useEffect(() => minuteries.apres(delaiMs, () => setVisible(true)), [delaiMs, minuteries])
  return visible
}

function usePulsation() {
  const { animationsReduites } = useContexteTheme()
  const systeme = useReducedMotion()
  const immobile = animationsReduites || systeme
  const opacite = useSharedValue(1)
  useEffect(() => {
    if (immobile) return
    opacite.value = withRepeat(
      withTiming(0.45, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    )
  }, [immobile, opacite])
  return useAnimatedStyle(() => ({ opacity: opacite.value }))
}

/** One block of the coming content. */
export function Os({
  largeur = '100%',
  hauteur = 16,
  rayon = 6,
  style,
}: {
  largeur?: DimensionValue
  hauteur?: number
  rayon?: number
  style?: StyleProp<ViewStyle>
}) {
  const theme = useTheme()
  return (
    <View
      style={[
        { width: largeur, height: hauteur, borderRadius: rayon, backgroundColor: theme.carteDouce },
        style,
      ]}
    />
  )
}

/** A group of blocks that breathe together, shown after a beat. */
export function Squelette({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const visible = useApparition()
  const pulsation = usePulsation()
  return (
    <View accessibilityRole="progressbar" style={!visible && styles.cache}>
      <Animated.View style={[style, pulsation]}>{children}</Animated.View>
    </View>
  )
}

/** A card-shaped block with a few lines, the most common thing a list is made of. */
export function CarteSquelette({ hauteur, lignes = 2 }: { hauteur?: number; lignes?: number }) {
  const theme = useTheme()
  return (
    <View
      style={[
        styles.carte,
        { backgroundColor: theme.carte, borderColor: theme.carteDouce },
        hauteur ? { height: hauteur } : null,
      ]}
    >
      <Os largeur="45%" hauteur={12} />
      <Os largeur="80%" hauteur={20} />
      {Array.from({ length: Math.max(0, lignes - 1) }, (_v, i) => (
        <Os key={i} largeur={i % 2 === 0 ? '65%' : '50%'} hauteur={12} />
      ))}
    </View>
  )
}

/**
 * A whole pushed screen on its way: the title, a hero card, two cards. It replaces the Bulle and
 * the word that every screen used to show while its data arrived.
 */
export function EcranSquelette() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[styles.ecran, { backgroundColor: theme.fond, paddingTop: insets.top + espaces.xl }]}
    >
      <Squelette style={styles.pile}>
        <Os largeur={120} hauteur={12} />
        <Os largeur="75%" hauteur={30} rayon={rayons.m} />
        <Os hauteur={180} rayon={rayons.hero} style={styles.espace} />
        <CarteSquelette lignes={3} />
        <CarteSquelette lignes={2} />
      </Squelette>
    </View>
  )
}

const styles = StyleSheet.create({
  cache: { opacity: 0 },
  carte: {
    borderRadius: rayons.l,
    padding: espaces.m,
    gap: espaces.s,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ecran: { flex: 1, paddingHorizontal: espaces.xl },
  pile: { gap: espaces.m },
  espace: { marginTop: espaces.s },
})
