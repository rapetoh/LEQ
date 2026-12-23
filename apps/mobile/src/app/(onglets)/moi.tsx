import { useRouter } from 'expo-router'
import { Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { Avatar } from '@/components/Avatar'
import { Bulle } from '@/components/Bulle'
import { PORTRAIT_REBECCA } from '@/components/Rebecca'
import { Appui } from '@/components/ui/Appui'
import { Carte } from '@/components/ui/Carte'
import { Degrade } from '@/components/ui/Degrade'
import { Halo } from '@/components/ui/Halo'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { Os } from '@/components/ui/Squelette'
import { useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { t } from '@/i18n/fr'
import { achatsDisponibles } from '@/services/achats'
import { useActualisation } from '@/services/actualisation'
import { useDrapeaux } from '@/services/configuration'
import { useAvatarUrl } from '@/services/photo'
import { nomFormule, useFormules } from '@/services/formules'
import { nombreEntier } from '@/services/nombres'
import { moisEtAnnee, useDerniereMesure, useProfil } from '@/services/profil'
import { usePoints, useSerie } from '@/services/progres'
import { ilYA } from '@/services/rythme'
import { useSession } from '@/services/supabase'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// G1 · Moi, as the mockup lays it out: the person first (who they are, how they speak), the
// three numbers replayed from the ledgers (ADR-009), then the doors. The card at the top opens
// the account; administration lives behind it and in Réglages, never on this screen.
//
// Nothing on it moves when the data lands. Every slot holds its place from the first frame: a
// line of the name's height until the name is there, the subtitle once all of its parts are, the
// measures card at its own height, a block where a tile's number goes. The data is fetched with
// the tabs (Prechargement), the name and picture from the phone first, so most often the page
// opens filled. What was loaded stays when a refresh fails.

export default function Moi() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const espaceBarre = useEspaceBarreOnglets()
  const { defilement, surDefilement } = useDefilement()
  const formules = useFormules()
  const serie = useSerie()
  const points = usePoints()
  const profil = useProfil()
  const derniere = useDerniereMesure()
  // With La Ville there is no take of the day: the card's measures come from the first take.
  const ville = useDrapeaux().data?.ville === true
  const avatar = useAvatarUrl()
  const { session } = useSession()
  const anonyme = session?.user.is_anonymous === true
  const prenom = profil.data?.prenom?.trim() || null
  const formulesPretes = formules.data !== undefined || formules.isError
  const formule =
    points.data && formulesPretes ? nomFormule(formules.data, points.data.formule) : null
  // The subtitle is written once all of its parts are there, never in two steps.
  const sousNom = anonyme
    ? t('moi.compte.sansCompte')
    : formule && profil.data
      ? `${formule} · ${t('moi.depuis', { mois: moisEtAnnee(profil.data.cree_le) })}`
      : null
  const nomEnAttente = profil.data === undefined && !profil.isError
  const sousNomEnAttente =
    !anonyme && sousNom === null && !(points.isError || profil.isError || profil.data === null)
  const echecs = [profil, serie, points, derniere].filter((q) => q.isError && q.data === undefined)
  const reessayer = () => {
    for (const requete of echecs) void requete.refetch()
  }

  return (
    <View style={[styles.racine, { backgroundColor: theme.fond }]}>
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
          { paddingTop: insets.top + espaces.l, paddingBottom: espaceBarre },
        ]}
      >
        {/* Who, on the night: the picture and the name open the account; under them, the three
          numbers replayed from the ledgers. */}
        <View style={styles.heroOmbre}>
          <View style={styles.hero}>
            <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={rayons.hero} id="moi-hero" />
            <Halo couleur={couleurs.or} intensite={0.2} style={styles.heroHalo} />
            <Appui
              accessibilityRole="button"
              accessibilityLabel={anonyme ? t('moi.compte.creer') : t('moi.monCompte.titre')}
              onPress={() => router.push(anonyme ? '/accueil/compte' : '/moi/compte')}
              style={styles.identite}
            >
              <View style={styles.anneau}>
                <Avatar
                  prenom={prenom}
                  uri={avatar}
                  taille={84}
                  flamme={(serie.data?.courante ?? 0) > 0}
                />
              </View>
              <View style={styles.identiteTextes}>
                {nomEnAttente ? (
                  <View style={styles.ligneNom}>
                    <View style={[styles.osNuit, { width: '55%', height: 24 }]} />
                  </View>
                ) : (
                  <Text style={styles.nom} numberOfLines={1}>
                    {prenom ?? t('compte.surtitre')}
                  </Text>
                )}
                {sousNom ? (
                  <View style={styles.sousNomLigne}>
                    <Text style={styles.sousNom} numberOfLines={1}>
                      {sousNom}
                    </Text>
                    <Icone
                      sf="chevron.right"
                      material="chevron-right"
                      taille={12}
                      couleur={couleurs.or}
                    />
                  </View>
                ) : sousNomEnAttente ? (
                  <View style={styles.ligneSousNom}>
                    <View style={[styles.osNuit, { width: '40%', height: 12 }]} />
                  </View>
                ) : null}
              </View>
            </Appui>
            <View style={styles.chiffres}>
              <Chiffre
                sf="flame.fill"
                material="local-fire-department"
                couleur={couleurs.orangeSurNuit}
                valeur={serie.data ? nombreEntier(serie.data.courante) : null}
                libelle={
                  (serie.data?.courante ?? 0) <= 1 ? t('moi.jourDeSuite') : t('moi.joursDeSuite')
                }
              />
              <Chiffre
                sf="bolt.fill"
                material="bolt"
                couleur={couleurs.or}
                valeur={points.data ? nombreEntier(points.data.solde) : null}
                libelle={t('moi.points')}
              />
              <Chiffre
                sf="trophy.fill"
                material="emoji-events"
                couleur={couleurs.vertSurNuit}
                valeur={serie.data ? nombreEntier(serie.data.semaines_gagnees) : null}
                libelle={
                  (serie.data?.semaines_gagnees ?? 0) <= 1
                    ? t('moi.semaineGagnee')
                    : t('moi.semainesGagnees')
                }
              />
            </View>
          </View>
        </View>

        {echecs.length > 0 ? (
          <Carte teinte="douce" style={styles.echec}>
            <Text style={[typographie.petit, { color: theme.texteSecondaire, flex: 1 }]}>
              {t('moi.erreur')}
            </Text>
            <Pressable accessibilityRole="button" onPress={reessayer} hitSlop={8}>
              <Text style={[styles.lien, { color: theme.lien }]}>{t('commun.reessayer')}</Text>
            </Pressable>
          </Carte>
        ) : null}

        {/* How they speak: the last take's measures, opening its retour, or the invitation to make
          the first one. Its space is held while it loads. */}
        {derniere.data ? (
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('moi.identite.ouvrir')}
            onPress={() => router.push(`/retour/${derniere.data?.tentative_id}`)}
            style={({ pressed }) => [pressed && styles.presse]}
          >
            <Carte style={styles.voix}>
              <View style={styles.voixEntete}>
                <Text style={[styles.etiquette, { color: theme.texteSecondaire }]}>
                  {t('moi.identite.titre')}
                </Text>
                <View style={styles.voixQuand}>
                  <Text style={[typographie.petit, { color: theme.texteTertiaire }]}>
                    {t('moi.identite.derniere', { quand: ilYA(derniere.data.enregistre_le) })}
                  </Text>
                  <Chevron />
                </View>
              </View>
              <View style={styles.mesures}>
                {derniere.data.mesures.debit.mots_par_minute !== null ? (
                  <>
                    <Mesure
                      valeur={nombreEntier(derniere.data.mesures.debit.mots_par_minute)}
                      libelle={t('moi.identite.debit')}
                    />
                    <Separateur />
                  </>
                ) : null}
                <Mesure
                  valeur={nombreEntier(derniere.data.mesures.mots_bequilles.total)}
                  libelle={t('moi.identite.bequilles')}
                />
                <Separateur />
                <Mesure
                  valeur={nombreEntier(derniere.data.mesures.silences.tenus)}
                  libelle={t('moi.identite.silences')}
                />
              </View>
            </Carte>
          </Pressable>
        ) : derniere.isPending ? (
          <Carte style={styles.voix}>
            <View style={styles.voixEntete}>
              <Os largeur={96} hauteur={12} />
              <Os largeur={120} hauteur={12} />
            </View>
            <View style={styles.mesures}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={styles.mesure}>
                  <Os largeur={44} hauteur={26} />
                  <Os largeur={58} hauteur={10} />
                </View>
              ))}
            </View>
          </Carte>
        ) : derniere.isError ? null : (
          <Carte teinte="douce" style={styles.premiere}>
            <Bulle taille="petite" calme visage="sourit" />
            <View style={{ flex: 1, gap: espaces.xs }}>
              <Text style={[typographie.corps, { color: theme.texte }]}>
                {t('moi.placeholderProfil')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => (ville ? router.push('/accueil/micro') : allerAOnglet('aujourdhui'))}
                hitSlop={8}
              >
                <Text style={[styles.lien, { color: theme.lien }]}>
                  {t(ville ? 'moi.identite.premiereVille' : 'moi.identite.premiere')}
                </Text>
              </Pressable>
            </View>
          </Carte>
        )}

        {/* The doors. */}
        <Carte style={styles.menu}>
          <LigneMenu
            sf="star.fill"
            material="star"
            teinte={theme.sombre ? theme.carteDouce : couleurs.bleuDoux}
            couleurIcone={couleurs.bleu}
            libelle={t('moi.mesRecompenses')}
            onPress={() => router.push('/recompenses')}
          />
          <LigneMenu
            sf="checkmark.seal.fill"
            material="verified"
            teinte={theme.sombre ? theme.carteDouce : couleurs.vertDoux}
            couleurIcone={couleurs.vert}
            libelle={t('moi.monAbonnement')}
            valeur={formule ?? undefined}
            onPress={() =>
              router.push(
                achatsDisponibles() ? '/abonnement' : anonyme ? '/accueil/compte' : '/moi/compte',
              )
            }
          />
          <LigneMenu
            sf="gearshape.fill"
            material="settings"
            teinte={theme.sombre ? theme.carteDouce : couleurs.neutreDoux}
            couleurIcone={couleurs.encre}
            libelle={t('moi.reglages')}
            onPress={() => router.push('/reglages')}
            derniere
          />
        </Carte>

        <Appui
          accessibilityRole="button"
          onPress={() => router.push('/rebecca')}
          style={[
            styles.rebecca,
            { backgroundColor: theme.sombre ? theme.carteDouce : couleurs.bleuDoux },
          ]}
        >
          <Image source={PORTRAIT_REBECCA} style={styles.rebeccaPortrait} />
          <Text style={[styles.rebeccaTexte, { color: theme.lien, flex: 1 }]}>
            {t('moi.ateliers')}
          </Text>
          <Chevron couleur={theme.lien} />
        </Appui>
      </Animated.ScrollView>
      <VerreStatut defilement={defilement} />
    </View>
  )
}

