// An activity of a place: its scenes, each with the best difficulty it was won at. A tap opens the
// scene. The person's own prepared moments and Rebecca's scenes carry their origin. The place's
// picture heads the page, as the city draws it, and melts into the page under the title.
import { BlurView } from 'expo-blur'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Appui } from '@/components/ui/Appui'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { Fondu, PhotoVivante, type ArretFondu } from '@/components/ui/Photo'
import { RANGEE_RETOUR, useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { BarresNiveau } from '@/components/ville/BarresNiveau'
import { CarteSquelette } from '@/components/ui/Squelette'
import { t } from '@/i18n/fr'
import { useMaVille, useScenariosActivite, type ScenarioVu } from '@/services/ville/donnees'
import { nomNiveau } from '@/services/ville/scene'
import { RATIO_VIGNETTE, vignetteDuLieu } from '@/services/ville/vignettes'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'
import type { Rang } from '@leq/domaine'

/** The place clear at the top, the page's own ground under the title. */
const FONDU_LIEU: readonly ArretFondu[] = [
  [0, 0],
  [0.45, 0],
  [0.8, 0.85],
  [1, 1],
]

/** The content rises over the bottom of the picture by this much. */
const CHEVAUCHEMENT = -84

export default function EcranActivite() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const ville = useMaVille()
  const scenarios = useScenariosActivite(typeof id === 'string' ? id : null)
  const activite = ville.data?.activites.find((a) => a.id === id)
  const lieu = ville.data?.lieux.find((l) => l.cle === activite?.lieu)
  const { width } = useWindowDimensions()
  const { defilement, surDefilement } = useDefilement()
  const hauteurLieu = Math.round(width / RATIO_VIGNETTE)
  // Where the large title (under its 16 pt surtitle) goes under the glass row.
  const seuilTitre = hauteurLieu + CHEVAUCHEMENT + 16 + 6 + 17 - insets.top - RANGEE_RETOUR
  const encreTrophee = theme.sombre ? couleurs.orangeSurNuit : couleurs.rouge

  return (
    <View style={[styles.racine, { backgroundColor: theme.fond }]}>
      <Animated.ScrollView
        onScroll={surDefilement}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.defile, { paddingBottom: insets.bottom + espaces.xxl }]}
      >
        <View style={[styles.lieu, { height: hauteurLieu }]}>
          {activite ? (
            <PhotoVivante source={vignetteDuLieu(activite.lieu)} amplitude={0.04} />
          ) : null}
          <Fondu couleur={theme.fond} arrets={FONDU_LIEU} />
        </View>
        <View style={styles.contenu}>
          {activite ? (
            <View style={styles.tete}>
              {lieu ? (
                <Text style={[styles.surtitre, { color: theme.accent }]}>
                  {lieu.nom.toUpperCase()}
                </Text>
              ) : null}
              <Text style={[styles.titre, { color: theme.texte }]}>{activite.titre}</Text>
              <Text style={[styles.description, { color: theme.texteSecondaire }]}>
                {activite.description}
              </Text>
              {activite.scenarios > 0 ? (
                <View
                  style={[
                    styles.compte,
                    {
                      backgroundColor:
                        activite.gagnes === 0
                          ? theme.carteDouce
                          : theme.sombre
                            ? couleurs.orangeSurNuitFond
                            : couleurs.orangeDoux,
                    },
                  ]}
                >
                  <Icone
                    sf="trophy.fill"
                    material="emoji-events"
                    taille={13}
                    couleur={activite.gagnes > 0 ? encreTrophee : theme.texteTertiaire}
                  />
                  <Text
                    style={[
                      styles.compteTexte,
                      { color: activite.gagnes > 0 ? encreTrophee : theme.texteSecondaire },
                    ]}
                  >
                    {t('ville.lieu.gagnees', { n: activite.gagnes, total: activite.scenarios })}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : ville.isPending ? (
            <CarteSquelette hauteur={90} />
          ) : (
            <Text style={[styles.description, { color: theme.texteSecondaire }]}>
              {t('ville.activite.introuvable')}
            </Text>
          )}

          {scenarios.isPending ? (
            <View style={styles.liste}>
              <CarteSquelette hauteur={84} />
              <CarteSquelette hauteur={84} />
              <CarteSquelette hauteur={84} />
            </View>
          ) : scenarios.isError ? (
            <View style={styles.liste}>
              <Text style={[styles.description, { color: theme.texteSecondaire }]}>
                {t('ville.carte.erreur')}
              </Text>
              <Bouton
                libelle={t('commun.reessayer')}
                onPress={() => void scenarios.refetch()}
                variante="secondaire"
              />
            </View>
          ) : scenarios.data && scenarios.data.length > 0 ? (
            <View style={styles.liste}>
              {scenarios.data.map((s, i) => (
                <Animated.View key={s.id} entering={FadeInDown.delay(i * 40).duration(240)}>
                  <CarteScenario
                    scenario={s}
                    onPress={() =>
                      router.push({ pathname: '/ville/scene/[id]', params: { id: s.id } })
                    }
                  />
                </Animated.View>
              ))}
            </View>
          ) : (
            <Text style={[styles.description, { color: theme.texteSecondaire }]}>
              {t('ville.activite.vide')}
            </Text>
          )}
        </View>
      </Animated.ScrollView>
      <VerreStatut defilement={defilement} titre={activite?.titre} seuil={seuilTitre} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('commun.retour')}
        onPress={() => router.back()}
        hitSlop={8}
        style={[styles.retour, { top: insets.top + espaces.xs }]}
      >
        <BlurView intensity={50} tint="light" style={StyleSheet.absoluteFill} />
        <Icone sf="chevron.left" material="arrow-back" taille={17} couleur={couleurs.bleuNuit} />
      </Pressable>
    </View>
  )
}

