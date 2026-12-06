import { useRouter } from 'expo-router'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bouton } from '@/components/ui/Bouton'
import { Fondu, PhotoVivante, type ArretFondu } from '@/components/ui/Photo'
import { Titre } from '@/components/ui/Titre'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { t } from '@/i18n/fr'
import { compter } from '@/services/usage'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, typographie } from '@/theme/tokens'

// A1 · Bienvenue. The first thing a person sees of LEQ: a full room, every face turned to them,
// drawn from the app's own auditorium. The room melts into bleu nuit; the promise and the two
// buttons sit on the dark part, in the thumb's reach. Bulle, who drew the old version, waits for
// the microphone screen, where it listens.

const PHOTO = require('../../../assets/accueil/bienvenue.jpg')

/** Shade under the status bar, the room clear, then night from two thirds down. */
const FONDU: readonly ArretFondu[] = [
  [0, 0.45],
  [0.14, 0.05],
  [0.4, 0],
  [0.66, 0.6],
  [0.86, 1],
  [1, 1],
]

export default function Bienvenue() {
  const theme = useTheme()
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const reduites = useAnimationsReduites()
  const entree = (n: number) =>
    reduites ? {} : { entering: FadeInDown.delay(180 + n * 90).duration(520) }

  return (
    <View style={[styles.ecran, { backgroundColor: theme.hero }]}>
      <View style={[styles.photo, { height: Math.round(height * 0.66) }]}>
        <PhotoVivante source={PHOTO} amplitude={0.05} />
        <Fondu couleur={couleurs.bleuNuit} arrets={FONDU} />
      </View>

      <View style={[styles.bas, { paddingBottom: insets.bottom + espaces.l }]}>
        {/* The mark itself, not a letter and a dot standing in for it, above the promise. */}
        <Animated.View {...entree(0)}>
          <Image
            source={require('../../../assets/marque/sigle-blanc.png')}
            style={styles.marque}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel={t('marque')}
          />
        </Animated.View>
        <Animated.View {...entree(1)}>
          <Titre niveau="hero" surFondSombre>
            {t('accueil.bienvenue.titre')}
          </Titre>
        </Animated.View>
        <Animated.View {...entree(2)}>
          <Text style={[typographie.corps, { color: theme.heroTexteSecondaire }]}>
            {t('accueil.bienvenue.sousTitre')}
          </Text>
        </Animated.View>
        <Animated.View {...entree(3)} style={styles.actions}>
          <Bouton
            libelle={t('accueil.bienvenue.commencer')}
            relief
            onPress={() => {
              compter('accueil_commence')
              router.push('/accueil/decouverte')
            }}
          />
          <Bouton
            libelle={t('accueil.bienvenue.dejaUnCompte')}
            variante="texte"
            surFondSombre
            onPress={() => router.push('/accueil/compte?mode=connexion')}
          />
        </Animated.View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, justifyContent: 'flex-end' },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  marque: { width: 80, height: 24, marginBottom: espaces.xs },
  bas: { paddingHorizontal: espaces.xl, gap: espaces.m },
  actions: { gap: espaces.xs, marginTop: espaces.m },
})
