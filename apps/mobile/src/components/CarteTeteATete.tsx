import { Linking, StyleSheet, Text } from 'react-native'

import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { t } from '@/i18n/fr'
import { useConfiguration } from '@/services/configuration'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, typographie } from '@/theme/tokens'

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
      <Text style={[typographie.titreCarte, { color: theme.texte }]}>
        {t('rebecca.individuelCourt')}
      </Text>
      <Bouton
        libelle={t('rebecca.reserverSeance')}
        variante="secondaire"
        onPress={() => void Linking.openURL(lien)}
      />
    </Carte>
  )
}

const styles = StyleSheet.create({
  carte: { gap: espaces.s },
})
