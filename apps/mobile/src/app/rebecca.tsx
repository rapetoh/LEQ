import { useRouter } from 'expo-router'
import { RefreshControl, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DefilementVerre } from '@/components/ui/DefilementVerre'
import { CarteAtelier } from '@/components/CarteAtelier'
import { CarteTeteATete } from '@/components/CarteTeteATete'
import { Bouton } from '@/components/ui/Bouton'
import { Titre } from '@/components/ui/Titre'
import { t } from '@/i18n/fr'
import { useActualisation } from '@/services/actualisation'
import { useBoutique } from '@/services/progres'
import { useAteliers } from '@/services/rebecca'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, typographie } from '@/theme/tokens'

// F1 · Le pont vers Rebecca. Reached from a victory or from G1, never by a popup: her next
// workshop when there is one, and the hour with her.

export default function Rebecca() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const ateliers = useAteliers()
  const boutique = useBoutique()
  const prochain = ateliers.data?.[0] ?? null
  const cout = prochain?.recompense_id
    ? (boutique.data?.recompenses.find((r) => r.id === prochain.recompense_id)?.cout_points ?? null)
    : null
  return (
    <DefilementVerre
      refreshControl={
        <RefreshControl
          refreshing={actualisation}
          onRefresh={() => void actualiser()}
          tintColor={theme.lien}
        />
      }
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.xl, paddingBottom: insets.bottom + espaces.xl },
      ]}
    >
      <Text style={[typographie.etiquette, styles.majuscules, { color: theme.texteTertiaire }]}>
        {t('rebecca.titre')}
      </Text>
      <Titre niveau="ecran">{t('rebecca.corps')}</Titre>

      {prochain ? <CarteAtelier atelier={prochain} coutPlace={cout} /> : null}

      <CarteTeteATete />

      <View style={styles.actions}>
        <Bouton
          libelle={t('rebecca.voirRecompenses')}
          variante="secondaire"
          onPress={() => router.push('/recompenses')}
        />
        <Bouton libelle={t('rebecca.plusTard')} variante="texte" onPress={() => router.back()} />
      </View>
    </DefilementVerre>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.m },
  majuscules: { textTransform: 'uppercase', letterSpacing: 1 },
  actions: { marginTop: 'auto', gap: espaces.s, paddingTop: espaces.l },
})
