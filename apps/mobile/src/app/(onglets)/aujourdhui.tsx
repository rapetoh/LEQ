import { estParlee, type Mecanique, type Rang, type Serie } from '@leq/domaine'
import { BlurView } from 'expo-blur'
import { useRouter } from 'expo-router'
import { useState, type ReactNode } from 'react'
import {
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type LayoutChangeEvent,
} from 'react-native'
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { nombreEntier as formaterEntier } from '@/services/nombres'
import { AnneauProgression } from '@/components/AnneauProgression'
import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { Bouton } from '@/components/ui/Bouton'
import { CarteRebeccaAccueil } from '@/components/CarteRebeccaAccueil'
import { useLienReservation } from '@/components/CarteTeteATete'
import { Carte } from '@/components/ui/Carte'
import { Os, Squelette } from '@/components/ui/Squelette'
import { Appui } from '@/components/ui/Appui'
import { Degrade } from '@/components/ui/Degrade'
import { Icone } from '@/components/ui/Icone'
import { PorteCompte } from '@/components/PorteCompte'
import { CarteCompetences } from '@/components/ville/CarteCompetences'
import { ICONES } from '@/components/ville/FicheLieu'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { t } from '@/i18n/fr'
import { useActualisation } from '@/services/actualisation'
import { useEstAnonyme } from '@/services/compte'
import { jourDuSujet, useClassement, useMaPrise, useMesDuels, useSujet } from '@/services/arene'
import { useConfiguration, useDrapeaux } from '@/services/configuration'
import { duelAMettreEnAvant, ligneEtat, nomAdversaire } from '@/services/duelVue'
import { nomFormule, useFormules } from '@/services/formules'
import { useEtapeDuJour, useRetour, useCarte } from '@/services/parcours'
import { useDerniereMesure, useProfil } from '@/services/profil'
import { initialeJour } from '@/services/progresVue'
import { usePoints, useSerie } from '@/services/progres'
import { useAnnonces, useAteliers } from '@/services/rebecca'
import { useMaVille } from '@/services/ville/donnees'
import { nomNiveau } from '@/services/ville/niveaux'
import { RATIO_VIGNETTE, VIGNETTE_VILLE, vignetteDuLieu } from '@/services/ville/vignettes'
import { scenesRestantes } from '@/services/ville/voixHaute'
import {
  etatAujourdhui,
  minutesDe,
  numeroActe,
  positionDefi,
  rythmeDeFormule,
} from '@/services/rythme'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// B1 · Aujourd'hui. The page answers three things, in this order: what to play today, whether the
// week holds, and what waits for the person (a duel, the week's subject, Rebecca).
//
// With La Ville on, the day's scene is the hero: the place itself as the city draws it, the scene's
// title over it, one button. The week's seven days sit under the greeting, today's waiting in an
// orange ring until a scene is played. Then the last scene played (to replay it or move up a
// level), a duel that waits, the week's subject, the strongest skills, and Rebecca. Without La
// Ville, the hero is the next step of the path (CarteDuJour).
//
// Redrawn on 2026-12-06 (docs/DESIGN-PASS.md, « B1 »): the mockup's orange block, two bare number
// pills and a points tile that read « Rien gagné cette semaine » to anyone starting out gave the
// person nothing to look at and one sentence of failure. Nothing on this screen is a placeholder:
// a card that has nothing to show is not shown.

function dateDuJour(): string {
  const brut = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return brut.charAt(0).toUpperCase() + brut.slice(1)
}

/** The height the hero keeps while the city loads, so nothing below it jumps. */
const HAUTEUR_HERO = 468
const RAYON_HERO = 28

