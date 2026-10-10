import { StyleSheet, Text, View } from 'react-native'

import { Bulle } from '@/components/Bulle'
import { Bouton } from '@/components/ui/Bouton'
import { EcranSquelette } from '@/components/ui/Squelette'
import { t } from '@/i18n/fr'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, typographie } from '@/theme/tokens'

// Full-screen states. A screen whose data is on the way shows its shape (EcranSquelette); the
// startup gate shows Bulle waiting, as the splash does. Neither says « Chargement ».

export function EcranChargement() {
  return <EcranSquelette />
}

export function EcranDemarrage() {
  const theme = useTheme()
  return (
    <View
      style={[styles.conteneur, { backgroundColor: theme.fond }]}
      accessibilityRole="progressbar"
      accessibilityLabel={t('commun.chargement')}
    >
      <Bulle taille="moyenne" visage="attend" />
    </View>
  )
}

export function EcranErreur({ message, reessayer }: { message: string; reessayer: () => void }) {
  const theme = useTheme()
  return (
    <View style={[styles.conteneur, { backgroundColor: theme.fond }]}>
      <Bulle taille="moyenne" calme />
      <Text style={[typographie.titreSection, styles.texte, { color: theme.texte }]}>
        {t('erreurs.generique')}
      </Text>
      <Text style={[typographie.corps, styles.texte, { color: theme.texteSecondaire }]}>
        {message}
      </Text>
      <Bouton libelle={t('commun.reessayer')} onPress={reessayer} style={styles.bouton} />
    </View>
  )
}

const styles = StyleSheet.create({
  conteneur: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: espaces.xl,
    gap: espaces.m,
  },
  texte: { textAlign: 'center' },
  bouton: { marginTop: espaces.s, alignSelf: 'stretch' },
})
