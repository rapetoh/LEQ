import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { CodeRegion } from '@leq/domaine'

import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { t, tNombre } from '@/i18n/fr'
import { versCompte } from '@/services/compte'
import { useDrapeaux } from '@/services/configuration'
import { file } from '@/services/prises'
import {
  ErreurRecuperation,
  activerRecuperation,
  invaliderProgres,
  useSerie,
} from '@/services/progres'
import { supabase, useSession } from '@/services/supabase'
import {
  debloquerJoueur,
  texteAdresse,
  useBlocages,
  type BlocageVu,
} from '@/services/ville/quartier'
import { useContexteTheme, type ModeNuit } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// G3 · Réglages et confidentialité, laid out as the mockup draws it: small section labels, one
// white card per section, rows of fifteen points, blue switches, and deleting the account as the
// last red row of the first card. The rule first, in plain words: the voice is not kept. With
// La Ville and its neighbourhood on, the same card holds whether the person's house shows.

type Profil = {
  prenom: string | null
  region: CodeRegion | null
  publier_sous_prenom: boolean
  /** Le quartier: the person's house in the other players' cities. */
  visible_en_ville: boolean
  notif_rappel: boolean
  notif_serie: boolean
  notif_social: boolean
  notif_annonces: boolean
  heure_rappel: string
}

const CLE_PROFIL = ['profil'] as const

const MODES: { valeur: ModeNuit; libelle: string }[] = [
  { valeur: 'automatique', libelle: t('reglages.confort.automatique') },
  { valeur: 'clair', libelle: t('reglages.confort.clair') },
  { valeur: 'sombre', libelle: t('reglages.confort.sombre') },
]

function heureCourte(heure: string): string {
  const [h, m] = heure.split(':')
  return `${h ?? '21'} h ${m ?? '30'}`
}