export default function Aujourdhui() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const reduites = useAnimationsReduites()
  const drapeaux = useDrapeaux()
  const villeActive = drapeaux.data?.ville === true
  const areneActive = drapeaux.data?.arene === true
  const duelsActifs = drapeaux.data?.duels === true
  const sujet = useSujet(areneActive)
  const maPrise = useMaPrise(areneActive ? (sujet.data?.id ?? null) : null)
  const classement = useClassement()
  const duels = useMesDuels(duelsActifs)
  const configuration = useConfiguration()
  const joursSujet = configuration.data?.duree_sujet_arene_jours ?? 7
  const mienne = (classement.data?.classement ?? []).find((ligne) => ligne.moi) ?? null
  const enAvant = duelsActifs ? duelAMettreEnAvant(duels.data ?? []) : null
  const serie = useSerie()
  const points = usePoints()
  const ateliers = useAteliers()
  const prochainAtelier = ateliers.data?.[0] ?? null
  const annonces = useAnnonces()
  const lienReservation = useLienReservation()
  // What the Rebecca card leads with: her next workshop, else her latest announcement, else the
  // hour with her. With none of the three the card is not shown, since it would open on nothing.
  const accrocheRebecca = prochainAtelier
    ? [
        prochainAtelier.titre,
        prochainAtelier.places === null
          ? null
          : prochainAtelier.places === 1
            ? t('rebecca.place')
            : t('rebecca.places', { places: prochainAtelier.places }),
      ]
        .filter(Boolean)
        .join(' · ')
    : (annonces.data?.[0]?.titre ?? (lienReservation !== '' ? t('rebecca.individuelCourt') : null))
  const espaceBarre = useEspaceBarreOnglets()
  const profil = useProfil()
  const prenom = profil.data?.prenom?.trim()
  const derniere = useDerniereMesure()
  const retour = useRetour(derniere.data?.tentative_id ?? null)
  const axes = (retour.data?.evaluation?.axes_travail ?? [])
    .map((axe) => retour.data?.criteres[axe.critere] ?? null)
    .filter((nom): nom is string => nom !== null)
    .slice(0, 2)

  // Under the clock, a bar of frosted glass fades in as soon as the page moves, so the cards
  // never slide under the time and the battery.
  const defilement = useSharedValue(0)
  const surDefilement = useAnimatedScrollHandler((e) => {
    defilement.set(e.contentOffset.y)
  })
  const verre = useAnimatedStyle(() => ({
    opacity: interpolate(defilement.value, [0, 28], [0, 1], Extrapolation.CLAMP),
  }))
  // Each block rises into place once, one after the other; never with reduced motion.
  const entree = (rang: number) =>
    reduites ? {} : { entering: FadeInDown.duration(420).delay(40 + rang * 70) }

  return (
    <View style={[styles.page, { backgroundColor: theme.fond }]}>
      <Animated.ScrollView
        onScroll={surDefilement}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={actualisation}
            onRefresh={() => void actualiser()}
            tintColor={theme.lien}
          />
        }
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.s, paddingBottom: espaceBarre },
        ]}
      >
        <Animated.View {...entree(0)} style={styles.entete}>
          <View style={styles.enteteTextes}>
            <Text style={[styles.date, { color: theme.texteSecondaire }]}>{dateDuJour()}</Text>
            <Text
              style={[styles.salut, { color: theme.texte }]}
              numberOfLines={1}
              accessibilityRole="header"
            >
              {prenom
                ? t('aujourdhui.salutation', { prenom })
                : t('aujourdhui.salutationSansPrenom')}
            </Text>
          </View>
          <View style={styles.compteurs}>
            {serie.data && serie.data.courante > 0 ? (
              <Appui
                accessibilityRole="button"
                accessibilityLabel={
                  serie.data.courante === 1
                    ? t('aujourdhui.serieLibelleUn', { jours: serie.data.courante })
                    : t('aujourdhui.serieLibelle', { jours: serie.data.courante })
                }
                onPress={() => allerAOnglet('progres')}
                echelle={0.92}
                style={[
                  styles.compteur,
                  { backgroundColor: theme.sombre ? theme.carteDouce : couleurs.orangeDoux },
                ]}
              >
                <Icone
                  sf="flame.fill"
                  material="local-fire-department"
                  taille={15}
                  couleur={couleurs.orange}
                />
                <Text
                  style={[
                    styles.compteurNombre,
                    { color: theme.sombre ? couleurs.orangeSurNuit : couleurs.rouge },
                  ]}
                >
                  {formaterEntier(serie.data.courante)}
                </Text>
              </Appui>
            ) : null}
            {points.data ? (
              <Appui
                accessibilityRole="button"
                accessibilityLabel={t('aujourdhui.pointsTotal', {
                  points: formaterEntier(points.data.solde),
                })}
                onPress={() => router.push('/recompenses')}
                echelle={0.92}
                style={[
                  styles.compteur,
                  { backgroundColor: theme.sombre ? theme.carteDouce : couleurs.bleuDoux },
                ]}
              >
                <Icone sf="bolt.fill" material="bolt" taille={14} couleur={theme.lien} />
                <Text style={[styles.compteurNombre, { color: theme.lien }]}>
                  {formaterEntier(points.data.solde)}
                </Text>
              </Appui>
            ) : null}
          </View>
        </Animated.View>

        <Animated.View {...entree(1)} style={styles.zoneSemaine}>
          {serie.data ? (
            <SemaineSerie serie={serie.data} />
          ) : (
            <Squelette>
              <Os hauteur={54} rayon={rayons.l} />
            </Squelette>
          )}
        </Animated.View>

        <Animated.View {...entree(2)}>
          {drapeaux.isPending ? (
            <Squelette>
              <Os hauteur={HAUTEUR_HERO} rayon={RAYON_HERO} />
            </Squelette>
          ) : villeActive ? (
            <CarteSceneDuJour />
          ) : (
            <CarteDuJour />
          )}
        </Animated.View>

        {villeActive ? (
          <Animated.View {...entree(3)}>
            <CarteDerniereScene />
          </Animated.View>
        ) : null}

        {enAvant ? (
          <Animated.View {...entree(4)}>
            <Appui
              accessibilityRole="button"
              onPress={() => router.push(`/duel/${enAvant.duel.id}`)}
              style={[styles.duel, { backgroundColor: theme.heroCarte }]}
            >
              <View style={styles.duelIcone}>
                <Icone sf="waveform" material="graphic-eq" taille={18} couleur={couleurs.or} />
              </View>
              <View style={styles.colonne}>
                <Text style={styles.duelTitre} numberOfLines={1}>
                  {enAvant.attention === 'a_toi'
                    ? enAvant.duel.adversaire?.prenom
                      ? t('aujourdhui.duelATonTour', { nom: nomAdversaire(enAvant.duel) })
                      : t('aujourdhui.duelATonTourSansNom')
                    : enAvant.attention === 'verdict'
                      ? t('aujourdhui.duelVerdict')
                      : t('aujourdhui.duelEnCours')}
                </Text>
                <Text style={styles.duelDetail} numberOfLines={1}>
                  {enAvant.attention === 'a_toi'
                    ? t('aujourdhui.duelATonTourDetail')
                    : enAvant.attention === 'verdict'
                      ? t('aujourdhui.duelVerdictDetail', { nom: nomAdversaire(enAvant.duel) })
                      : ligneEtat(enAvant.duel)}
                </Text>
              </View>
              <View style={styles.flecheRonde}>
                <Icone
                  sf="arrow.right"
                  material="arrow-forward"
                  taille={16}
                  couleur={couleurs.bleuNuit}
                />
              </View>
            </Appui>
          </Animated.View>
        ) : null}

        {/* The week's subject, when there is one: with none, the card led to an Arena with nothing
            to speak on. */}
        {areneActive && sujet.data ? (
          <Animated.View {...entree(5)}>
            <Appui
              accessibilityRole="button"
              onPress={() => allerAOnglet('arene')}
              style={styles.sujetOmbre}
            >
              <View style={styles.sujet}>
                <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={rayons.hero} id="sujet" />
                <View style={styles.colonne}>
                  <Text style={styles.etiquetteOr}>
                    {`${t('aujourdhui.sujetSemaine')} · ${t('arene.jour', { jour: jourDuSujet(sujet.data, joursSujet), total: joursSujet })}`}
                  </Text>
                  <Text style={styles.sujetTexte} numberOfLines={2}>
                    {`« ${sujet.data.texte} »`}
                  </Text>
                  <Text style={styles.sujetEtat} numberOfLines={1}>
                    {maPrise.data && maPrise.data.statut !== 'retiree'
                      ? [
                          t('aujourdhui.sujetParle'),
                          mienne
                            ? mienne.votes === 1
                              ? t('aujourdhui.sujetVoteUn')
                              : t('aujourdhui.sujetVotes', { votes: mienne.votes })
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : t('aujourdhui.sujetPasParle')}
                  </Text>
                </View>
                <AnneauProgression
                  progression={jourDuSujet(sujet.data, joursSujet) / joursSujet}
                  diametre={48}
                  epaisseur={5}
                >
                  <Text style={styles.anneauTexte}>{jourDuSujet(sujet.data, joursSujet)}</Text>
                </AnneauProgression>
              </View>
            </Appui>
          </Animated.View>
        ) : null}

        {villeActive ? (
          <Animated.View {...entree(6)}>
            <CompetencesAccueil onVoirTout={() => allerAOnglet('progres')} />
          </Animated.View>
        ) : null}

        {/* What to work on next, from the last feedback of a take. */}
        {axes.length > 0 && derniere.data ? (
          <Animated.View {...entree(7)}>
            <Appui
              accessibilityRole="button"
              onPress={() => router.push(`/retour/${derniere.data!.tentative_id}`)}
              style={[
                styles.ligne,
                { backgroundColor: theme.carte },
                !theme.sombre && styles.ombre,
              ]}
            >
              <View style={[styles.pastille, { backgroundColor: theme.carteDouce }]}>
                <Icone sf="scope" material="track-changes" taille={20} couleur={theme.lien} />
              </View>
              <View style={styles.colonne}>
                <Text style={[styles.surtitre, { color: theme.texteTertiaire }]}>
                  {t('retour.axes')}
                </Text>
                <Text style={[styles.ligneTitre, { color: theme.texte }]} numberOfLines={2}>
                  {axes.join(' · ')}
                </Text>
              </View>
              <Icone
                sf="chevron.right"
                material="chevron-right"
                taille={15}
                couleur={theme.texteTertiaire}
              />
            </Appui>
          </Animated.View>
        ) : null}

        {accrocheRebecca ? (
          <Animated.View {...entree(8)}>
            <CarteRebeccaAccueil
              accroche={accrocheRebecca}
              onOuvrir={() => router.push('/aujourdhui/rebecca')}
            />
          </Animated.View>
        ) : null}
      </Animated.ScrollView>

      <Animated.View pointerEvents="none" style={[styles.verre, { height: insets.top }, verre]}>
        <BlurView
          intensity={90}
          tint={theme.sombre ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.filet, { backgroundColor: theme.barreOngletsBordure }]} />
      </Animated.View>
    </View>
  )
}

