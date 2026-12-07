import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DefilementVerre } from '@/components/ui/DefilementVerre'
import { EnteteEcran } from '@/components/EnteteEcran'
import { Bouton } from '@/components/ui/Bouton'
import { t } from '@/i18n/fr'
import { useConfiguration } from '@/services/configuration'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, typographie } from '@/theme/tokens'

// The rules of the weeks of the Arena worth a prize: Rebecca's text, as she wrote it, and the
// sentence Apple asks every contest in an app to carry (App Store guideline 5.3).
export default function Reglement() {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const configuration = useConfiguration()
  const texte = (configuration.data?.reglement_concours ?? '').trim()

  return (
    <DefilementVerre
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.l, paddingBottom: insets.bottom + espaces.l },
      ]}
    >
      <EnteteEcran titre={t('arene.reglementTitre')} />
      <Text style={[typographie.corps, { color: theme.texte }]} selectable>
        {texte}
      </Text>
      <Text style={[typographie.petit, { color: theme.texteSecondaire }]}>
        {t('arene.reglementApple')}
      </Text>
      <View style={styles.actions}>
        <Bouton libelle={t('commun.retour')} variante="secondaire" onPress={() => router.back()} />
      </View>
    </DefilementVerre>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.l },
  actions: { marginTop: 'auto', paddingTop: espaces.l },
})