export default function Reglages() {
  const { theme, mode, definirMode, animationsReduites, definirAnimationsReduites } =
    useContexteTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { defilement, surDefilement } = useDefilement()
  const { session, reessayer } = useSession()
  const clientRequetes = useQueryClient()
  const mouvementReduit = useReducedMotion()
  const [message, setMessage] = useState<string | null>(null)
  const [suppression, setSuppression] = useState(false)
  const [heureSaisie, setHeureSaisie] = useState<string | null>(null)
  const serie = useSerie()
  const drapeaux = useDrapeaux()
  const quartier = drapeaux.data?.ville === true && drapeaux.data?.quartier === true
  // The name and photo show on Arena takes and, in the city, on the person's house. With the
  // subject of the week off, the row speaks of the house; with neither, it changes nothing seen.
  const arene = drapeaux.data?.arene === true
  // The social switch gates the duel messages and the Arena week's result: it names only those
  // the person can receive.
  const duels = drapeaux.data?.duels === true
  const blocages = useBlocages()
  const deblocage = useMutation({
    mutationFn: (joueur: string) => debloquerJoueur(joueur, clientRequetes),
    onSuccess: () => setMessage(null),
    onError: () => setMessage(t('reglages.erreur')),
  })

  /** A block as its house named it: the first name, else the address. */
  const nomBloque = (b: BlocageVu): string =>
    b.prenom?.trim() || (b.adresse ? texteAdresse(b.adresse) : t('reglages.voix.bloqueSansNom'))

  const confirmerDeblocage = (b: BlocageVu) => {
    const prenom = b.prenom?.trim()
    const titre = prenom
      ? t('reglages.voix.debloquerTitre', { nom: prenom })
      : b.adresse
        ? t('reglages.voix.debloquerAdresse', { adresse: texteAdresse(b.adresse) })
        : t('reglages.voix.debloquerTitre', { nom: t('ville.quartier.cettePersonne') })
    Alert.alert(titre, t('reglages.voix.debloquerCorps'), [
      { text: t('commun.annuler'), style: 'cancel' },
      { text: t('reglages.voix.debloquer'), onPress: () => deblocage.mutate(b.id) },
    ])
  }

  const recuperation = useMutation({
    mutationFn: activerRecuperation,
    onSuccess: () => {
      setMessage(t('serie.couvert'))
      invaliderProgres(clientRequetes)
    },
    onError: (erreur: Error) => {
      const refus = erreur instanceof ErreurRecuperation ? erreur.refus : null
      setMessage(t(`serie.refus.${refus ?? 'inconnu'}`))
      invaliderProgres(clientRequetes)
    },
  })

  const utilisateurId = session?.user.id ?? null
  const anonyme = session?.user.is_anonymous === true

  const profil = useQuery({
    queryKey: CLE_PROFIL,
    enabled: utilisateurId !== null,
    queryFn: async (): Promise<Profil> => {
      const { data, error } = await supabase
        .from('profils')
        .select(
          'prenom, region, publier_sous_prenom, visible_en_ville, notif_rappel, notif_serie, notif_social, notif_annonces, heure_rappel',
        )
        .eq('id', utilisateurId)
        .single()
      if (error) throw new Error(error.message)
      return data as Profil
    },
  })

  const modifier = useMutation({
    mutationFn: async (champs: Partial<Profil>) => {
      const { error } = await supabase.from('profils').update(champs).eq('id', utilisateurId)
      if (error) throw new Error(error.message)
      return champs
    },
    onMutate: async (champs) => {
      await clientRequetes.cancelQueries({ queryKey: CLE_PROFIL })
      const precedent = clientRequetes.getQueryData<Profil>(CLE_PROFIL)
      if (precedent) clientRequetes.setQueryData<Profil>(CLE_PROFIL, { ...precedent, ...champs })
      return { precedent }
    },
    onError: (_erreur, _champs, contexte) => {
      if (contexte?.precedent) clientRequetes.setQueryData(CLE_PROFIL, contexte.precedent)
      setMessage(t('reglages.erreur'))
    },
    onSuccess: () => {
      setMessage(null)
      void clientRequetes.invalidateQueries({ queryKey: ['profil_rappels'] })
    },
  })

  const demanderExport = async () => {
    if (anonyme || !utilisateurId) {
      router.push(versCompte('donnees'))
      return
    }
    const { error } = await supabase
      .from('demandes_export')
      .insert({ utilisateur_id: utilisateurId, email: session?.user.email ?? null })
    setMessage(error ? t('reglages.erreur') : t('reglages.voix.exportEnvoye'))
  }

  const supprimerCompte = () => {
    Alert.alert(t('reglages.voix.supprimerTitre'), t('reglages.voix.supprimerTexte'), [
      { text: t('reglages.voix.supprimerAnnuler'), style: 'cancel' },
      {
        text: t('reglages.voix.supprimerConfirmer'),
        style: 'destructive',
        onPress: () => void executerSuppression(),
      },
    ])
  }

  const executerSuppression = async () => {
    setSuppression(true)
    try {
      const { error } = await supabase.rpc('demander_suppression_compte')
      if (error) throw new Error(error.message)
      // The server removes rows and audio; the phone forgets everything it held.
      for (const entree of file.lire()) {
        if (entree.chemin) await file.annuler(entree.id).catch(() => undefined)
      }
      await supabase.auth.signOut()
      await AsyncStorage.clear()
      clientRequetes.clear()
      reessayer()
      router.replace('/accueil/bienvenue')
    } catch (erreur) {
      console.warn('suppression: échec', erreur)
      setMessage(t('reglages.voix.supprimerErreur'))
    } finally {
      setSuppression(false)
    }
  }

  const ligne = (
    libelle: string,
    detail: string | null,
    droite: React.ReactNode,
    { premiere = false, couleur, icone }: OptionsLigne = {},
  ) => (
    <View
      style={[
        styles.ligne,
        !premiere && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.bordure },
      ]}
    >
      {icone ? <Tuile {...icone} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.libelle, { color: couleur ?? theme.texte }]}>{libelle}</Text>
        {detail ? (
          <Text style={[styles.detail, { color: theme.texteSecondaire }]}>{detail}</Text>
        ) : null}
      </View>
      {droite}
    </View>
  )

  // VoiceOver reads the row's own label, never the column's name.
  const interrupteur = (cle: keyof Profil, valeur: boolean, libelle: string) => (
    <Switch
      value={valeur}
      onValueChange={(v) => modifier.mutate({ [cle]: v })}
      trackColor={{ true: theme.lien }}
      accessibilityLabel={libelle}
    />
  )

  const lien = (libelle: string, onPress: () => void, chargement = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={chargement}
      hitSlop={8}
      style={({ pressed }) => [pressed && styles.presse]}
    >
      <Text style={[styles.lien, { color: theme.lien }]}>{libelle}</Text>
    </Pressable>
  )

  const chevron = (couleur?: string) => (
    <Icone
      sf="chevron.right"
      material="chevron-right"
      taille={16}
      couleur={couleur ?? theme.texteTertiaire}
    />
  )

  const p = profil.data

  return (
    <View style={[styles.racine, { backgroundColor: theme.fond }]}>
      <Animated.ScrollView
        onScroll={surDefilement}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.s, paddingBottom: insets.bottom + espaces.xxl },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('commun.retour')}
          onPress={() => router.back()}
          hitSlop={12}
          style={[styles.retour, { backgroundColor: theme.carte }]}
        >
          <Icone sf="chevron.left" material="chevron-left" taille={18} couleur={theme.texte} />
        </Pressable>
        <Text style={[styles.titre, { color: theme.texte }]}>{t('reglages.titre')}</Text>

        <View style={styles.section}>
          <Text style={[styles.etiquette, { color: theme.texteSecondaire }]}>
            {t('reglages.voix.titre')}
          </Text>
          <Carte style={styles.liste}>
            <View style={[styles.ligne, { alignItems: 'flex-start' }]}>
              <Tuile {...ICONES.voix} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.libelle, { color: theme.texte }]}>
                  {t('reglages.voix.sousTitre')}
                </Text>
                <Text style={[styles.detail, { color: theme.texteSecondaire }]}>
                  {t(arene ? 'reglages.voix.texte' : 'reglages.voix.texteSansArene')}
                </Text>
              </View>
            </View>
            {arene || quartier
              ? ligne(
                  t(arene ? 'reglages.voix.publierPrenom' : 'reglages.voix.montrerPrenom'),
                  // Without the Arena, the row below already says what the city shows.
                  arene ? t('reglages.voix.publierPrenomDetail') : null,
                  p
                    ? interrupteur(
                        'publier_sous_prenom',
                        p.publier_sous_prenom,
                        t(arene ? 'reglages.voix.publierPrenom' : 'reglages.voix.montrerPrenom'),
                      )
                    : null,
                  { icone: ICONES.prenom },
                )
              : null}
            {quartier
              ? ligne(
                  t('reglages.voix.ville'),
                  p?.publier_sous_prenom
                    ? t('reglages.voix.villeDetailPrenom')
                    : t('reglages.voix.villeDetailAdresse'),
                  p
                    ? interrupteur('visible_en_ville', p.visible_en_ville, t('reglages.voix.ville'))
                    : null,
                  { icone: ICONES.ville },
                )
              : null}
            {/* The people the person blocked, each with the way back. No block, no row. */}
            {quartier && blocages.data && blocages.data.length > 0 ? (
              <View
                style={[
                  styles.ligne,
                  styles.colonne,
                  { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.bordure },
                ]}
              >
                <Text style={[styles.libelle, { color: theme.texte }]}>
                  {t('reglages.voix.bloques')}
                </Text>
                {blocages.data.map((b) => (
                  <View key={b.id} style={styles.bloque}>
                    <Text
                      style={[styles.detail, styles.bloqueNom, { color: theme.texteSecondaire }]}
                      numberOfLines={1}
                    >
                      {nomBloque(b)}
                    </Text>
                    {lien(
                      t('reglages.voix.debloquer'),
                      () => confirmerDeblocage(b),
                      deblocage.isPending && deblocage.variables === b.id,
                    )}
                  </View>
                ))}
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => void demanderExport()}
              style={({ pressed }) => [pressed && styles.presse]}
            >
              {ligne(t('reglages.voix.export'), null, chevron(), { icone: ICONES.export })}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={supprimerCompte}
              disabled={suppression}
              style={({ pressed }) => [pressed && styles.presse]}
            >
              {ligne(t('reglages.voix.supprimer'), null, chevron(couleurs.rouge), {
                couleur: couleurs.rouge,
                icone: ICONES.supprimer,
              })}
            </Pressable>
          </Carte>
        </View>

        <View style={styles.section}>
          <Text style={[styles.etiquette, { color: theme.texteSecondaire }]}>
            {t('reglages.rituel.titre')}
          </Text>
          <Carte style={styles.liste}>
            {ligne(
              t('reglages.rituel.rappel'),
              p ? t('reglages.rituel.rappelHeure', { heure: heureCourte(p.heure_rappel) }) : null,
              p ? (
                <View style={styles.ligneCourte}>
                  {lien(t('reglages.rituel.modifier'), () =>
                    setHeureSaisie(heureSaisie === null ? p.heure_rappel.slice(0, 5) : null),
                  )}
                  {interrupteur('notif_rappel', p.notif_rappel, t('reglages.rituel.rappel'))}
                </View>
              ) : null,
              { premiere: true, icone: ICONES.rappel },
            )}
            {heureSaisie !== null ? (
              <View
                style={[
                  styles.ligne,
                  { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.bordure },
                ]}
              >
                <TextInput
                  accessibilityLabel={t('reglages.rituel.heure')}
                  value={heureSaisie}
                  onChangeText={setHeureSaisie}
                  keyboardType="numbers-and-punctuation"
                  placeholder="21:30"
                  placeholderTextColor={theme.texteTertiaire}
                  style={[
                    typographie.corps,
                    styles.champHeure,
                    { color: theme.texte, borderColor: theme.bordure },
                  ]}
                />
                <Bouton
                  libelle={t('reglages.rituel.enregistrerHeure')}
                  variante="secondaire"
                  desactive={!/^([01]\d|2[0-3]):[0-5]\d$/.test(heureSaisie)}
                  onPress={() => {
                    modifier.mutate({ heure_rappel: heureSaisie })
                    setHeureSaisie(null)
                  }}
                />
              </View>
            ) : null}
            {ligne(
              t('reglages.rituel.serie'),
              t('reglages.rituel.serieDetail'),
              p ? interrupteur('notif_serie', p.notif_serie, t('reglages.rituel.serie')) : null,
              { icone: ICONES.serie },
            )}
            {arene || duels
              ? ligne(
                  t(arene ? 'reglages.rituel.social' : 'reglages.rituel.socialSansArene'),
                  t(
                    arene
                      ? 'reglages.rituel.socialDetail'
                      : 'reglages.rituel.socialDetailSansArene',
                  ),
                  p
                    ? interrupteur(
                        'notif_social',
                        p.notif_social,
                        t(arene ? 'reglages.rituel.social' : 'reglages.rituel.socialSansArene'),
                      )
                    : null,
                  { icone: ICONES.social },
                )
              : null}
            {ligne(
              t('reglages.rituel.annonces'),
              t('reglages.rituel.annoncesDetail'),
              p
                ? interrupteur('notif_annonces', p.notif_annonces, t('reglages.rituel.annonces'))
                : null,
              { icone: ICONES.annonces },
            )}
            {ligne(
              t('serie.proteger'),
              serie.data
                ? serie.data.recuperation.restantes === 0
                  ? t('serie.detailAucune')
                  : serie.data.recuperation.restantes === 1
                    ? t('serie.detail', { restantes: 1 })
                    : t('serie.detailPlusieurs', { restantes: serie.data.recuperation.restantes })
                : null,
              serie.data?.recuperation.jour_a_couvrir
                ? lien(t('serie.activer'), () => recuperation.mutate(), recuperation.isPending)
                : null,
              { icone: ICONES.proteger },
            )}
            {serie.data && !serie.data.recuperation.jour_a_couvrir ? (
              // Someone who never had a streak has nothing to recover and reads nothing here.
              serie.data.recuperation.jour_reparable && serie.data.recuperation.restantes === 0 ? (
                <Text style={[styles.detail, styles.sousLigne, { color: theme.texteTertiaire }]}>
                  {t('serie.quotaUtilise', {
                    record: tNombre(serie.data.record, 'serie.recordUn', 'serie.record'),
                  })}
                </Text>
              ) : serie.data.courante > 0 || serie.data.record > 0 ? (
                <Text style={[styles.detail, styles.sousLigne, { color: theme.texteTertiaire }]}>
                  {serie.data.courante > 0
                    ? t('serie.rienACouvrir')
                    : t('serie.tropTard', {
                        record: tNombre(serie.data.record, 'serie.recordUn', 'serie.record'),
                      })}
                </Text>
              ) : null
            ) : null}
          </Carte>
        </View>

        <View style={styles.section}>
          <Text style={[styles.etiquette, { color: theme.texteSecondaire }]}>
            {t('reglages.confort.titre')}
          </Text>
          <Carte style={styles.liste}>
            <View
              style={[styles.ligne, { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}
            >
              <View style={styles.ligneTete}>
                <Tuile {...ICONES.nuit} />
                <Text style={[styles.libelle, { color: theme.texte }]}>
                  {t('reglages.confort.modeNuit')}
                </Text>
              </View>
              <View style={[styles.segments, { backgroundColor: theme.carteDouce }]}>
                {MODES.map((option) => {
                  const actif = option.valeur === mode
                  return (
                    <Pressable
                      key={option.valeur}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: actif }}
                      onPress={() => definirMode(option.valeur)}
                      style={[
                        styles.segment,
                        actif && {
                          backgroundColor: theme.sombre ? theme.carte : couleurs.bleuNuit,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentTexte,
                          { color: actif ? couleurs.blanc : theme.texteSecondaire },
                        ]}
                      >
                        {option.libelle}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </View>
            {ligne(
              t('reglages.confort.animations'),
              mouvementReduit
                ? t('reglages.confort.animationsDetail')
                : t('moi.reduireAnimationsSysteme'),
              <Switch
                value={animationsReduites || mouvementReduit}
                disabled={mouvementReduit}
                onValueChange={definirAnimationsReduites}
                trackColor={{ true: theme.lien }}
                accessibilityLabel={t('reglages.confort.animations')}
              />,
              { icone: ICONES.animations },
            )}
          </Carte>
        </View>

        <Carte style={styles.liste}>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`${BASE_WEB}/confidentialite`)}
            style={({ pressed }) => [pressed && styles.presse]}
          >
            {ligne(t('reglages.legal.confidentialite'), null, chevron(), {
              premiere: true,
              icone: ICONES.confidentialite,
            })}
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`${BASE_WEB}/conditions`)}
            style={({ pressed }) => [pressed && styles.presse]}
          >
            {ligne(t('reglages.legal.conditions'), null, chevron(), { icone: ICONES.conditions })}
          </Pressable>
        </Carte>

        {message ? (
          <Text style={[typographie.petit, styles.message, { color: theme.texteSecondaire }]}>
            {message}
          </Text>
        ) : null}
      </Animated.ScrollView>
      <VerreStatut defilement={defilement} />
    </View>
  )
}