function Chevron({ couleur }: { couleur?: string }) {
  const theme = useTheme()
  return (
    <Icone
      sf="chevron.right"
      material="chevron-right"
      taille={16}
      couleur={couleur ?? theme.texteTertiaire}
    />
  )
}

function Mesure({ valeur, libelle }: { valeur: string; libelle: string }) {
  const theme = useTheme()
  return (
    <View style={styles.mesure}>
      <Text style={[styles.mesureValeur, { color: theme.texte }]}>{valeur}</Text>
      <Text style={[styles.tuileLibelle, { color: theme.texteSecondaire }]}>{libelle}</Text>
    </View>
  )
}

function Separateur() {
  const theme = useTheme()
  return <View style={[styles.separateur, { backgroundColor: theme.bordure }]} />
}

/** One of the three numbers, in a cell of glass on the hero; a block holds its place. */
function Chiffre({
  sf,
  material,
  couleur,
  valeur,
  libelle,
}: {
  sf: NomSF
  material: NomMaterial
  couleur: string
  valeur: string | null
  libelle: string
}) {
  return (
    <View style={styles.chiffre}>
      <Icone sf={sf} material={material} taille={16} couleur={couleur} />
      {valeur === null ? (
        <View style={styles.chiffreAttente}>
          <View style={[styles.osNuit, { width: 30, height: 20 }]} />
        </View>
      ) : (
        <Text style={styles.chiffreValeur}>{valeur}</Text>
      )}
      <Text style={styles.chiffreLibelle} numberOfLines={2}>
        {libelle}
      </Text>
    </View>
  )
}

