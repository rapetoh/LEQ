import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { Plateau } from '@/components/enDirect/Plateau'
import { EnteteEcran } from '@/components/EnteteEcran'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { etoilesTotales, useProgresEnDirect } from '@/services/enDirect/progres'
import { CHAPITRE_1 } from '@/services/enDirect/segments'
import { FondSombre } from '@/theme/FondSombre'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// The games, as a library (docs/JEUX.md). Each game is a career of its own; « En direct » is the
// first. Its card is the show's set itself, the host behind the desk, and where the person is.

const HAUTEUR_CARTE = 500

export default function Jeux() {
  const theme = useTheme()
  const router = useRouter()
  const espaceBarre = useEspaceBarreOnglets()
  const progres = useProgresEnDirect()
  const etoiles = etoilesTotales(progres.data ?? {})
  const commence = etoiles > 0
  const [largeur, setLargeur] = useState(0)
  const repos = useSharedValue(0)

  const ouvrir = () => router.push('/jeux/en-direct')

  return (
    <ScrollView
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[styles.contenu, { paddingBottom: espaceBarre }]}
    >
      <EnteteEcran titre={t('onglets.jeux')} />
      <FondSombre>
        <Pressable
          onPress={ouvrir}
          onLayout={(e: LayoutChangeEvent) => setLargeur(e.nativeEvent.layout.width)}
          style={({ pressed }) => [styles.carte, pressed && styles.carteAppuyee]}
          accessibilityRole="button"
          accessibilityLabel={t('jeux.enDirect.nom')}
        >
          {largeur > 0 ? (
            <Plateau
              bouche={repos}
              niveau={repos}
              rebond={repos}
              position="scene"
              taille={{ largeur, hauteur: HAUTEUR_CARTE }}
            />
          ) : null}
          {largeur > 0 ? (
            <Svg width={largeur} height={HAUTEUR_CARTE} style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="voileCarte" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0.5" stopColor="#020817" stopOpacity="0" />
                  <Stop offset="0.63" stopColor="#020817" stopOpacity="0.92" />
                  <Stop offset="1" stopColor="#020817" stopOpacity="1" />
                </LinearGradient>
              </Defs>
              <Rect width={largeur} height={HAUTEUR_CARTE} fill="url(#voileCarte)" />
            </Svg>
          ) : null}
          <View style={styles.badge}>
            <Icone
              sf="dot.radiowaves.left.and.right"
              material="podcasts"
              taille={13}
              couleur={couleurs.blanc}
            />
            <Text style={styles.badgeTexte}>{t('jeux.enDirect.enDirect').toUpperCase()}</Text>
          </View>
          <View style={styles.bas}>
            <Text style={styles.chapitre}>
              {`${t('jeux.enDirect.chapitre', { n: 1 }).toUpperCase()} · ${t('jeux.enDirect.chapitre1').toUpperCase()}`}
            </Text>
            <Text style={styles.nom}>{t('jeux.enDirect.nom')}</Text>
            <Text style={styles.accroche}>{t('jeux.enDirect.accroche')}</Text>
            <View style={styles.ligne}>
              <View style={styles.etoiles}>
                <Icone sf="star.fill" material="star" taille={14} couleur={couleurs.or} />
                <Text style={styles.etoilesTexte}>
                  {t('jeux.enDirect.progression', { n: etoiles, total: CHAPITRE_1.length * 3 })}
                </Text>
              </View>
            </View>
            <Bouton
              libelle={commence ? t('jeux.enDirect.continuer') : t('jeux.enDirect.jouer')}
              onPress={ouvrir}
              relief
            />
          </View>
        </Pressable>
      </FondSombre>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  contenu: { paddingHorizontal: espaces.m, gap: espaces.m },
  carte: {
    height: HAUTEUR_CARTE,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: couleurs.bleuNuit,
  },
  carteAppuyee: { transform: [{ scale: 0.985 }] },
  badge: {
    position: 'absolute',
    top: espaces.m,
    left: espaces.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    backgroundColor: '#FF2D55',
  },
  badgeTexte: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1,
    color: couleurs.blanc,
  },
  bas: {
    position: 'absolute',
    left: espaces.l,
    right: espaces.l,
    bottom: espaces.l,
    gap: espaces.xs,
  },
  chapitre: { fontFamily: polices.extraBold, fontSize: 11, letterSpacing: 1.4, color: couleurs.or },
  nom: { ...typographie.titreHero, color: couleurs.blanc },
  accroche: { ...typographie.corps, color: couleurs.encre3 },
  ligne: { flexDirection: 'row', alignItems: 'center', paddingBottom: espaces.xs },
  etoiles: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etoilesTexte: { fontFamily: polices.bold, fontSize: 13, color: couleurs.or },
})
