import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'

import { PortraitRebecca, SCENE_REBECCA, Voile } from '@/components/Rebecca'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

// Today's door to Rebecca: her on stage at the Pont du Gard, her portrait, and the one thing she
// has for the person this month. It was a small white row with a letter « R »; it is the only
// place the app sends people towards her, so it is drawn as the feature it is.

const RATIO_SCENE = 797 / 1080

export function CarteRebeccaAccueil({
  accroche,
  onOuvrir,
}: {
  accroche: string
  onOuvrir: () => void
}) {
  const [largeur, setLargeur] = useState(0)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('aujourdhui.avecRebecca')}. ${accroche}`}
      onPress={onOuvrir}
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      style={({ pressed }) => [styles.carte, pressed && styles.presse]}
    >
      {largeur > 0 ? (
        // The photo is upright and the card is wide: it is set from the top so her face stays in
        // the frame rather than the lectern.
        <Image
          source={SCENE_REBECCA}
          style={{
            position: 'absolute',
            left: 0,
            top: -largeur * 0.1,
            width: largeur,
            height: largeur / RATIO_SCENE,
          }}
          resizeMode="cover"
        />
      ) : null}
      <Voile id="rebecca-accueil" depart={0.2} opaciteBas={0.94} />
      <View style={styles.contenu}>
        <PortraitRebecca taille={52} />
        <View style={styles.textes}>
          <Text style={styles.etiquette}>{t('rebecca.etiquetteAccueil')}</Text>
          <Text style={styles.accroche} numberOfLines={2}>
            {accroche}
          </Text>
        </View>
        <View style={styles.fleche}>
          <Icone
            sf="arrow.right"
            material="arrow-forward"
            taille={18}
            couleur={couleurs.bleuNuit}
          />
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  carte: {
    height: 228,
    borderRadius: rayons.hero,
    overflow: 'hidden',
    backgroundColor: couleurs.bleuNuit,
    justifyContent: 'flex-end',
  },
  presse: { transform: [{ scale: 0.985 }] },
  contenu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    padding: espaces.m,
  },
  textes: { flex: 1, gap: 2 },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  accroche: {
    fontFamily: polices.extraBold,
    fontSize: 18,
    lineHeight: 23,
    color: couleurs.blanc,
  },
  fleche: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: couleurs.blanc,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
