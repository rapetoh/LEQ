import { Linking, StyleSheet, Text, View } from 'react-native'

import { PortraitRebecca } from '@/components/Rebecca'
import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { useConfiguration } from '@/services/configuration'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, typographie } from '@/theme/tokens'

// The hour with Rebecca, booked where she takes bookings. The address is hers to set in the
// admin; without one the card is not shown, since a card that cannot be acted on is a dead end.

export function useLienReservation(): string {
  const configuration = useConfiguration()
  return configuration.data?.lien_reservation_rebecca ?? ''
}

export function CarteTeteATete() {
  const theme = useTheme()
  const lien = useLienReservation()
  if (lien === '') return null
  return (
    <Carte style={styles.carte}>
      <View style={styles.entete}>
        <PortraitRebecca taille={60} />
        <View style={styles.textes}>
          <Text style={[typographie.etiquette, styles.majuscules, { color: theme.texteTertiaire }]}>
            {t('rebecca.teteATeteEtiquette')}
          </Text>
          <Text style={[typographie.titreCarte, { color: theme.texte }]}>
            {t('rebecca.individuelCourt')}
          </Text>
        </View>
      </View>
      <Bouton
        libelle={t('rebecca.reserverSeance')}
        icone={
          <Icone sf="arrow.up.right" material="open-in-new" taille={16} couleur={couleurs.blanc} />
        }
        onPress={() => void Linking.openURL(lien)}
      />
    </Carte>
  )
}

const styles = StyleSheet.create({
  carte: { gap: espaces.m },
  entete: { flexDirection: 'row', alignItems: 'center', gap: espaces.m },
  textes: { flex: 1, gap: 2 },
  majuscules: { textTransform: 'uppercase', letterSpacing: 1 },
})