/**
 * The seven days up to today, as Progrès counts them: a flame on each day a scene or a take
 * counted, today in an orange ring while it waits. One tap opens Progrès.
 */
function SemaineSerie({ serie }: { serie: Serie }) {
  const theme = useTheme()
  const libelle =
    serie.courante > 1
      ? t('aujourdhui.serieLibelle', { jours: serie.courante })
      : serie.courante === 1
        ? t('aujourdhui.serieLibelleUn', { jours: serie.courante })
        : t('progres.serie.semaine')
  return (
    <Appui
      accessibilityRole="button"
      accessibilityLabel={libelle}
      onPress={() => allerAOnglet('progres')}
      echelle={0.98}
      style={styles.semaine}
    >
      {serie.semaine.map((jour, index) => {
        const aujourdhui = index === serie.semaine.length - 1
        return (
          <View key={jour.jour} style={styles.jour}>
            <Text
              style={[
                styles.jourInitiale,
                { color: aujourdhui ? theme.texte : theme.texteTertiaire },
                aujourdhui && styles.jourInitialeAujourdhui,
              ]}
            >
              {initialeJour(jour.jour)}
            </Text>
            <View
              style={[
                styles.jourDisque,
                jour.actif
                  ? styles.jourActif
                  : aujourdhui
                    ? [styles.jourAttendu, { backgroundColor: theme.carte }]
                    : { backgroundColor: theme.sombre ? theme.carteDouce : couleurs.neutreDoux },
              ]}
            >
              {jour.actif ? (
                <Icone
                  sf="flame.fill"
                  material="local-fire-department"
                  taille={aujourdhui ? 17 : 15}
                  couleur={couleurs.blanc}
                />
              ) : aujourdhui ? (
                <Icone
                  sf="flame"
                  material="local-fire-department"
                  taille={16}
                  couleur={couleurs.orange}
                />
              ) : null}
            </View>
          </View>
        )
      })}
    </Appui>
  )
}

