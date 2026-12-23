// La Ville (docs/VILLE.md): the toy town in 3D, the person's character walking it. A tap on a
// place walks there and opens its sheet: its career, its activities, or what opens it. A tap on a
// neighbour's house (« Le quartier ») walks there too and opens that player's sheet. The day's
// case sits at the bottom, the phone beside it. When the 3D page cannot draw, the same places are
// listed, with the same actions.
//
// Opening the tab never shows a blank: the page is mounted a moment after launch, before the tab
// is first opened, and builds the city while it waits; until its first images are drawn
// (`visible`), the screen shows the sky of the hour, the same colour the city stands on.
import {
  CIEL,
  type Commande,
  type Evenement,
  type LieuAjoute,
  type ReglagesLieu,
  type Repere,
  type Voisin,
} from '@leq/ville/protocole'
import { useQueryClient } from '@tanstack/react-query'
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Avatar } from '@/components/Avatar'
import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { FeuilleVille } from '@/components/ville/FeuilleVille'
import { FicheLieu, titreDe } from '@/components/ville/FicheLieu'
import { FicheVoisin } from '@/components/ville/FicheVoisin'
import { PageVille, type PageVilleRef } from '@/components/ville/PageVille'
import { Patience } from '@/components/ville/Patience'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { useDrapeaux } from '@/services/configuration'
import { nombreEntier } from '@/services/nombres'
import { useAvatarUrl } from '@/services/photo'
import { useProfil } from '@/services/profil'
import { usePoints, useSerie } from '@/services/progres'
import { useMaVille, useMonPersonnage, type MaVille } from '@/services/ville/donnees'
import {
  CLE_MA_MAISON,
  CLE_VOISINS,
  idDeCleVoisin,
  useMaMaison,
  useVoisins,
  voisinsPourCarte,
} from '@/services/ville/quartier'
import { APPARENCE_PAR_DEFAUT, lumiereDe, versApparence } from '@/services/ville/scene'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

/** The phone is a place without a building: it opens from its button. */
const TELEPHONE = 'telephone'
/** How long the page may take to draw the city, once the tab is shown, before the list replaces it. */
const DELAI_CARTE_MS = 12_000
/** The page is mounted this long after launch when the tab has not been opened yet. */
const PRECHAUFFE_MS = 2500

function reperesDe(v: MaVille): Repere[] {
  return v.lieux
    .filter((l) => l.cle !== TELEPHONE)
    .map((l) => ({
      cle: l.cle,
      libelle: l.nom,
      ouvert: l.ouvert,
      signal: v.affaire_du_jour?.lieu === l.cle,
    }))
}

function ajoutesDe(v: MaVille): LieuAjoute[] {
  return v.lieux
    .filter((l) => l.bloc && l.bloc.length === 2 && l.reglages)
    .map((l) => ({
      cle: l.cle,
      bloc: [l.bloc![0]!, l.bloc![1]!],
      reglages: l.reglages as unknown as ReglagesLieu,
    }))
}