function CarteScenario({ scenario, onPress }: { scenario: ScenarioVu; onPress: () => void }) {
  const theme = useTheme()
  const meilleur = scenario.meilleur_rang
  const origine =
    scenario.origine === 'personnel'
      ? t('ville.activite.tonRendezVous')
      : scenario.origine === 'rebecca'
        ? t('ville.activite.deRebecca')
        : null
  return (
    <Appui
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.carte, { backgroundColor: theme.carte, borderColor: theme.bordure }]}
    >
      <View style={styles.carteCorps}>
        {origine ? (
          <Text style={[styles.origine, { color: theme.accent }]}>{origine.toUpperCase()}</Text>
        ) : null}
        <Text style={[styles.carteTitre, { color: theme.texte }]}>{scenario.titre}</Text>
        {scenario.accroche ? (
          <Text style={[styles.accroche, { color: theme.texteSecondaire }]} numberOfLines={2}>
            {scenario.accroche}
          </Text>
        ) : null}
        {meilleur ? (
          <View style={styles.gagnee}>
            <BarresNiveau rang={meilleur as Rang} couleur={couleurs.or} />
            <Text style={[styles.gagneeTexte, { color: theme.texteSecondaire }]}>
              {t('ville.activite.gagneeEn', { niveau: nomNiveau(meilleur as Rang) })}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.fleche, { backgroundColor: theme.carteDouce }]}>
        <Icone sf="chevron.right" material="chevron-right" taille={14} couleur={theme.lien} />
      </View>
    </Appui>
  )
}

const styles = StyleSheet.create({
  racine: { flex: 1 },
  defile: { flexGrow: 1 },
  lieu: { width: '100%', overflow: 'hidden' },
  contenu: { paddingHorizontal: espaces.m, gap: espaces.l, marginTop: CHEVAUCHEMENT },
  retour: {
    position: 'absolute',
    left: espaces.m,
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  compte: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: espaces.xxs,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
  },
  compteTexte: { fontFamily: polices.extraBold, fontSize: 12, lineHeight: 15 },
  fleche: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tete: { gap: 6, paddingHorizontal: espaces.xxs },
  surtitre: { fontFamily: polices.extraBold, fontSize: 12, letterSpacing: 1.2 },
  titre: { ...typographie.titreEcran },
  description: { ...typographie.corps },
  liste: { gap: espaces.s },
  carte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    borderRadius: rayons.xxl,
    borderWidth: 1,
    padding: espaces.m,
  },
  carteCorps: { flex: 1, gap: 4 },
  origine: { fontFamily: polices.extraBold, fontSize: 11, letterSpacing: 1 },
  carteTitre: { ...typographie.titreCarte },
  accroche: { ...typographie.petit, fontSize: 14, lineHeight: 20 },
  gagnee: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  gagneeTexte: { fontFamily: polices.bold, fontSize: 12 },
})
