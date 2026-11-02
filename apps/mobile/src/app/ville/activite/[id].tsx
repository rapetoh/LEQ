// An activity of a place: its scenes, each with the best difficulty it was won at. A tap opens the
// scene. The person's own prepared moments and Rebecca's scenes carry their origin.
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { CarteSquelette } from '@/components/ui/Squelette'
import { t } from '@/i18n/fr'
import { useMaVille, useScenariosActivite, type ScenarioVu } from '@/services/ville/donnees'
import { nomNiveau } from '@/services/ville/scene'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'
import type { Rang } from '@leq/domaine'

export default function EcranActivite() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const ville = useMaVille()
  const scenarios = useScenariosActivite(typeof id === 'string' ? id : null)
  const activite = ville.data?.activites.find((a) => a.id === id)
  const lieu = ville.data?.lieux.find((l) => l.cle === activite?.lieu)

  return (
    <ScrollView
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.s, paddingBottom: insets.bottom + espaces.xxl },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('commun.retour')}
        onPress={() => router.back()}
        hitSlop={8}
        style={[styles.retour, { backgroundColor: theme.carte, borderColor: theme.bordure }]}
      >
        <Icone sf="chevron.left" material="arrow-back" taille={18} couleur={theme.texte} />
      </Pressable>

      {activite ? (
        <View style={styles.tete}>
          {lieu ? (
            <Text style={[styles.surtitre, { color: theme.texteTertiaire }]}>
              {lieu.nom.toUpperCase()}
            </Text>
          ) : null}
          <Text style={[styles.titre, { color: theme.texte }]}>{activite.titre}</Text>
          <Text style={[styles.description, { color: theme.texteSecondaire }]}>
            {activite.description}
          </Text>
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
                onPress={() => router.push({ pathname: '/ville/scene/[id]', params: { id: s.id } })}
              />
            </Animated.View>
          ))}
        </View>
      ) : (
        <Text style={[styles.description, { color: theme.texteSecondaire }]}>
          {t('ville.activite.vide')}
        </Text>
      )}
    </ScrollView>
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
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.carte,
        { backgroundColor: theme.carte, borderColor: theme.bordure },
        pressed && styles.appuye,
      ]}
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
            <View style={styles.crans}>
              {[1, 2, 3, 4].map((r) => (
                <View
                  key={r}
                  style={[
                    styles.cran,
                    { backgroundColor: r <= meilleur ? couleurs.or : theme.bordure },
                  ]}
                />
              ))}
            </View>
            <Text style={[styles.gagneeTexte, { color: theme.texteSecondaire }]}>
              {t('ville.activite.gagneeEn', { niveau: nomNiveau(meilleur as Rang) })}
            </Text>
          </View>
        ) : null}
      </View>
      <Icone
        sf="chevron.right"
        material="chevron-right"
        taille={16}
        couleur={theme.texteTertiaire}
      />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  contenu: { paddingHorizontal: espaces.m, gap: espaces.l },
  retour: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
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
  appuye: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  carteCorps: { flex: 1, gap: 4 },
  origine: { fontFamily: polices.extraBold, fontSize: 11, letterSpacing: 1 },
  carteTitre: { ...typographie.titreCarte },
  accroche: { ...typographie.petit, fontSize: 14, lineHeight: 20 },
  gagnee: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  crans: { flexDirection: 'row', gap: 3 },
  cran: { width: 14, height: 5, borderRadius: 3 },
  gagneeTexte: { fontFamily: polices.bold, fontSize: 12 },
})