function LigneMenu({
  sf,
  material,
  teinte,
  couleurIcone,
  libelle,
  valeur,
  onPress,
  derniere = false,
}: {
  sf: NomSF
  material: NomMaterial
  teinte: string
  couleurIcone: string
  libelle: string
  valeur?: string | undefined
  onPress: () => void
  derniere?: boolean
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.ligne,
        !derniere && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.bordure,
        },
        pressed && styles.presse,
      ]}
    >
      <View style={[styles.pastille, { backgroundColor: teinte }]}>
        <Icone sf={sf} material={material} taille={16} couleur={couleurIcone} />
      </View>
      <Text style={[styles.ligneLibelle, { color: theme.texte, flex: 1 }]}>{libelle}</Text>
      {valeur ? <Text style={[styles.ligneValeur, { color: theme.lien }]}>{valeur}</Text> : null}
      <Chevron />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  contenu: { paddingHorizontal: espaces.xl, gap: 14 },
  presse: { opacity: 0.8 },
  racine: { flex: 1 },
  heroOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.bleu,
    shadowOpacity: 0.28,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  hero: {
    borderRadius: rayons.hero,
    overflow: 'hidden',
    padding: espaces.l,
    paddingTop: espaces.xl,
    gap: espaces.l,
  },
  heroHalo: { top: -90, left: '10%', right: '10%', bottom: '35%' },
  identite: { alignItems: 'center', gap: espaces.s },
  anneau: {
    padding: 4,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: couleurs.or,
  },
  identiteTextes: { alignItems: 'center', gap: 4, alignSelf: 'stretch' },
  nom: {
    fontFamily: polices.extraBold,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: couleurs.blanc,
    textAlign: 'center',
  },
  // The skeleton lines take exactly the height of the text they stand for.
  ligneNom: { height: 30, justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch' },
  ligneSousNom: {
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  osNuit: { borderRadius: 6, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  sousNomLigne: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  sousNom: { fontFamily: polices.bold, fontSize: 13, lineHeight: 18, color: couleurs.or },
  chiffres: { flexDirection: 'row', gap: espaces.xs },
  chiffre: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: espaces.s,
    paddingHorizontal: espaces.xxs,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  chiffreValeur: {
    fontFamily: polices.extraBold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  chiffreAttente: { height: 26, justifyContent: 'center' },
  chiffreLibelle: {
    textTransform: 'uppercase',
    fontFamily: polices.bold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.6,
    textAlign: 'center',
    color: couleurs.encre3,
  },
  echec: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: espaces.s,
    paddingHorizontal: espaces.m,
  },
  voix: { gap: espaces.m, padding: espaces.l },
  voixEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voixQuand: { flexDirection: 'row', alignItems: 'center', gap: espaces.xxs },
  etiquette: {
    textTransform: 'uppercase',
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
  },
  mesures: { flexDirection: 'row', alignItems: 'center' },
  mesure: { flex: 1, alignItems: 'center', gap: 4 },
  mesureValeur: {
    fontFamily: polices.extraBold,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.5,
  },
  separateur: { width: StyleSheet.hairlineWidth, height: 36 },
  premiere: { flexDirection: 'row', alignItems: 'center', gap: espaces.m, padding: espaces.l },
  lien: { fontFamily: polices.bold, fontSize: 14, lineHeight: 18 },
  tuileLibelle: {
    textTransform: 'uppercase',
    fontFamily: polices.bold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  menu: { paddingVertical: 6, paddingHorizontal: espaces.l, gap: 0 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15 },
  pastille: {
    width: 34,
    height: 34,
    borderRadius: rayons.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ligneLibelle: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  ligneValeur: { fontFamily: polices.bold, fontSize: 12.5, lineHeight: 16 },
  rebecca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.m,
    paddingVertical: espaces.s,
    paddingHorizontal: espaces.m,
    borderRadius: rayons.xl,
  },
  rebeccaPortrait: { width: 40, height: 40, borderRadius: 20 },
  rebeccaTexte: { fontFamily: polices.bold, fontSize: 14, lineHeight: 19 },
})
