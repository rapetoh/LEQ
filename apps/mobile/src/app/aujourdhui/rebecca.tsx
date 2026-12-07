import type { Annonce } from '@leq/domaine'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CarteAtelier } from '@/components/CarteAtelier'
import { CarteTeteATete } from '@/components/CarteTeteATete'
import { ImageMedia } from '@/components/ImageMedia'
import { SCENE_REBECCA, Voile } from '@/components/Rebecca'
import { Carte } from '@/components/ui/Carte'
import { Icone } from '@/components/ui/Icone'
import { RANGEE_RETOUR, useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { t } from '@/i18n/fr'
import { useActualisation } from '@/services/actualisation'
import { useBoutique } from '@/services/progres'
import { useAnnonces, useAteliers } from '@/services/rebecca'
import { ilYA } from '@/services/rythme'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// B1b · Avec Rebecca, ce mois-ci. Rebecca on stage across the top of the page, then what she has
// for the person: her workshops, the hour with her, her announcements with their pictures. Each
// block shows only when it holds something.
//
// It was a column of white cards under a plain title, and the picture Roch published with his
// announcement was never shown (2026-10-10).

const HAUTEUR_SCENE = 380
const RATIO_SCENE = 797 / 1080
/** The space under « Avec Rebecca », where the sheet rises over the picture. */
const BAS_TITRES = espaces.xxl + espaces.m

export default function AvecRebecca() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const ateliers = useAteliers()
  const annonces = useAnnonces()
  const boutique = useBoutique()
  const [largeur, setLargeur] = useState(0)
  const couts = new Map(
    (boutique.data?.recompenses ?? []).map((r) => [r.id, r.cout_points] as const),
  )
  const listeAnnonces = annonces.data ?? []
  const { defilement, surDefilement } = useDefilement()
  const hauteurScene = HAUTEUR_SCENE + insets.top
  // Where « Avec Rebecca » goes under the glass row.
  const seuilTitre = hauteurScene - BAS_TITRES - 20 - insets.top - RANGEE_RETOUR

  return (
    <View style={styles.racine}>
      <Animated.ScrollView
        onScroll={surDefilement}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={actualisation}
            onRefresh={() => void actualiser()}
            tintColor={couleurs.blanc}
          />
        }
        style={{ backgroundColor: theme.fond }}
        contentContainerStyle={{ paddingBottom: insets.bottom + espaces.xxl }}
        onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      >
        <View style={[styles.scene, { height: hauteurScene }]}>
          {largeur > 0 ? (
            <Image
              source={SCENE_REBECCA}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: largeur,
                height: Math.max(hauteurScene, largeur / RATIO_SCENE),
              }}
              resizeMode="cover"
            />
          ) : null}
          <Voile id="rebecca-scene" depart={0.35} opaciteBas={0.96} />
          <View style={styles.titres}>
            <Text style={styles.surtitre}>{t('rebecca.ceMois')}</Text>
            <Text style={styles.titre}>{t('rebecca.avec')}</Text>
          </View>
        </View>

        <View style={[styles.feuille, { backgroundColor: theme.fond }]}>
          {(ateliers.data ?? []).map((atelier) => (
            <CarteAtelier
              key={atelier.id}
              atelier={atelier}
              coutPlace={atelier.recompense_id ? (couts.get(atelier.recompense_id) ?? null) : null}
            />
          ))}

          <CarteTeteATete />

          {listeAnnonces.length > 0 ? (
            <View style={styles.section}>
              <Text style={[typographie.titreSection, { color: theme.texte }]}>
                {t('rebecca.annonces')}
              </Text>
              {listeAnnonces.map((annonce) => (
                <CarteAnnonce key={annonce.id} annonce={annonce} />
              ))}
            </View>
          ) : null}
        </View>
      </Animated.ScrollView>
      <VerreStatut defilement={defilement} titre={t('rebecca.avec')} seuil={seuilTitre} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('commun.retour')}
        onPress={() => router.back()}
        hitSlop={8}
        style={[styles.retour, { top: insets.top + espaces.xs }]}
      >
        <Icone sf="chevron.left" material="arrow-back" taille={18} couleur={couleurs.bleuNuit} />
      </Pressable>
    </View>
  )
}

function CarteAnnonce({ annonce }: { annonce: Annonce }) {
  const theme = useTheme()
  return (
    <Carte style={styles.annonce}>
      {annonce.image_chemin ? (
        <ImageMedia chemin={annonce.image_chemin} ratio={4 / 3} style={styles.annonceImage} />
      ) : null}
      <View style={styles.annonceTexte}>
        <Text style={[typographie.etiquette, styles.majuscules, { color: theme.lien }]}>
          {ilYA(annonce.envoyee_le)}
        </Text>
        <Text style={[styles.annonceTitre, { color: theme.texte }]}>{annonce.titre}</Text>
        <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>{annonce.corps}</Text>
      </View>
    </Carte>
  )
}

const styles = StyleSheet.create({
  racine: { flex: 1 },
  scene: {
    overflow: 'hidden',
    backgroundColor: couleurs.bleuNuit,
    justifyContent: 'flex-end',
  },
  retour: {
    position: 'absolute',
    left: espaces.m,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titres: { paddingHorizontal: espaces.xl, paddingBottom: BAS_TITRES, gap: 4 },
  surtitre: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  titre: { ...typographie.titreHero, color: couleurs.blanc },
  // The content rises over the bottom of the photo, as a sheet: the page reads as one surface.
  feuille: {
    marginTop: -espaces.xl,
    borderTopLeftRadius: rayons.hero + 4,
    borderTopRightRadius: rayons.hero + 4,
    paddingTop: espaces.xl,
    paddingHorizontal: espaces.xl,
    gap: espaces.l,
  },
  section: { gap: espaces.m },
  annonce: { padding: 0, overflow: 'hidden' },
  annonceImage: { borderRadius: 0 },
  annonceTexte: { padding: espaces.l, gap: espaces.xs },
  annonceTitre: { fontFamily: polices.extraBold, fontSize: 20, lineHeight: 26 },
  majuscules: { textTransform: 'uppercase', letterSpacing: 1 },
})
