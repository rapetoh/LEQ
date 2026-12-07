// A past play of La Ville, reopened from the journal: where and when it was played, at what
// difficulty, how it ended, and the same blocks its result showed (the character's decision, the
// lines, the written retour or the advice). A row written before 2026-11-12 kept only its
// measures, and shows those. « Rejouer la scène » opens the scene again while the person may
// still open it. The place's picture heads the page, as on the home, so the play is found again
// where it happened.
import { BlurView } from 'expo-blur'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { Fondu, PhotoVivante, type ArretFondu } from '@/components/ui/Photo'
import { RANGEE_RETOUR, useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { BlocRetour, LignesPartie } from '@/components/ville/BilanPartie'
import { RevuePartie } from '@/components/ville/RevuePartie'
import { Replique, Surtitre, Texte, TitreFeuille } from '@/components/ville/etapes/commun'
import { t } from '@/i18n/fr'
import { dateCourte } from '@/services/progresVue'
import { usePartie } from '@/services/ville/donnees'
import { lignesAffichees, lignesMesures, type PartieVue } from '@/services/ville/partie'
import { nomNiveau } from '@/services/ville/scene'
import { RATIO_VIGNETTE, vignetteDuLieu } from '@/services/ville/vignettes'
import { FondSombre } from '@/theme/FondSombre'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

/** The place clear at the top, the night under the title. */
const FONDU_LIEU: readonly ArretFondu[] = [
  [0, 0.35],
  [0.22, 0],
  [0.55, 0.2],
  [0.82, 0.88],
  [1, 1],
]

/** The play rises over the bottom of the picture by this much. */
const CHEVAUCHEMENT = -72

export default function EcranPartie() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const partie = usePartie(typeof id === 'string' ? id : null)
  const { defilement, surDefilement } = useDefilement()
  const { width } = useWindowDimensions()
  useBarreEtatClaire()
  // Where the title (under its 15 pt surtitle) goes under the glass row.
  const seuilTitre =
    Math.round(width / RATIO_VIGNETTE) + CHEVAUCHEMENT + 15 + 6 + 14 - insets.top - RANGEE_RETOUR

  return (
    <FondSombre>
      <View style={styles.ecran}>
        <Animated.ScrollView
          onScroll={surDefilement}
          scrollEventThrottle={16}
          contentContainerStyle={[styles.defile, { paddingBottom: insets.bottom + espaces.xl }]}
        >
          {partie.isPending ? (
            <Attente haut={insets.top} />
          ) : partie.isError ? (
            <View style={[styles.etat, { paddingTop: insets.top + 64 }]}>
              <Texte>{t('ville.partie.erreur')}</Texte>
              <Bouton
                libelle={t('commun.reessayer')}
                onPress={() => void partie.refetch()}
                variante="nuit"
              />
            </View>
          ) : !partie.data ? (
            <View style={[styles.etat, { paddingTop: insets.top + 64 }]}>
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
        </Animated.ScrollView>
        <VerreStatut
          defilement={defilement}
          titre={partie.data ? titrePartie(partie.data) : undefined}
          seuil={seuilTitre}
          nuit
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('commun.retour')}
          onPress={() => router.back()}
          hitSlop={8}
          style={[styles.retour, { top: insets.top + espaces.xs }]}
        >
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <Icone sf="chevron.left" material="arrow-back" taille={17} couleur={couleurs.blanc} />
        </Pressable>
      </View>
    </FondSombre>
  )
}

function titrePartie(partie: PartieVue): string {
  return partie.titreScene ?? partie.activite ?? t('ville.partie.sceneRetiree')
}

function Partie({ partie, onRejouer }: { partie: PartieVue; onRejouer: () => void }) {
  const ou = [partie.lieu, partie.activite].filter((x): x is string => x !== null).join(' · ')
  const titre = titrePartie(partie)
  // A row that kept its lines shows them as its result did; an older one, its measures.
  const lignes =
    partie.lignes.length > 0
      ? lignesAffichees(partie.lignes, partie.moments, partie.rang)
      : lignesMesures(partie)
  return (
    <Animated.View entering={FadeIn.duration(260)}>
      <Lieu cle={partie.cleLieu} />
      <View style={styles.partie}>
        <View style={styles.tete}>
          {ou !== '' ? <Surtitre>{ou}</Surtitre> : null}
          <TitreFeuille>{titre}</TitreFeuille>
          <View style={styles.ligneMeta}>
            <Issue issue={partie.issue} />
            <Text style={styles.meta}>
              {t('ville.partie.meta', {
                date: dateCourte(partie.joueLe),
                niveau: nomNiveau(partie.rang),
              })}
            </Text>
          </View>
        </View>
        {partie.decision ? (
          <Replique nom={partie.decision.nom} texte={partie.decision.texte} />
        ) : null}
        <LignesPartie lignes={lignes} />
        <BlocRetour
          etat={partie.retour ? { etat: 'pret', retour: partie.retour } : { etat: 'aucun' }}
          conseil={partie.conseil}
        />
        <RevuePartie blocs={partie.revue} />
        {partie.titreScene ? (
          <Animated.View entering={FadeInDown.delay(200).duration(260)} style={styles.actions}>
            <Bouton libelle={t('ville.partie.rejouer')} onPress={onRejouer} relief />
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  )
}

/** The place where the play happened, as the city draws it, melting into the night. */
function Lieu({ cle }: { cle: string | null }) {
  const { width } = useWindowDimensions()
  return (
    <View style={[styles.lieu, { height: Math.round(width / RATIO_VIGNETTE) }]}>
      <PhotoVivante source={vignetteDuLieu(cle)} amplitude={0.04} />
      <Fondu couleur={couleurs.bleuNuit} arrets={FONDU_LIEU} />
    </View>
  )
}

/** How the play ended, as a badge beside its date. */
function Issue({ issue }: { issue: PartieVue['issue'] }) {
  const forme =
    issue === 'gagnee'
      ? {
          fond: couleurs.or,
          encre: couleurs.bleuNuit,
          sf: 'trophy.fill' as const,
          material: 'emoji-events' as const,
          texte: t('ville.resultat.gagne'),
        }
      : issue === 'perdue'
        ? {
            fond: couleurs.roseSurNuitFond,
            encre: couleurs.roseSurNuit,
            sf: 'xmark' as const,
            material: 'close' as const,
            texte: t('ville.resultat.perdu'),
          }
        : {
            fond: couleurs.voile,
            encre: couleurs.encre3,
            sf: 'pause.fill' as const,
            material: 'pause' as const,
            texte: t('ville.partie.interrompue'),
          }
  return (
    <View style={[styles.issue, { backgroundColor: forme.fond }]}>
      <Icone sf={forme.sf} material={forme.material} taille={12} couleur={forme.encre} />
      <Text style={[styles.issueTexte, { color: forme.encre }]}>{forme.texte}</Text>
    </View>
  )
}

/** The shape of a play while it loads, breathing on the dark ground. */
function Attente({ haut }: { haut: number }) {
  const { width } = useWindowDimensions()
  return (
    <View accessibilityRole="progressbar">
      <View style={{ height: Math.round(width / RATIO_VIGNETTE) - 72, paddingTop: haut }} />
      <View style={styles.attente}>
        <View style={[styles.os, { width: '40%', height: 12 }]} />
        <View style={[styles.os, { width: '75%', height: 26 }]} />
        <View style={[styles.os, { width: '45%', height: 22 }]} />
        <View style={[styles.os, { width: '100%', height: 18 }]} />
        <View style={[styles.os, { width: '90%', height: 18 }]} />
        <View style={[styles.os, { width: '100%', height: 96 }]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.bleuNuit },
  defile: { flexGrow: 1 },
  retour: {
    position: 'absolute',
    left: espaces.m,
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 8, 23, 0.3)',
  },
  etat: { gap: espaces.m, paddingHorizontal: espaces.xl },
  lieu: { width: '100%', overflow: 'hidden' },
  partie: { gap: espaces.s, paddingHorizontal: espaces.xl, marginTop: CHEVAUCHEMENT },
  tete: { gap: 6, paddingBottom: espaces.xs },
  ligneMeta: { flexDirection: 'row', alignItems: 'center', gap: espaces.s, flexWrap: 'wrap' },
  meta: { fontFamily: polices.bold, fontSize: 13, color: couleurs.encre2 },
  issue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
  },
  issueTexte: { fontFamily: polices.extraBold, fontSize: 12, lineHeight: 15 },
  actions: { paddingTop: espaces.m },
  attente: { gap: espaces.s, paddingHorizontal: espaces.xl },
  os: { borderRadius: 8, backgroundColor: couleurs.voileClair },
})
