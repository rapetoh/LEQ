import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Icone } from '@/components/ui/Icone'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { FondSombre } from '@/theme/FondSombre'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

// The frame every game is played in: bleu nuit, the way out at the top left, the game's name,
// and what the game counts at the top right (lives, words caught, the sentence reached). Leaving
// asks first, because a game left halfway does not count.

export function CadreJeu({
  nom,
  droite,
  progression,
  onQuitter,
  children,
}: {
  nom: string
  /** What the game counts, top right. */
  droite?: ReactNode
  /** 0 to 1: the time or the questions left, drawn as a thin bar under the head. */
  progression?: number | undefined
  onQuitter: () => void
  children: ReactNode
}) {
  const theme = useTheme()
  useBarreEtatClaire()
  const insets = useSafeAreaInsets()

  const quitter = () =>
    Alert.alert(t('jeux.quitterTitre'), t('jeux.quitterCorps'), [
      { text: t('jeux.quitterNon'), style: 'cancel' },
      { text: t('jeux.quitterOui'), style: 'destructive', onPress: onQuitter },
    ])

  return (
    <FondSombre>
      <View
        style={[styles.ecran, { backgroundColor: theme.hero, paddingTop: insets.top + espaces.xs }]}
      >
        <View style={styles.entete}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('jeux.quitter')}
            onPress={quitter}
            hitSlop={12}
            style={({ pressed }) => [styles.quitter, pressed && { opacity: 0.7 }]}
          >
            <Icone sf="xmark" material="close" taille={18} couleur={couleurs.blanc} />
          </Pressable>
          <Text style={styles.nom} numberOfLines={1}>
            {nom}
          </Text>
          <View style={styles.droite}>{droite}</View>
        </View>
        {progression !== undefined ? <Barre valeur={progression} /> : null}
        <View style={[styles.corps, { paddingBottom: insets.bottom + espaces.m }]}>{children}</View>
      </View>
    </FondSombre>
  )
}

/** The time or the questions left, shrinking from full. */
function Barre({ valeur }: { valeur: number }) {
  const largeur = useSharedValue(valeur)
  useEffect(() => {
    largeur.set(withTiming(valeur, { duration: 250 }))
  }, [largeur, valeur])
  const style = useAnimatedStyle(() => ({ width: `${largeur.get() * 100}%` }))
  return (
    <View style={styles.barreFond}>
      <Animated.View
        style={[
          styles.barre,
          { backgroundColor: valeur < 0.2 ? couleurs.orange : couleurs.or },
          style,
        ]}
      />
    </View>
  )
}

/** The lives left, as hearts; the row shakes when one is lost. */
export function Vies({ restantes, total }: { restantes: number; total: number }) {
  const secousse = useSharedValue(0)
  const precedentes = useRef(restantes)
  useEffect(() => {
    if (restantes < precedentes.current) {
      secousse.set(
        withSequence(
          withTiming(6, { duration: 55 }),
          withTiming(-6, { duration: 55 }),
          withTiming(4, { duration: 55 }),
          withTiming(-4, { duration: 55 }),
          withTiming(0, { duration: 55 }),
        ),
      )
    }
    precedentes.current = restantes
  }, [restantes, secousse])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: secousse.get() }] }))
  return (
    <Animated.View
      style={[styles.vies, style]}
      accessibilityLabel={t('jeux.vies', { vies: restantes, total })}
    >
      {Array.from({ length: total }, (_v, i) => (
        <Icone
          key={i}
          sf={i < restantes ? 'heart.fill' : 'heart'}
          material={i < restantes ? 'favorite' : 'favorite-border'}
          taille={18}
          couleur={i < restantes ? couleurs.orange : couleurs.voileFort}
        />
      ))}
    </Animated.View>
  )
}

/** « 3 », « 2 », « 1 », then the game: the time to put the thumb in place. */
export function CompteARebours({ onFini }: { onFini: () => void }) {
  const [reste, setReste] = useState(3)
  const echelle = useSharedValue(0.6)
  const minuteries = useMinuteries()
  const fini = useRef(onFini)
  useEffect(() => {
    fini.current = onFini
  })
  useEffect(() => {
    if (reste === 0) {
      fini.current()
      return
    }
    echelle.set(0.6)
    echelle.set(withSpring(1, { damping: 9 }))
    return minuteries.apres(700, () => setReste((r) => r - 1))
  }, [reste, echelle, minuteries])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: echelle.get() }] }))
  if (reste === 0) return null
  return (
    <View style={styles.rebours} accessibilityLabel={t('jeux.compteARebours')}>
      <Animated.Text style={[styles.reboursChiffre, style]}>{reste}</Animated.Text>
    </View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingHorizontal: espaces.l,
    paddingVertical: espaces.xs,
  },
  quitter: {
    width: 36,
    height: 36,
    borderRadius: rayons.pilule,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.voile,
  },
  nom: {
    flex: 1,
    textAlign: 'center',
    color: couleurs.or,
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  droite: { minWidth: 36, alignItems: 'flex-end' },
  barreFond: {
    height: 4,
    marginHorizontal: espaces.l,
    borderRadius: 2,
    backgroundColor: couleurs.voile,
    overflow: 'hidden',
  },
  barre: { height: 4, borderRadius: 2 },
  corps: { flex: 1 },
  vies: { flexDirection: 'row', gap: 4 },
  rebours: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reboursChiffre: {
    color: couleurs.blanc,
    fontFamily: polices.extraBold,
    fontSize: 96,
    lineHeight: 110,
  },
})