type Signe = { sf: NomSF; material: NomMaterial; fond: string; encre?: string }
type OptionsLigne = { premiere?: boolean; couleur?: string; icone?: Signe }

/** Every row has its sign in a tile of its colour, the way the phone's own settings read. */
const ICONES = {
  voix: { sf: 'waveform', material: 'graphic-eq', fond: couleurs.bleuNuit, encre: couleurs.or },
  prenom: { sf: 'person.crop.circle.fill', material: 'account-circle', fond: couleurs.bleu },
  ville: { sf: 'building.2.fill', material: 'location-city', fond: couleurs.vert },
  export: { sf: 'square.and.arrow.down', material: 'file-download', fond: couleurs.bleu },
  supprimer: { sf: 'trash.fill', material: 'delete', fond: couleurs.rouge },
  rappel: { sf: 'bell.fill', material: 'notifications', fond: couleurs.orange },
  serie: { sf: 'flame.fill', material: 'local-fire-department', fond: couleurs.rouge },
  social: { sf: 'person.2.fill', material: 'people', fond: couleurs.bleu },
  annonces: {
    sf: 'megaphone.fill',
    material: 'campaign',
    fond: couleurs.or,
    encre: couleurs.bleuNuit,
  },
  proteger: { sf: 'shield.fill', material: 'shield', fond: couleurs.vert },
  nuit: { sf: 'moon.fill', material: 'dark-mode', fond: couleurs.bleuNuit },
  animations: {
    sf: 'sparkles',
    material: 'auto-awesome',
    fond: couleurs.or,
    encre: couleurs.bleuNuit,
  },
  confidentialite: { sf: 'hand.raised.fill', material: 'pan-tool', fond: couleurs.bleu },
  conditions: { sf: 'doc.text.fill', material: 'description', fond: couleurs.encre2 },
} as const satisfies Record<string, Signe>