export default function Ville() {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const espaceBarre = useEspaceBarreOnglets()
  const ville = useMaVille()
  const moi = useMonPersonnage()
  const profil = useProfil()
  const serie = useSerie()
  const points = usePoints()
  const photo = useAvatarUrl()
  const minuteries = useMinuteries()
  const drapeaux = useDrapeaux()
  const voisinage = useVoisins()
  // Read with the houses, so a house's sheet knows at once whether « Défier » is open.
  useMaMaison()
  const clientRequetes = useQueryClient()

  const page = useRef<PageVilleRef>(null)
  const focalise = useIsFocused()
  const focaliseRef = useRef(focalise)
  useEffect(() => {
    focaliseRef.current = focalise
  })
  const [moment] = useState(() => lumiereDe())
  const ciel = CIEL[moment]
  /** The page is mounted: the tab was shown once, or the app has settled since launch. */
  const [monte, setMonte] = useState(false)
  const [pret, setPret] = useState(false)
  /** The city's first images are drawn: the veil lifts. */
  const [visible, setVisible] = useState(false)
  const [carteKo, setCarteKo] = useState(false)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [vue, setVue] = useState<'quartier' | 'ville'>('quartier')
  const position = useRef<string | null>(null)
  const premiereVisite = useRef(false)
  /** The height covered at the bottom: the sheet when it is open, else the case and buttons. */
  const [couvertBas, setCouvertBas] = useState(0)

  const envoyer = useCallback((c: Commande) => page.current?.envoyer(c), [])

  // The neighbours' houses, as the map builds them. The city carries the ones of the moment; a
  // change afterwards (someone hidden, blocked, a refresh) goes alone, so the city is not rebuilt.
  // While the list is still being read, a city sent leaves them out, and the page keeps the
  // houses it shows.
  const voisins = voisinage.voisins
  const voisinsConnus = !voisinage.actif || voisinage.requete.data !== undefined
  const voisinsCarte = useMemo(() => voisinsPourCarte(voisins), [voisins])
  const voisinsCarteRef = useRef<Voisin[] | null>(voisinsConnus ? voisinsCarte : null)
  useEffect(() => {
    voisinsCarteRef.current = voisinsConnus ? voisinsCarte : null
  })
  /** The city is on the page: a change of the neighbourhood can go alone. */
  const carteEnvoyee = useRef(false)
  /** What the page holds of the neighbourhood, null for none. */
  const voisinsEnvoyes = useRef<string | null>(null)

  // The first visit: the person makes their character before walking the city. Only when the tab
  // is shown: the page is mounted before, while another tab has the screen.
  useEffect(() => {
    if (premiereVisite.current || !moi.data || !focalise) return
    premiereVisite.current = true
    if (moi.data.personnage === null) router.push('/ville/personnage')
  }, [moi.data, router, focalise])

  // Warm-up: a little after launch, the page is mounted even if the tab has not been opened.
  useEffect(() => {
    if (monte) return
    return minuteries.apres(PRECHAUFFE_MS, () => setMonte(true))
  }, [monte, minuteries])

  const joueur = moi.data?.personnage ?? APPARENCE_PAR_DEFAUT
  const donnees = ville.data
  const envoyerCarte = useCallback(() => {
    if (!donnees) return
    const maisons = voisinsCarteRef.current
    // Standing at a house that is no longer there: the walk starts again from the square.
    if (
      maisons &&
      idDeCleVoisin(position.current) &&
      !maisons.some((v) => v.cle === position.current)
    ) {
      position.current = null
    }
    envoyer({
      type: 'carte',
      reperes: reperesDe(donnees),
      joueur: versApparence(joueur),
      position: position.current,
      moment: lumiereDe(),
      ajoutes: ajoutesDe(donnees),
      ...(maisons ? { voisins: maisons } : {}),
    })
    carteEnvoyee.current = true
    if (maisons) voisinsEnvoyes.current = JSON.stringify(maisons)
    // Built while another tab has the screen: drawn once, then asleep until the tab is shown.
    if (!focaliseRef.current) envoyer({ type: 'pause' })
  }, [donnees, joueur, envoyer])
  useEffect(() => {
    envoyerCarte()
  }, [envoyerCarte])

  // The neighbourhood changed after the city was built: the houses alone are sent again.
  useEffect(() => {
    if (!pret || !carteEnvoyee.current || !voisinsConnus) return
    const signature = JSON.stringify(voisinsCarte)
    if (signature === (voisinsEnvoyes.current ?? '[]')) return
    voisinsEnvoyes.current = signature
    envoyer({ type: 'voisins', voisins: voisinsCarte })
  }, [pret, voisinsCarte, voisinsConnus, envoyer])

  // The walking character stays in the band the header and the bottom leave free.
  useEffect(() => {
    if (!pret || couvertBas === 0) return
    envoyer({ type: 'marges', haut: (insets.top + 64) / height, bas: couvertBas / height })
  }, [pret, couvertBas, insets.top, height, envoyer])

  // The map sleeps while a scene or another tab has the screen. Back in front, the neighbourhood
  // is read again: someone may have moved in, hidden their house or answered a duel; and the
  // person's own house, which a first scene or the Réglages switch may have changed.
  useFocusEffect(
    useCallback(() => {
      setMonte(true)
      envoyer({ type: 'reprise' })
      for (const cle of [CLE_VOISINS, CLE_MA_MAISON]) {
        if (clientRequetes.getQueryState(cle)?.fetchStatus === 'idle') {
          void clientRequetes.invalidateQueries({ queryKey: cle })
        }
      }
      return () => envoyer({ type: 'pause' })
    }, [envoyer, clientRequetes]),
  )

  // Shown and still not drawn after a while: the list of places takes over.
  useEffect(() => {
    if (visible || !focalise || !monte || carteKo) return
    return minuteries.apres(DELAI_CARTE_MS, () => setCarteKo(true))
  }, [visible, focalise, monte, carteKo, minuteries])

  const surEvenement = useCallback(
    (e: Evenement) => {
      // A page that says it is ready holds nothing yet (first load, or a reload after the system
      // reclaimed it): the city goes to it, and the veil stays until it is drawn.
      if (e.type === 'pret') {
        setPret(true)
        setVisible(false)
        setCarteKo(false)
        voisinsEnvoyes.current = null
        envoyerCarte()
      }
      if (e.type === 'visible') setVisible(true)
      if (e.type === 'erreur' && !visible) setCarteKo(true)
      // A place or a neighbour's house: the character walks there and its sheet opens on the tap
      // itself, never on the arrival (a house the page does not draw sends none).
      if (e.type === 'lieu') {
        position.current = e.cle
        envoyer({ type: 'aller', lieu: e.cle })
        setOuvert(e.cle)
      }
    },
    [envoyer, envoyerCarte, visible],
  )

  const basculerVue = () => {
    const prochaine = vue === 'quartier' ? 'ville' : 'quartier'
    setVue(prochaine)
    envoyer({
      type: 'vue',
      vue: prochaine,
      ...(position.current ? { lieu: position.current } : {}),
    })
  }

  const accord = moi.data?.accord ?? null
  const meilleure = useMemo(() => {
    const c = [...(donnees?.carrieres ?? [])].sort((a, b) => b.reputation - a.reputation)[0]
    return c && c.reputation > 0 ? titreDe(c, accord) : null
  }, [donnees, accord])
  const lieu = donnees?.lieux.find((l) => l.cle === ouvert) ?? null
  const idVoisin = idDeCleVoisin(ouvert)
  // A house blocked or hidden while its sheet was open is gone from the list: so is its sheet.
  const voisin = idVoisin ? (voisins.find((v) => v.id === idVoisin) ?? null) : null
  const affaire = donnees?.affaire_du_jour ?? null
  const telephone = donnees?.lieux.find((l) => l.cle === TELEPHONE)
  const prenom = profil.data?.prenom ?? null

  // A failed refresh keeps the city that is already there.
  if (ville.isError && !donnees) {
    return (
      <View
        style={[
          styles.ecran,
          styles.centre,
          { backgroundColor: theme.fond, paddingHorizontal: espaces.xl },
        ]}
      >
        <Text style={[styles.message, { color: theme.texte }]}>{t('ville.carte.erreur')}</Text>
        <Bouton libelle={t('commun.reessayer')} onPress={() => void ville.refetch()} />
      </View>
    )
  }

  if (carteKo && donnees) {
    return (
      <ScrollView
        style={{ backgroundColor: theme.fond }}
        contentContainerStyle={[
          styles.liste,
          { paddingTop: insets.top + espaces.m, paddingBottom: espaceBarre },
        ]}
      >
        <Text style={[styles.message, { color: theme.texteSecondaire }]}>
          {t('ville.carte.sansCarte')}
        </Text>
        {donnees.lieux.map((l) => (
          <View
            key={l.cle}
            style={[
              styles.ficheListe,
              { backgroundColor: theme.carte, borderColor: theme.bordure },
            ]}
          >
            <FicheLieu lieu={l} ville={donnees} accord={accord} />
          </View>
        ))}
        <Bouton
          libelle={t('ville.carte.afficherCarte')}
          onPress={() => {
            setPret(false)
            setVisible(false)
            setCarteKo(false)
          }}
          variante="texte"
        />
      </ScrollView>
    )
  }

  return (
    <View style={[styles.ecran, { backgroundColor: ciel }]}>
      {monte && !carteKo ? (
        <PageVille
          ref={page}
          onEvenement={surEvenement}
          fond={ciel}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {!visible || !donnees ? (
        <Animated.View
          exiting={FadeOut.duration(450)}
          style={[StyleSheet.absoluteFill, styles.centre, { backgroundColor: ciel }]}
          pointerEvents="none"
        >
          <Patience clair={moment === 'nuit'} />
        </Animated.View>
      ) : null}

      {/* The person, their streak and their points. */}
      <View style={[styles.hud, { top: insets.top + espaces.xs }]} pointerEvents="box-none">
        <Pressable
          onPress={() => router.push('/ville/personnage')}
          accessibilityRole="button"
          style={styles.pastilleMoi}
        >
          <Avatar prenom={prenom} uri={photo} taille={32} />
          <View>
            <Text style={styles.prenom} numberOfLines={1}>
              {prenom ?? t('ville.scene.toi')}
            </Text>
            {meilleure ? (
              <Text style={styles.titre} numberOfLines={1}>
                {meilleure}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <View style={styles.compteurs}>
          {serie.data ? (
            <View
              style={styles.pastille}
              accessibilityLabel={
                serie.data.courante === 1
                  ? t('ville.carte.serieUn')
                  : t('ville.carte.serie', { n: serie.data.courante })
              }
            >
              <Icone
                sf="flame.fill"
                material="local-fire-department"
                taille={15}
                couleur={couleurs.orange}
              />
              <Text style={styles.pastilleTexte}>{nombreEntier(serie.data.courante)}</Text>
            </View>
          ) : null}
          {points.data ? (
            <View
              style={styles.pastille}
              accessibilityLabel={t('ville.carte.points', { n: nombreEntier(points.data.solde) })}
            >
              <Icone sf="bolt.fill" material="bolt" taille={14} couleur={couleurs.bleu} />
              <Text style={styles.pastilleTexte}>{nombreEntier(points.data.solde)}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* The phone, the view, the day's case. */}
      {!lieu && !voisin && donnees ? (
        <Animated.View
          entering={FadeInDown.duration(300)}
          exiting={FadeOut.duration(150)}
          style={[styles.bas, { paddingBottom: espaceBarre }]}
          pointerEvents="box-none"
          onLayout={(e) => setCouvertBas(e.nativeEvent.layout.height)}
        >
          <View style={styles.boutons} pointerEvents="box-none">
            {telephone ? (
              <Pressable
                onPress={() => setOuvert(TELEPHONE)}
                accessibilityRole="button"
                accessibilityLabel={t('ville.carte.telephone')}
                style={styles.rond}
              >
                <Icone sf="phone.fill" material="phone" taille={20} couleur={couleurs.bleuNuit} />
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable onPress={basculerVue} accessibilityRole="button" style={styles.pilule}>
              <Icone
                sf={vue === 'quartier' ? 'map.fill' : 'location.fill'}
                material={vue === 'quartier' ? 'map' : 'my-location'}
                taille={15}
                couleur={couleurs.bleuNuit}
              />
              <Text style={styles.piluleTexte}>
                {vue === 'quartier' ? t('ville.carte.touteLaVille') : t('ville.carte.monQuartier')}
              </Text>
            </Pressable>
          </View>
          {affaire ? (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/ville/scene/[id]', params: { id: affaire.scenario_id } })
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.affaire, pressed && styles.appuye]}
            >
              <View style={styles.affaireCorps}>
                <Text style={styles.affaireSurtitre}>
                  {t('ville.carte.affaireDuJour').toUpperCase()}
                </Text>
                <Text style={styles.affaireTitre} numberOfLines={1}>
                  {affaire.titre}
                </Text>
                {affaire.accroche ? (
                  <Text style={styles.affaireAccroche} numberOfLines={2}>
                    {affaire.accroche}
                  </Text>
                ) : null}
              </View>
              <View style={styles.jouer}>
                <Text style={styles.jouerTexte}>{t('ville.carte.jouer')}</Text>
              </View>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}

      {/* The sheet of the place the person walked to, or of the house. */}
      {lieu && donnees ? (
        <FeuilleVille
          onFermer={() => setOuvert(null)}
          onLayout={(e) => setCouvertBas(e.nativeEvent.layout.height)}
        >
          <FicheLieu lieu={lieu} ville={donnees} accord={accord} />
        </FeuilleVille>
      ) : voisin && donnees ? (
        <FicheVoisin
          // A fresh sheet per house: a message about one never shows on the next.
          key={voisin.id}
          voisin={voisin}
          ville={donnees}
          duels={drapeaux.data?.duels === true}
          onFermer={() => setOuvert(null)}
          onLayout={(e) => setCouvertBas(e.nativeEvent.layout.height)}
        />
      ) : null}
    </View>
  )
}

const OMBRE = {
  shadowColor: '#001636',
  shadowOpacity: 0.18,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
} as const

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center', gap: espaces.m },
  message: { ...typographie.corps, textAlign: 'center' },
  liste: { paddingHorizontal: espaces.m, gap: espaces.m },
  ficheListe: { borderRadius: rayons.hero, borderWidth: 1, padding: espaces.m },
  hud: {
    position: 'absolute',
    left: espaces.m,
    right: espaces.m,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaces.s,
  },
  pastilleMoi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: couleurs.blanc,
    borderRadius: rayons.pilule,
    paddingLeft: 5,
    paddingRight: 14,
    paddingVertical: 5,
    maxWidth: '60%',
    ...OMBRE,
  },
  prenom: { fontFamily: polices.extraBold, fontSize: 14, color: couleurs.bleuNuit },
  titre: { fontFamily: polices.bold, fontSize: 11.5, color: couleurs.encre },
  compteurs: { flexDirection: 'row', gap: 6 },
  pastille: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: couleurs.blanc,
    borderRadius: rayons.pilule,
    paddingHorizontal: 11,
    paddingVertical: 8,
    ...OMBRE,
  },
  pastilleTexte: {
    fontFamily: polices.extraBold,
    fontSize: 14,
    color: couleurs.bleuNuit,
    fontVariant: ['tabular-nums'],
  },
  bas: { position: 'absolute', left: espaces.m, right: espaces.m, bottom: 0, gap: espaces.s },
  boutons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rond: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: couleurs.blanc,
    alignItems: 'center',
    justifyContent: 'center',
    ...OMBRE,
  },
  pilule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: couleurs.blanc,
    borderRadius: rayons.pilule,
    paddingHorizontal: 14,
    paddingVertical: 11,
    ...OMBRE,
  },
  piluleTexte: { fontFamily: polices.extraBold, fontSize: 13.5, color: couleurs.bleuNuit },
  affaire: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    backgroundColor: couleurs.bleuNuit,
    borderRadius: rayons.hero,
    padding: espaces.m,
    ...OMBRE,
  },
  appuye: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  affaireCorps: { flex: 1, gap: 3 },
  affaireSurtitre: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  affaireTitre: { fontFamily: polices.extraBold, fontSize: 17, color: couleurs.blanc },
  affaireAccroche: { ...typographie.petit, color: couleurs.encre3 },
  jouer: {
    backgroundColor: couleurs.orange,
    borderRadius: rayons.l,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  jouerTexte: { fontFamily: polices.extraBold, fontSize: 15, color: couleurs.blanc },
})
