import type { FamilleJournal } from '@leq/domaine'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Bulle } from '@/components/Bulle'
import {
  LigneJournal,
  LignesJournalSquelette,
  styleCarteJournal,
} from '@/components/journal/LigneJournal'
import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { Icone } from '@/components/ui/Icone'
import { Os, Squelette } from '@/components/ui/Squelette'
import { useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { t } from '@/i18n/fr'
import { useDrapeaux } from '@/services/configuration'
import { useFamillesJournal, useJournal } from '@/services/journal'
import { grouperParJour, type JourJournal } from '@/services/journalVue'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, polices, rayons, typographie } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// Le journal: everything the person has done, newest first, by day. Each row opens its feedback:
// a take its retour, a scene of La Ville its result, a face-à-face its debrief, a duel its
// verdict. The chips narrow to one family and only exist for a family that has rows. Pages
// arrive as the list scrolls; a page that fails keeps the rows already on screen.

export default function Journal() {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [famille, setFamille] = useState<FamilleJournal | null>(null)
  const familles = useFamillesJournal()
  const journal = useJournal(famille)
  const drapeaux = useDrapeaux()
  const reduites = useAnimationsReduites()
  const [actualisation, setActualisation] = useState(false)
  const { defilement, surDefilement } = useDefilement()

  const lignes = journal.data?.pages.flat() ?? []
  const jours = grouperParJour(lignes)
  const puces = familles.data ?? []

  const retour = () => {
    if (router.canGoBack()) router.back()
    else allerAOnglet('progres')
  }
  const actualiser = async () => {
    setActualisation(true)
    try {
      await Promise.all([journal.refetch(), familles.refetch()])
    } finally {
      setActualisation(false)
    }
  }
  const suite = () => {
    if (journal.hasNextPage && !journal.isFetchingNextPage && !journal.isFetchNextPageError) {
      void journal.fetchNextPage()
    }
  }

  const entete = (
    <View style={styles.entete}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('commun.retour')}
        onPress={retour}
        hitSlop={12}
        style={[styles.retour, { backgroundColor: theme.carte }]}
      >
        <Icone sf="chevron.left" material="chevron-left" taille={18} couleur={theme.texte} />
      </Pressable>
      <Text style={[styles.titre, { color: theme.texte }]} accessibilityRole="header">
        {t('journal.titre')}
      </Text>
      {puces.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.puces}
          style={styles.pucesDefilement}
        >
          {([null, ...puces] as (FamilleJournal | null)[]).map((cle) => {
            const choisie = famille === cle
            return (
              <Pressable
                key={cle ?? 'tout'}
                accessibilityRole="button"
                accessibilityState={{ selected: choisie }}
                onPress={() => setFamille(cle)}
                style={({ pressed }) => [
                  styles.puce,
                  choisie
                    ? { backgroundColor: theme.texte, borderColor: theme.texte }
                    : { backgroundColor: theme.carte, borderColor: theme.bordure },
                  pressed && styles.presse,
                ]}
              >
                <Text style={[styles.puceTexte, { color: choisie ? theme.fond : theme.texte }]}>
                  {t(`journal.familles.${cle ?? 'tout'}`)}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>
      ) : null}
    </View>
  )

  // Nothing on screen yet: the shape of what is coming, under the header that is already there.
  if (journal.isPending) {
    return (
      <View
        style={[styles.ecran, { backgroundColor: theme.fond, paddingTop: insets.top + espaces.s }]}
      >
        <View style={styles.cadre}>{entete}</View>
        <Squelette style={styles.pile}>
          {[3, 2, 2].map((nombre, i) => (
            <View key={i} style={styles.jour}>
              <Os largeur={i === 0 ? 110 : 150} hauteur={14} />
              <Carte style={styleCarteJournal}>
                <LignesJournalSquelette nombre={nombre} />
              </Carte>
            </View>
          ))}
        </Squelette>
      </View>
    )
  }

  // Nothing could be read and nothing was loaded before.
  if (journal.isError && lignes.length === 0) {
    return (
      <View
        style={[styles.ecran, { backgroundColor: theme.fond, paddingTop: insets.top + espaces.s }]}
      >
        <View style={styles.cadre}>{entete}</View>
        <View style={[styles.etat, styles.cadre]}>
          <Bulle taille="moyenne" calme />
          <Text style={[typographie.corps, styles.centre, { color: theme.texteSecondaire }]}>
            {t('journal.erreur')}
          </Text>
          <Bouton
            libelle={t('commun.reessayer')}
            onPress={() => void journal.refetch()}
            style={styles.boutonEtat}
          />
        </View>
      </View>
    )
  }

  const ville = drapeaux.data?.ville === true

  return (
    <Animated.View
      {...(reduites ? {} : { entering: FadeIn.duration(200) })}
      style={[styles.ecran, { backgroundColor: theme.fond }]}
    >
      <Animated.FlatList
        data={jours}
        onScroll={surDefilement}
        scrollEventThrottle={16}
        keyExtractor={(jour) => jour.cle}
        contentContainerStyle={[
          styles.liste,
          { paddingTop: insets.top + espaces.s, paddingBottom: insets.bottom + espaces.xxl },
        ]}
        ListHeaderComponent={entete}
        refreshControl={
          <RefreshControl
            refreshing={actualisation}
            onRefresh={() => void actualiser()}
            tintColor={theme.lien}
          />
        }
        onEndReached={suite}
        onEndReachedThreshold={0.6}
        renderItem={({ item: jour }: { item: JourJournal }) => (
          <View style={styles.jour}>
            <Text
              style={[styles.titreJour, { color: theme.texteSecondaire }]}
              accessibilityRole="header"
            >
              {jour.titre}
            </Text>
            <Carte style={styleCarteJournal}>
              {jour.lignes.map((ligne, index) => (
                <LigneJournal
                  key={`${ligne.genre}:${ligne.id}`}
                  ligne={ligne}
                  premiere={index === 0}
                />
              ))}
            </Carte>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.etat}>
            <Bulle taille="moyenne" visage="sourit" />
            <Text style={[typographie.titreSection, styles.centre, { color: theme.texte }]}>
              {t('journal.vide.titre')}
            </Text>
            <Bouton
              libelle={t(ville ? 'journal.vide.actionVille' : 'journal.vide.action')}
              onPress={() => allerAOnglet(ville ? 'ville' : 'aujourdhui')}
              style={styles.boutonEtat}
            />
          </View>
        }
        ListFooterComponent={
          journal.isFetchingNextPage ? (
            <Squelette style={styles.jour}>
              <Carte style={styleCarteJournal}>
                <LignesJournalSquelette nombre={2} />
              </Carte>
            </Squelette>
          ) : journal.isFetchNextPageError ? (
            <View style={styles.suiteEchouee}>
              <Text style={[typographie.petit, styles.centre, { color: theme.texteSecondaire }]}>
                {t('journal.erreurSuite')}
              </Text>
              <Bouton
                libelle={t('commun.reessayer')}
                variante="texte"
                onPress={() => void journal.fetchNextPage()}
              />
            </View>
          ) : null
        }
      />
      <VerreStatut defilement={defilement} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  liste: { paddingHorizontal: espaces.xl, gap: espaces.l },
  cadre: { paddingHorizontal: espaces.xl },
  pile: { gap: espaces.l, paddingHorizontal: espaces.xl, paddingTop: espaces.l },
  presse: { opacity: 0.8 },
  entete: { gap: espaces.m },
  retour: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titre: {
    fontFamily: polices.extraBold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.85,
    marginTop: -espaces.xs,
  },
  pucesDefilement: { marginHorizontal: -espaces.xl },
  puces: { gap: espaces.xs, paddingHorizontal: espaces.xl },
  puce: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: rayons.pilule,
    borderWidth: StyleSheet.hairlineWidth,
  },
  puceTexte: { fontFamily: polices.bold, fontSize: 13.5, lineHeight: 18 },
  jour: { gap: espaces.xs },
  titreJour: {
    fontFamily: polices.bold,
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: espaces.xxs,
  },
  etat: {
    alignItems: 'center',
    gap: espaces.m,
    paddingTop: espaces.xxxl,
    paddingHorizontal: espaces.m,
  },
  centre: { textAlign: 'center' },
  boutonEtat: { alignSelf: 'stretch', marginTop: espaces.s },
  suiteEchouee: { alignItems: 'center', gap: espaces.xxs, paddingTop: espaces.s },
})