function Tuile({ sf, material, fond, encre = couleurs.blanc }: Signe) {
  return (
    <View style={[styles.tuile, { backgroundColor: fond }]}>
      <Icone sf={sf} material={material} taille={16} couleur={encre} />
    </View>
  )
}

// The public pages are served by the same host as the duel links.
const BASE_WEB = process.env.EXPO_PUBLIC_LIEN_DUEL ?? 'https://app.liebeneloquence.com'

const styles = StyleSheet.create({
  racine: { flex: 1 },
  tuile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ligneTete: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  contenu: { paddingHorizontal: espaces.xl, gap: espaces.l },
  presse: { opacity: 0.8 },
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
  section: { gap: 10 },
  etiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  liste: { paddingVertical: 6, paddingHorizontal: espaces.l },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: espaces.s, paddingVertical: 15 },
  libelle: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  detail: { fontFamily: polices.medium, fontSize: 12.5, lineHeight: 18 },
  lien: { fontFamily: polices.bold, fontSize: 13, lineHeight: 18 },
  segments: { flexDirection: 'row', padding: 3, borderRadius: rayons.pilule },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: espaces.xs,
    borderRadius: rayons.pilule,
  },
  segmentTexte: { fontFamily: polices.bold, fontSize: 13, lineHeight: 18 },
  message: { textAlign: 'center' },
  ligneCourte: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  champHeure: {
    flex: 1,
    borderWidth: 1,
    borderRadius: rayons.s,
    paddingHorizontal: espaces.s,
    paddingVertical: espaces.xs,
  },
  sousLigne: { paddingBottom: espaces.m, paddingLeft: 30 + espaces.s },
  colonne: { flexDirection: 'column', alignItems: 'stretch', gap: espaces.xs },
  bloque: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  bloqueNom: { flex: 1, fontSize: 14 },
})
