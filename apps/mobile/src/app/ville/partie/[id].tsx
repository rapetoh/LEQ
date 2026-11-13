// A past play of La Ville, reopened from the journal: where and when it was played, at what
// difficulty, how it ended, and the same blocks its result showed (the character's decision, the
// lines, the written retour or the advice). A row written before 2026-11-12 kept only its
// measures, and shows those. « Rejouer la scène » opens the scene again while the person may
// still open it.
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { BlocRetour, LignesPartie } from '@/components/ville/BilanPartie'
import { RevuePartie } from '@/components/ville/RevuePartie'
import { Replique, Surtitre, Texte, TitreFeuille } from '@/components/ville/etapes/commun'
import { t } from '@/i18n/fr'
import { dateCourte } from '@/services/progresVue'
import { usePartie } from '@/services/ville/donnees'
import { lignesAffichees, lignesMesures, type PartieVue } from '@/services/ville/partie'
import { nomNiveau } from '@/services/ville/scene'
import { FondSombre } from '@/theme/FondSombre'
import { couleurs, espaces, polices, typographie } from '@/theme/tokens'

export default function EcranPartie() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const partie = usePartie(typeof id === 'string' ? id : null)
  useBarreEtatClaire()

  return (
    <FondSombre>
      <ScrollView
        style={styles.ecran}
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.s, paddingBottom: insets.bottom + espaces.xl },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('commun.retour')}
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.retour}
        >
          <Icone sf="chevron.left" material="arrow-back" taille={18} couleur={couleurs.blanc} />
        </Pressable>

        {partie.isPending ? (
          <Attente />
        ) : partie.isError ? (
          <View style={styles.etat}>
            <Texte>{t('ville.partie.erreur')}</Texte>
            <Bouton
              libelle={t('commun.reessayer')}
              onPress={() => void partie.refetch()}
              variante="nuit"
            />
          </View>
        ) : !partie.data ? (
          <View style={styles.etat}>
            <Texte>{t('ville.partie.introuvable')}</Texte>
            <Bouton libelle={t('commun.retour')} onPress={() => router.back()} variante="nuit" />
          </View>
        ) : (
          <Partie
            partie={partie.data}
            onRejouer={() =>
              router.push({
                pathname: '/ville/scene/[id]',
                params: { id: partie.data!.scenarioId },
              })
            }
          />
        )}
      </ScrollView>
    </FondSombre>
  )
}

function Partie({ partie, onRejouer }: { partie: PartieVue; onRejouer: () => void }) {
  const ou = [partie.lieu, partie.activite].filter((x): x is string => x !== null).join(' · ')
  const titre = partie.titreScene ?? partie.activite ?? t('ville.partie.sceneRetiree')
  // A row that kept its lines shows them as its result did; an older one, its measures.
  const lignes =
    partie.lignes.length > 0
      ? lignesAffichees(partie.lignes, partie.moments, partie.rang)
      : lignesMesures(partie)
  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.partie}>
      <View style={styles.tete}>
        {ou !== '' ? <Surtitre>{ou}</Surtitre> : null}
        <TitreFeuille>{titre}</TitreFeuille>
        <Text style={styles.meta}>
          {t('ville.partie.meta', {
            date: dateCourte(partie.joueLe),
            niveau: nomNiveau(partie.rang),
          })}
        </Text>
      </View>
      <Text
        style={[
          styles.verdict,
          partie.issue === 'perdue' && styles.verdictPerdu,
          partie.issue === 'interrompue' && styles.verdictInterrompu,
        ]}
      >
        {partie.issue === 'gagnee'
          ? t('ville.resultat.gagne')
          : partie.issue === 'perdue'
            ? t('ville.resultat.perdu')
            : t('ville.partie.interrompue')}
      </Text>
      {partie.decision ? (
        <Replique nom={partie.decision.nom} texte={partie.decision.texte} />
      ) : null}
      <LignesPartie lignes={lignes} />
      <BlocRetour
        etat={partie.retour ? { etat: 'pret', retour: partie.retour } : { etat: 'aucun' }}
        conseil={partie.conseil}
      />
      <RevuePartie blocs={partie.revue} />
      {partie.parlee ? (
        <Text style={styles.automatique}>{t('ville.resultat.automatique')}</Text>
      ) : null}
      {partie.titreScene ? (
        <Animated.View entering={FadeInDown.delay(200).duration(260)} style={styles.actions}>
          <Bouton libelle={t('ville.partie.rejouer')} onPress={onRejouer} relief />
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

/** The shape of a play while it loads, breathing on the dark ground. */
function Attente() {
  return (
    <View style={styles.attente} accessibilityRole="progressbar">
      <View style={[styles.os, { width: '40%', height: 12 }]} />
      <View style={[styles.os, { width: '75%', height: 24 }]} />
      <View style={[styles.os, { width: '30%', height: 44, alignSelf: 'center' }]} />
      <View style={[styles.os, { width: '100%', height: 18 }]} />
      <View style={[styles.os, { width: '90%', height: 18 }]} />
      <View style={[styles.os, { width: '100%', height: 96 }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.bleuNuit },
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.m },
  retour: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.voile,
  },
  etat: { gap: espaces.m, paddingTop: espaces.l },
  partie: { gap: espaces.s },
  tete: { gap: 6 },
  meta: { fontFamily: polices.bold, fontSize: 13, color: couleurs.encre2 },
  verdict: {
    fontFamily: polices.extraBold,
    fontSize: 40,
    lineHeight: 46,
    textAlign: 'center',
    color: couleurs.or,
    letterSpacing: -0.8,
    paddingVertical: espaces.xs,
  },
  verdictPerdu: { color: couleurs.roseSurNuit },
  verdictInterrompu: { color: couleurs.encre3 },
  automatique: {
    ...typographie.petit,
    color: couleurs.encre2,
    textAlign: 'center',
    paddingTop: espaces.xs,
  },
  actions: { paddingTop: espaces.m },
  attente: { gap: espaces.s, paddingTop: espaces.s },
  os: { borderRadius: 8, backgroundColor: couleurs.voileClair },
})