/**
 * The fade from the place's picture into the card: a light shade at the top for the pill, clear
 * over the building, then bleu nuit, solid over the last stretch so the words below sit on one
 * ground. It overhangs the picture by two points, so no line of the picture shows at the seam.
 */
function FonduScene() {
  const [taille, setTaille] = useState<{ l: number; h: number } | null>(null)
  const surLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    if (!taille || taille.l !== width || taille.h !== height) setTaille({ l: width, h: height })
  }
  return (
    <View style={styles.fondu} onLayout={surLayout} pointerEvents="none">
      {taille ? (
        <Svg width={taille.l} height={taille.h}>
          <Defs>
            <LinearGradient id="fondu-scene" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={couleurs.bleuNuit} stopOpacity={0.28} />
              <Stop offset="0.22" stopColor={couleurs.bleuNuit} stopOpacity={0} />
              <Stop offset="0.5" stopColor={couleurs.bleuNuit} stopOpacity={0.1} />
              <Stop offset="0.72" stopColor={couleurs.bleuNuit} stopOpacity={0.72} />
              <Stop offset="0.9" stopColor={couleurs.bleuNuit} stopOpacity={1} />
              <Stop offset="1" stopColor={couleurs.bleuNuit} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={taille.l} height={taille.h} fill="url(#fondu-scene)" />
        </Svg>
      ) : null}
    </View>
  )
}

/**
 * The hero of the day: the place's picture at the top, fading into bleu nuit, the scene written
 * over the fade, one button. The whole card is the button: a scene starts wherever it is touched.
 */
