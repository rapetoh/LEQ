import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Plateau } from '@/components/enDirect/Plateau'
import { Icone } from '@/components/ui/Icone'
import { fr, t } from '@/i18n/fr'
import {
  estOuvert,
  etoilesTotales,
  segmentCourant,
  useProgresEnDirect,
} from '@/services/enDirect/progres'
import { CHAPITRE_1 } from '@/services/enDirect/segments'
import { FondSombre } from '@/theme/FondSombre'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// The chapter of « En direct » as the show's run sheet: each segment at its time slot, its stars,
// the next one to play marked « À toi », the ones after it locked until the one before is won.

const HAUTEUR_HERO = 340

function creneau(secondes: number): string {
  return `${String(Math.floor(secondes / 60)).padStart(2, '0')}:${String(secondes % 60).padStart(2, '0')}`
}

export default function Conducteur() {
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const progres = useProgresEnDirect()
  const donnees = progres.data ?? {}
  const courant = segmentCourant(donnees)
  const repos = useSharedValue(0)
  const { width } = useWindowDimensions()
  // Each segment's time slot on the run sheet: the sum of the ones before it.
  const creneaux = CHAPITRE_1.map((_s, i) =>
    CHAPITRE_1.slice(0, i).reduce((n, s) => n + s.dureeS, 0),
  )

  return (
    <FondSombre>
      <View style={styles.ecran}>
        <View style={styles.hero}>
          <Plateau
            bouche={repos}
            niveau={repos}
            rebond={repos}
            position="scene"
            taille={{ largeur: width, hauteur: HAUTEUR_HERO }}
            cadrage={{ largeurHote: 224, basHote: 24 }}
          />
          <View style={[styles.heroTete, { paddingTop: insets.top + espaces.xs }]}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              style={styles.retour}
              accessibilityRole="button"
              accessibilityLabel={t('commun.retour')}
            >
              <Icone
                sf="chevron.left"
                material="chevron-left"
                taille={20}
                couleur={couleurs.blanc}
              />
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.feuille}
          contentContainerStyle={[styles.contenu, { paddingBottom: insets.bottom + espaces.xxl }]}
        >
          <Text style={styles.surtitre}>
            {`${t('jeux.enDirect.nom').toUpperCase()} · ${t('jeux.enDirect.chapitre', { n: 1 }).toUpperCase()}`}
          </Text>
          <View style={styles.ligneTitre}>
            <Text style={styles.titre}>{t('jeux.enDirect.chapitre1')}</Text>
            <View style={styles.total}>
              <Icone sf="star.fill" material="star" taille={14} couleur={couleurs.or} />
              <Text
                style={styles.totalTexte}
              >{`${etoilesTotales(donnees)}/${CHAPITRE_1.length * 3}`}</Text>
            </View>
          </View>

          <View style={styles.liste}>
            {CHAPITRE_1.map((seg, i) => {
              const ouvert = estOuvert(donnees, i)
              const etoiles = donnees[seg.id]?.etoiles ?? 0
              const estCourant = i === courant && etoiles === 0
              const debut = creneaux[i] ?? 0
              const textes = fr.jeux.enDirect.segments[seg.id]
              return (
                <Animated.View key={seg.id} entering={FadeInDown.delay(60 * i).duration(260)}>
                  <Pressable
                    disabled={!ouvert}
                    onPress={() =>
                      router.push({ pathname: '/jeux/en-direct/[id]', params: { id: seg.id } })
                    }
                    style={({ pressed }) => [
                      styles.rangee,
                      estCourant && styles.rangeeCourante,
                      !ouvert && styles.rangeeFermee,
                      pressed && styles.rangeeAppuyee,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !ouvert }}
                    accessibilityHint={ouvert ? undefined : t('jeux.enDirect.verrouille')}
                  >
                    <Text style={[styles.creneau, estCourant && styles.creneauCourant]}>
                      {creneau(debut)}
                    </Text>
                    <View style={styles.milieu}>
                      <Text style={styles.nomSegment}>{textes.titre}</Text>
                      <Text style={styles.consigne} numberOfLines={1}>
                        {textes.consigne}
                      </Text>
                    </View>
                    {!ouvert ? (
                      <Icone sf="lock.fill" material="lock" taille={16} couleur={couleurs.encre2} />
                    ) : estCourant ? (
                      <View style={styles.aToi}>
                        <Text style={styles.aToiTexte}>{t('jeux.enDirect.aToi')}</Text>
                      </View>
                    ) : (
                      <View style={styles.etoiles}>
                        {[0, 1, 2].map((k) => (
                          <Icone
                            key={k}
                            sf="star.fill"
                            material="star"
                            taille={14}
                            couleur={k < etoiles ? couleurs.or : 'rgba(255, 255, 255, 0.18)'}
                          />
                        ))}
                      </View>
                    )}
                  </Pressable>
                </Animated.View>
              )
            })}
          </View>
        </ScrollView>
      </View>
    </FondSombre>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.bleuNuit },
  hero: { height: HAUTEUR_HERO, overflow: 'hidden' },
  heroTete: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: espaces.m },
  retour: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 8, 23, 0.5)',
  },
  feuille: {
    flex: 1,
    marginTop: -28,
    backgroundColor: '#071A3D',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.25)',
  },
  contenu: { paddingHorizontal: espaces.xl, paddingTop: espaces.xl, gap: espaces.s },
  surtitre: { fontFamily: polices.extraBold, fontSize: 11, letterSpacing: 1.4, color: couleurs.or },
  ligneTitre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titre: { ...typographie.titreEcran, color: couleurs.blanc },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(255, 189, 89, 0.12)',
  },
  totalTexte: {
    fontFamily: polices.extraBold,
    fontSize: 13,
    color: couleurs.or,
    fontVariant: ['tabular-nums'],
  },
  liste: { gap: espaces.xs, paddingTop: espaces.xs },
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: rayons.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  rangeeCourante: { borderColor: couleurs.or, backgroundColor: 'rgba(255, 189, 89, 0.1)' },
  rangeeFermee: { opacity: 0.5 },
  rangeeAppuyee: { transform: [{ scale: 0.98 }] },
  creneau: {
    fontFamily: polices.bold,
    fontSize: 13,
    color: couleurs.encre2,
    fontVariant: ['tabular-nums'],
    width: 44,
  },
  creneauCourant: { color: couleurs.or },
  milieu: { flex: 1, gap: 2 },
  nomSegment: { ...typographie.titreCarte, color: couleurs.blanc },
  consigne: { ...typographie.petit, color: couleurs.encre3 },
  aToi: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.or,
  },
  aToiTexte: { fontFamily: polices.extraBold, fontSize: 12, color: couleurs.bleuNuit },
  etoiles: { flexDirection: 'row', gap: 2 },
})