function HeroScene({
  image,
  pilule,
  surtitre,
  titre,
  accroche,
  genre,
  bandeau,
  action,
  onPress,
  vibre = false,
}: {
  image: ImageSourcePropType
  pilule: string | null
  surtitre: string | null
  titre: string
  accroche: string | null
  genre: {
    sf: Parameters<typeof Icone>[0]['sf']
    material: Parameters<typeof Icone>[0]['material']
    texte: string
  } | null
  bandeau: ReactNode
  action: string
  onPress: () => void
  vibre?: boolean
}) {
  const theme = useTheme()
  return (
    <Appui
      accessibilityRole="button"
      accessibilityLabel={[surtitre, titre].filter(Boolean).join(', ')}
      accessibilityHint={action}
      onPress={onPress}
      vibre={vibre}
      echelle={0.975}
      style={styles.heroOmbre}
    >
      <View style={[styles.heroScene, theme.sombre && styles.heroSceneNuit]}>
        <View style={styles.heroImage}>
          <Image source={image} style={styles.heroPhoto} resizeMode="cover" />
          <FonduScene />
          {pilule ? (
            <View style={styles.heroPilule}>
              <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
              <Text style={styles.heroPiluleTexte}>{pilule}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.heroContenu}>
          {surtitre ? (
            <Text style={styles.heroSurtitre} numberOfLines={1}>
              {surtitre}
            </Text>
          ) : null}
          <Text style={styles.heroTitreScene}>{titre}</Text>
          {accroche ? (
            <Text style={styles.heroAccroche} numberOfLines={3}>
              {accroche}
            </Text>
          ) : null}
          {genre ? (
            <View style={styles.heroGenre}>
              <Icone sf={genre.sf} material={genre.material} taille={14} couleur={couleurs.or} />
              <Text style={styles.heroGenreTexte} numberOfLines={1}>
                {genre.texte}
              </Text>
            </View>
          ) : null}
          {bandeau}
          <View style={styles.heroBouton}>
            <Text style={styles.heroBoutonTexte}>{action}</Text>
            <View style={styles.heroBoutonFleche}>
              <Icone
                sf="arrow.right"
                material="arrow-forward"
                taille={17}
                couleur={couleurs.orange}
              />
            </View>
          </View>
        </View>
      </View>
    </Appui>
  )
}

/**
 * The hero with La Ville: the city's scene of the day, the one its map shows, in its place. When
 * the day's spoken scenes are played, it says so and opens the city; when every open scene is won,
 * it shows the whole city and opens it.
 */
export function CarteSceneDuJour() {
  const theme = useTheme()
  const router = useRouter()
  const ville = useMaVille()

  if (ville.isPending) {
    return (
      <Squelette>
        <Os hauteur={HAUTEUR_HERO} rayon={RAYON_HERO} />
      </Squelette>
    )
  }

  if (!ville.data) {
    return (
      <Carte teinte="orange" style={styles.defiAttente}>
        <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
          {t('ville.carte.erreur')}
        </Text>
        <Bouton
          libelle={t('commun.reessayer')}
          variante="secondaire"
          onPress={() => void ville.refetch()}
        />
      </Carte>
    )
  }

  const scene = ville.data.affaire_du_jour
  if (!scene) {
    return (
      <HeroScene
        image={VIGNETTE_VILLE}
        pilule={null}
        surtitre={null}
        titre={t('aujourdhui.toutGagne')}
        accroche={null}
        genre={null}
        bandeau={null}
        action={t('aujourdhui.ouvrirVille')}
        onPress={() => allerAOnglet('ville')}
      />
    )
  }

  const lieu = ville.data.lieux.find((l) => l.cle === scene.lieu) ?? null
  const activite = ville.data.activites.find((a) => a.id === scene.activite_id) ?? null
  const mecanique = (activite?.mecanique ?? null) as Mecanique | null
  const icone = mecanique ? (ICONES[mecanique] ?? null) : null
  const parlee = mecanique ? estParlee(mecanique) : null
  // The tier's spoken scenes are all played today: the scene waits for tomorrow, the city is open.
  const parJour = ville.data.voix_haute?.par_jour ?? 0
  const finie = parlee === true && scenesRestantes(ville.data.voix_haute) === 0
  const genre = activite
    ? {
        sf: icone?.sf ?? 'sparkles',
        material: icone?.material ?? 'auto-awesome',
        texte: [
          activite.titre,
          parlee === null ? null : t(parlee ? 'ville.scene.aVoixHaute' : 'ville.scene.sansParler'),
        ]
          .filter(Boolean)
          .join(' · '),
      }
    : null

  return (
    <HeroScene
      image={vignetteDuLieu(scene.lieu)}
      pilule={t('ville.carte.affaireDuJour')}
      surtitre={lieu?.nom ?? null}
      titre={scene.titre}
      accroche={scene.accroche}
      genre={genre}
      bandeau={
        finie ? (
          <View style={styles.heroBandeau}>
            <Icone sf="mic.fill" material="mic" taille={14} couleur={couleurs.or} />
            <Text style={styles.heroBandeauTexte}>
              {parJour === 1
                ? t('ville.voixHaute.epuiseeUne')
                : t('ville.voixHaute.epuisees', { n: parJour })}
            </Text>
          </View>
        ) : null
      }
      action={finie ? t('aujourdhui.ouvrirVille') : t('aujourdhui.jeMeLance')}
      onPress={() =>
        finie
          ? allerAOnglet('ville')
          : router.push({ pathname: '/ville/scene/[id]', params: { id: scene.scenario_id } })
      }
      vibre={!finie}
    />
  )
}

/**
 * The last scene played these three days, when it is not the scene of the day: replay it after a
 * loss, move up a level after a win. Its place's picture and name sit where « Ta dernière scène »
 * would: the state under the title (« Perdue en Facile ») already says it was played. Not shown once it is won at every level, nor when it is a
 * spoken scene and the day's spoken scenes are played.
 */
function CarteDerniereScene() {
  const theme = useTheme()
  const router = useRouter()
  const ville = useMaVille()
  const r = ville.data?.reprendre ?? null
  if (!ville.data || !r) return null
  if (r.scenario_id === ville.data.affaire_du_jour?.scenario_id) return null
  const meilleur = r.meilleur_rang ?? 0
  if (r.issue === 'gagnee' && meilleur >= 4) return null
  const activite = ville.data.activites.find((a) => a.id === r.activite_id) ?? null
  const parlee = activite ? estParlee(activite.mecanique as Mecanique) : false
  if (parlee && scenesRestantes(ville.data.voix_haute) === 0) return null
  const lieu = ville.data.lieux.find((l) => l.cle === r.lieu)?.nom ?? null
  const etat =
    r.issue === 'perdue'
      ? t('aujourdhui.perdueEn', { niveau: nomNiveau(r.rang as Rang) })
      : t('ville.activite.gagneeEn', { niveau: nomNiveau(meilleur as Rang) })
  const action =
    r.issue === 'perdue'
      ? t('ville.resultat.rejouer')
      : t('ville.resultat.niveauSuivant', { niveau: nomNiveau((meilleur + 1) as Rang) })

  return (
    <Appui
      accessibilityRole="button"
      accessibilityLabel={`${t('aujourdhui.derniereScene')}, ${r.titre}, ${etat}`}
      accessibilityHint={action}
      onPress={() => router.push({ pathname: '/ville/scene/[id]', params: { id: r.scenario_id } })}
      style={[styles.ligne, { backgroundColor: theme.carte }, !theme.sombre && styles.ombre]}
    >
      <Image source={vignetteDuLieu(r.lieu)} style={styles.vignette} resizeMode="cover" />
      <View style={styles.colonne}>
        <Text style={[styles.surtitre, { color: theme.texteTertiaire }]} numberOfLines={1}>
          {lieu ?? t('aujourdhui.derniereScene')}
        </Text>
        <Text style={[styles.ligneTitre, { color: theme.texte }]} numberOfLines={1}>
          {r.titre}
        </Text>
        <Text style={[styles.ligneDetail, { color: theme.texteSecondaire }]} numberOfLines={1}>
          {etat}
        </Text>
      </View>
      <View style={[styles.ligneAction, { backgroundColor: theme.carteDouce }]}>
        <Text style={[styles.ligneActionTexte, { color: theme.lien }]} numberOfLines={1}>
          {action}
        </Text>
      </View>
    </Appui>
  )
}

/** The three strongest skills of La Ville, once a scene won has made one grow. */
function CompetencesAccueil({ onVoirTout }: { onVoirTout: () => void }) {
  const ville = useMaVille()
  const competences = ville.data?.competences ?? []
  if (!competences.some((c) => c.points > 0)) return null
  return <CarteCompetences competences={competences} limite={3} onVoirTout={onVoirTout} />
}

/** The orange card: the step of the day in its five states. */
export function CarteDuJour() {
  const theme = useTheme()
  const router = useRouter()
  const jour = useEtapeDuJour()
  const anonyme = useEstAnonyme()
  const carte = useCarte()
  const compteAttendu =
    anonyme && (carte.data ?? []).some((acte) => acte.etapes.some((e) => e.statut === 'validee'))
  const formules = useFormules()

  if (jour.isPending) {
    return (
      <Squelette>
        <Os hauteur={300} rayon={rayons.hero} />
      </Squelette>
    )
  }

  if (jour.isError || !jour.data) {
    return (
      <Carte teinte="orange" style={styles.defiAttente}>
        <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
          {t('aujourdhui.erreurParcours')}
        </Text>
        <Bouton
          libelle={t('commun.reessayer')}
          variante="secondaire"
          onPress={() => void jour.refetch()}
        />
      </Carte>
    )
  }

  const donnees = jour.data
  const etat = etatAujourdhui(donnees)
  const rythme = t(`defi.${rythmeDeFormule(donnees.rythme.limite_etapes)}`)
  const formule = t('defi.formule', {
    formule: nomFormule(formules.data, donnees.formule),
    rythme,
  })
  const limitee = donnees.rythme.limite_etapes > 0

  if (etat.etat === 'defi' && donnees.etape && donnees.defi && donnees.acte) {
    const { etape, defi, acte } = donnees
    const position = positionDefi(
      { ...acte, numero: numeroActe(carte.data, acte.ordre) },
      etape.ordre,
      etape.nb_etapes_acte,
    )
    const cible = etat.rattrapage ? `/defi/${etape.id}/rattrapage` : `/defi/${etape.id}`
    const total = Math.min(etape.nb_etapes_acte, 12)
    return (
      <View style={styles.heroCheminOmbre}>
        <View style={styles.hero}>
          <Degrade de={couleurs.orange} a={couleurs.orangeSombre} rayon={rayons.hero} id="feu" />
          <View style={styles.pilules}>
            <View style={styles.pilule}>
              <Text style={[styles.piluleTexte, { color: couleurs.blanc }]}>
                {defi.format === 'jeu'
                  ? t('jeux.jeuDuJour')
                  : t('aujourdhui.defiDuJour', { minutes: minutesDe(defi.duree_max_s) })}
              </Text>
            </View>
            <View style={styles.pilule}>
              <Text style={[styles.piluleTexte, { color: couleurs.or }]}>
                {t('aujourdhui.points', { points: defi.points })}
              </Text>
            </View>
          </View>
          <Text style={styles.heroTitre}>{defi.titre}</Text>
          <View style={styles.progression} accessibilityLabel={position.acte}>
            {total > 1 ? (
              <View style={styles.pointsActe}>
                {Array.from({ length: total }, (_v, i) => {
                  const ordre = i + 1
                  const courant = ordre === etape.ordre
                  const fait = ordre < etape.ordre
                  return (
                    <View
                      key={ordre}
                      style={[
                        styles.pointActe,
                        courant && styles.pointCourant,
                        {
                          backgroundColor: fait
                            ? couleurs.or
                            : courant
                              ? couleurs.blanc
                              : 'rgba(255, 255, 255, 0.35)',
                        },
                      ]}
                    />
                  )
                })}
              </View>
            ) : null}
            <Text style={[styles.positionTexte, { color: couleurs.orangeClair }]} numberOfLines={1}>
              {position.genre === 'derniere'
                ? t('defi.dernier', { acte: position.acte })
                : t('defi.positionCourte', position)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={defi.titre}
            onPress={() => router.push(cible)}
            style={({ pressed }) => [styles.lancer, pressed && styles.presse]}
          >
            <Text style={styles.lancerTexte}>{t('aujourdhui.jeMeLance')}</Text>
            <Icone sf="arrow.right" material="arrow-forward" taille={18} couleur={couleurs.rouge} />
          </Pressable>
          {compteAttendu ? <PorteCompte raison="parcours" surFondSombre /> : null}
          <View style={styles.bandeau}>
            <Text
              style={[styles.bandeauTexte, { color: couleurs.encreClair, flex: 1 }]}
              numberOfLines={1}
            >
              {formule}
            </Text>
            {limitee ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/defi/limite')}
                hitSlop={8}
              >
                <Text style={[styles.bandeauLien, { color: couleurs.or }]}>
                  {t('defi.enchainer')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    )
  }

  const textes = {
    limite_jour: { titre: t('defi.termine.titre'), corps: t('defi.termine.corps') },
    limite_essais: { titre: t('defi.essaisEpuises.titre'), corps: t('defi.essaisEpuises.corps') },
    parcours_termine: {
      titre: t('defi.parcoursTermine.titre'),
      corps: t('defi.parcoursTermine.corps'),
    },
    aucune_etape: { titre: t('defi.aucuneEtape.titre'), corps: t('defi.aucuneEtape.corps') },
  } as const
  const cle = etat.etat === 'defi' ? 'aucune_etape' : etat.etat
  const texte = textes[cle]

  // The day's step is done: the card celebrates it on bleu nuit, the way the app marks every
  // moment meant to be felt, and says when the next one opens.
  if (cle === 'limite_jour') {
    return (
      <View style={styles.faitOmbre}>
        <View style={styles.fait}>
          <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={rayons.hero} id="fait" />
          <View style={styles.faitEntete}>
            <View style={styles.faitCoche}>
              <Icone sf="checkmark" material="check" taille={16} couleur={couleurs.bleuNuit} />
            </View>
            <Text style={[styles.etiquetteOr, { color: couleurs.or }]}>
              {t('aujourdhui.defiDuJourCourt')}
            </Text>
          </View>
          <Text style={styles.heroTitre}>{t('aujourdhui.defiFait')}</Text>
          <Text style={[styles.faitCorps, { color: couleurs.encre3 }]}>
            {t('aujourdhui.defiFaitDemain')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => allerAOnglet('defis')}
            style={({ pressed }) => [styles.lancer, pressed && styles.presse]}
          >
            <Text style={[styles.lancerTexte, { color: couleurs.bleu }]}>
              {t('aujourdhui.voirCarte')}
            </Text>
            <Icone sf="arrow.right" material="arrow-forward" taille={18} couleur={couleurs.bleu} />
          </Pressable>
          <View style={[styles.bandeau, { backgroundColor: 'rgba(255, 255, 255, 0.1)' }]}>
            <Text
              style={[styles.bandeauTexte, { color: couleurs.encreClair, flex: 1 }]}
              numberOfLines={1}
            >
              {formule}
            </Text>
            {limitee ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/defi/limite')}
                hitSlop={8}
              >
                <Text style={[styles.bandeauLien, { color: couleurs.or }]}>
                  {t('defi.enchainer')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    )
  }

  return (
    <Carte teinte={cle === 'aucune_etape' ? 'douce' : 'orange'} style={styles.defiAttente}>
      <Text style={[typographie.titreCarte, { color: theme.texte }]}>{texte.titre}</Text>
      <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>{texte.corps}</Text>
      {cle === 'limite_essais' ? (
        <Bouton
          libelle={t('aujourdhui.voirCarte')}
          variante="texte"
          onPress={() => allerAOnglet('defis')}
        />
      ) : null}
      <Text style={[typographie.petit, { color: theme.texteTertiaire }]}>{formule}</Text>
    </Carte>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  contenu: { paddingHorizontal: espaces.l, gap: 14 },
  colonne: { flex: 1, gap: 3 },
  presse: { opacity: 0.85 },

  // The greeting and the two counters.
  entete: { flexDirection: 'row', alignItems: 'flex-end', gap: espaces.s, paddingTop: espaces.xs },
  enteteTextes: { flex: 1, gap: 2 },
  date: { fontFamily: polices.bold, fontSize: 13, lineHeight: 17, letterSpacing: 0.1 },
  salut: { fontFamily: polices.extraBold, fontSize: 32, lineHeight: 38, letterSpacing: -1 },
  compteurs: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 4 },
  compteur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: rayons.pilule,
  },
  compteurNombre: {
    fontFamily: polices.extraBold,
    fontSize: 14,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },

  // The week.
  zoneSemaine: { marginBottom: 2 },
  semaine: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  jour: { alignItems: 'center', gap: 6, width: 40 },
  jourInitiale: { fontFamily: polices.bold, fontSize: 12, lineHeight: 15 },
  jourInitialeAujourdhui: { fontFamily: polices.extraBold },
  jourDisque: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jourActif: { backgroundColor: couleurs.orange },
  jourAttendu: { borderWidth: 2.5, borderColor: couleurs.orange },

  // The hero of La Ville.
  heroOmbre: {
    borderRadius: RAYON_HERO,
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.28,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  heroScene: {
    borderRadius: RAYON_HERO,
    overflow: 'hidden',
    backgroundColor: couleurs.bleuNuit,
  },
  heroSceneNuit: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  heroImage: { width: '100%', aspectRatio: RATIO_VIGNETTE, overflow: 'hidden' },
  heroPhoto: { width: '100%', height: '100%' },
  fondu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -2 },
  heroPilule: {
    position: 'absolute',
    top: 14,
    left: 14,
    overflow: 'hidden',
    borderRadius: rayons.pilule,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(0, 22, 54, 0.35)',
  },
  heroPiluleTexte: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: couleurs.blanc,
  },
  heroContenu: { marginTop: -76, paddingHorizontal: espaces.l, paddingBottom: espaces.l, gap: 8 },
  heroSurtitre: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  heroTitreScene: {
    fontFamily: polices.extraBold,
    fontSize: 29,
    lineHeight: 33,
    letterSpacing: -0.8,
    color: couleurs.blanc,
  },
  heroAccroche: {
    fontFamily: polices.medium,
    fontSize: 15,
    lineHeight: 21,
    color: couleurs.encre3,
  },
  heroGenre: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 2 },
  heroGenreTexte: {
    flex: 1,
    fontFamily: polices.bold,
    fontSize: 13,
    lineHeight: 17,
    color: couleurs.encreClair,
  },
  heroBandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: espaces.xs,
    paddingHorizontal: espaces.s,
    borderRadius: rayons.s,
    backgroundColor: couleurs.voile,
  },
  heroBandeauTexte: {
    flex: 1,
    fontFamily: polices.bold,
    fontSize: 12.5,
    lineHeight: 17,
    color: couleurs.encreClair,
  },
  heroBouton: {
    marginTop: 8,
    height: 56,
    borderRadius: 18,
    paddingLeft: espaces.l,
    paddingRight: 10,
    backgroundColor: couleurs.orange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBoutonTexte: {
    fontFamily: polices.extraBold,
    fontSize: 17,
    lineHeight: 22,
    color: couleurs.blanc,
  },
  heroBoutonFleche: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: couleurs.blanc,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // The rows under the hero: the last scene, the axes of the last take.
  ombre: {
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    paddingRight: espaces.m,
    borderRadius: rayons.xxl,
  },
  vignette: { width: 64, height: 64, borderRadius: 14 },
  pastille: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surtitre: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  ligneTitre: { fontFamily: polices.extraBold, fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
  ligneDetail: { fontFamily: polices.semiBold, fontSize: 12.5, lineHeight: 16 },
  ligneAction: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: rayons.pilule,
    maxWidth: 140,
  },
  ligneActionTexte: { fontFamily: polices.extraBold, fontSize: 13 },

  // A duel that waits.
  duel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: espaces.m,
    borderRadius: rayons.xxl,
  },
  duelIcone: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 189, 89, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  duelTitre: { fontFamily: polices.extraBold, fontSize: 15, lineHeight: 20, color: couleurs.blanc },
  duelDetail: {
    fontFamily: polices.semiBold,
    fontSize: 12.5,
    lineHeight: 16,
    color: couleurs.encre3,
  },
  flecheRonde: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: couleurs.or,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // The week's subject in the Arena.
  sujetOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.bleu,
    shadowOpacity: 0.24,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  sujet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.m,
    paddingVertical: espaces.m,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.hero,
    overflow: 'hidden',
  },
  etiquetteOr: {
    textTransform: 'uppercase',
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.95,
    color: couleurs.or,
  },
  sujetTexte: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 21,
    color: couleurs.blanc,
  },
  sujetEtat: { fontFamily: polices.semiBold, fontSize: 12, lineHeight: 16, color: couleurs.encre3 },
  anneauTexte: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    lineHeight: 18,
    color: couleurs.blanc,
  },

  // The glass under the clock.
  verre: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  filet: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },

  // The card of the path, without La Ville (CarteDuJour).
  hero: {
    gap: 9,
    paddingVertical: 18,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.hero,
    overflow: 'hidden',
  },
  heroCheminOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.orange,
    shadowOpacity: 0.32,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  defiAttente: { gap: espaces.m },
  pilules: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  pilule: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.bleuNuit,
  },
  piluleTexte: {
    textTransform: 'uppercase',
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.95,
  },
  heroTitre: {
    fontFamily: polices.extraBold,
    fontSize: 25,
    lineHeight: 28,
    letterSpacing: -0.7,
    color: couleurs.blanc,
  },
  progression: { flexDirection: 'row', alignItems: 'center', gap: espaces.xs },
  pointsActe: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  pointActe: { width: 8, height: 8, borderRadius: 4 },
  pointCourant: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  positionTexte: { fontFamily: polices.extraBold, fontSize: 11.5, lineHeight: 16, flex: 1 },
  lancer: {
    height: 54,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.l,
    backgroundColor: couleurs.blanc,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lancerTexte: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 20,
    color: couleurs.rouge,
  },
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: espaces.xs,
    paddingHorizontal: espaces.s,
    borderRadius: rayons.s,
    backgroundColor: couleurs.bleuNuit,
  },
  bandeauTexte: { fontFamily: polices.bold, fontSize: 12, lineHeight: 16 },
  bandeauLien: { fontFamily: polices.extraBold, fontSize: 12, lineHeight: 16 },
  faitOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.bleu,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  fait: {
    gap: 10,
    paddingVertical: 18,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.hero,
    overflow: 'hidden',
  },
  faitEntete: { flexDirection: 'row', alignItems: 'center', gap: espaces.xs },
  faitCoche: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: couleurs.or,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faitCorps: { fontFamily: polices.medium, fontSize: 14, lineHeight: 21 },
})
