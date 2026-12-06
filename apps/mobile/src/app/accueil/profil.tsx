import type { Mesures } from '@leq/domaine'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bulle } from '@/components/Bulle'
import { Bouton } from '@/components/ui/Bouton'
import { Halo } from '@/components/ui/Halo'
import { Icone } from '@/components/ui/Icone'
import { Titre } from '@/components/ui/Titre'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { lireProfilLocal } from '@/services/profilLocal'
import { vibrerSucces } from '@/services/vibrations'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// A6 · Ton profil, le cadeau. The first thing LEQ gives back, so it is shown as one: on the night
// of the onboarding, the pace counted up in large, placed on a line beside the comfortable zone,
// then the fillers and the silences with what each one means. Counts and measures, never a note
// on the voice, no archetype title until they are decided (docs/STRINGS.md).

/** The comfortable pace the profile names (profil.debitZone), and the ends of its line. */
const ZONE = { min: 130, max: 150 }
const ECHELLE = { min: 70, max: 210 }

function motLePlusFrequent(mesures: Mesures): { mot: string; fois: number } | null {
  const entrees = Object.entries(mesures.mots_bequilles.par_type)
  if (entrees.length === 0) return null
  const [mot, fois] = entrees.sort((a, b) => b[1] - a[1])[0] as [string, number]
  return { mot, fois }
}

function formaterDuree(secondes: number): string {
  const s = Math.round(secondes)
  return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`
}

/** Where a pace sits on the line, from 0 to 1. */
function position(mpm: number): number {
  return Math.max(0, Math.min(1, (mpm - ECHELLE.min) / (ECHELLE.max - ECHELLE.min)))
}

export default function Profil() {
  const theme = useTheme()
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const reduites = useAnimationsReduites()
  const [mesures, setMesures] = useState<Mesures | null>(null)

  useEffect(() => {
    void lireProfilLocal().then((profil) => {
      setMesures(profil?.mesures ?? null)
      if (profil) vibrerSucces()
    })
  }, [])

  const entree = (n: number) =>
    reduites ? {} : { entering: FadeInDown.delay(120 + n * 110).duration(520) }
  const frequent = mesures ? motLePlusFrequent(mesures) : null
  const debit =
    mesures?.debit.mots_par_minute == null ? null : Math.round(mesures.debit.mots_par_minute)

  return (
    <ScrollView
      style={{ backgroundColor: theme.hero }}
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.l, paddingBottom: insets.bottom + espaces.l },
      ]}
    >
      <Animated.View {...entree(0)} style={styles.tete}>
        <View style={styles.bulle}>
          <Halo couleur={couleurs.or} intensite={0.22} />
          <Bulle taille="petite" visage="sourit" />
        </View>
        <Text style={[typographie.etiquette, styles.surtitre, { color: theme.voix }]}>
          {t('profil.surtitre')}
        </Text>
        <Titre niveau="hero" surFondSombre centre>
          {t('profil.titre')}
        </Titre>
      </Animated.View>

      {mesures ? (
        <>
          <Animated.View
            {...entree(1)}
            style={[styles.carteDebit, { backgroundColor: theme.heroCarte }]}
          >
            <View style={[styles.puce, { borderColor: theme.heroBordure }]}>
              <Icone sf="clock.fill" material="schedule" taille={13} couleur={theme.voix} />
              <Text style={[styles.puceTexte, { color: theme.heroTexteSecondaire }]}>
                {formaterDuree(mesures.duree_parole_s)} {t('profil.duree')}
              </Text>
            </View>
            <View style={styles.debit}>
              <Compteur valeur={debit} />
              <Text style={[typographie.corpsFort, styles.unite, { color: theme.heroTexte }]}>
                {t('profil.debit')}
              </Text>
            </View>
            {debit !== null ? <Jauge mpm={debit} /> : null}
            <Text style={[typographie.petit, { color: theme.heroTexteSecondaire }]}>
              {t('profil.debitZone')}
            </Text>
          </Animated.View>

          <Animated.View
            {...entree(2)}
            style={[styles.liste, { backgroundColor: theme.heroCarte }]}
          >
            <Ligne
              valeur={String(mesures.mots_bequilles.total)}
              titre={t('profil.bequilles')}
              detail={
                frequent
                  ? t('profil.bequillesDetail', { mot: frequent.mot, fois: frequent.fois })
                  : t('profil.bequillesAucun')
              }
            />
            <View style={[styles.separateur, { backgroundColor: theme.heroBordure }]} />
            <Ligne
              valeur={String(mesures.silences.total)}
              titre={`${t('profil.silences')} · ${t('profil.silencesTenus', {
                tenus: mesures.silences.tenus,
              })}`}
              detail={t('profil.silencesDetail')}
            />
          </Animated.View>
        </>
      ) : null}

      <Animated.View {...entree(3)} style={styles.actions}>
        <Bouton
          libelle={t('profil.garder')}
          relief
          onPress={() => router.push('/accueil/compte')}
        />
      </Animated.View>
    </ScrollView>
  )
}

/** The pace, counted up from zero as the card arrives. */
function Compteur({ valeur }: { valeur: number | null }) {
  const theme = useTheme()
  const reduites = useAnimationsReduites()
  const minuteries = useMinuteries()
  const [avance, setAvance] = useState(0)
  useEffect(() => {
    if (reduites || valeur === null) return
    const debut = Date.now()
    const duree = 1100
    const arreter = minuteries.chaque(32, () => {
      const p = Math.min(1, (Date.now() - debut) / duree)
      setAvance(p)
      if (p >= 1) arreter()
    })
    return arreter
  }, [valeur, reduites, minuteries])
  const affiche =
    valeur === null ? null : reduites ? valeur : Math.round(valeur * (1 - Math.pow(1 - avance, 3)))
  return (
    <Text
      style={[styles.chiffre, { color: theme.heroTexte }]}
      accessibilityLabel={valeur === null ? '·' : String(valeur)}
    >
      {affiche === null ? '·' : affiche}
    </Text>
  )
}

/** The pace on a line from slow to fast, the comfortable zone lit in green. */
function Jauge({ mpm }: { mpm: number }) {
  const theme = useTheme()
  const debutZone = position(ZONE.min)
  const finZone = position(ZONE.max)
  return (
    <View style={styles.jauge} accessible={false}>
      <View style={[styles.piste, { backgroundColor: theme.hero }]}>
        <View
          style={[
            styles.zone,
            {
              left: `${debutZone * 100}%`,
              width: `${(finZone - debutZone) * 100}%`,
              backgroundColor: theme.succes,
            },
          ]}
        />
      </View>
      <View
        style={[
          styles.repere,
          { left: `${position(mpm) * 100}%`, backgroundColor: theme.voix, borderColor: theme.hero },
        ]}
      />
      <View style={styles.bornes}>
        <Text
          style={[styles.borne, { left: `${debutZone * 100}%`, color: theme.heroTexteSecondaire }]}
        >
          {ZONE.min}
        </Text>
        <Text
          style={[styles.borne, { left: `${finZone * 100}%`, color: theme.heroTexteSecondaire }]}
        >
          {ZONE.max}
        </Text>
      </View>
    </View>
  )
}

function Ligne({ valeur, titre, detail }: { valeur: string; titre: string; detail: string }) {
  const theme = useTheme()
  return (
    <View style={styles.ligne}>
      <Text style={[styles.ligneValeur, { color: theme.voix }]}>{valeur}</Text>
      <View style={styles.ligneTextes}>
        <Text style={[typographie.corpsFort, { color: theme.heroTexte }]}>{titre}</Text>
        <Text style={[typographie.petit, { color: theme.heroTexteSecondaire }]}>{detail}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.l },
  tete: { alignItems: 'center', gap: espaces.xs },
  bulle: { width: 130, height: 84, alignItems: 'center', justifyContent: 'center' },
  surtitre: { textTransform: 'uppercase', letterSpacing: 1.2 },
  carteDebit: { borderRadius: 28, padding: espaces.xl, gap: espaces.xs },
  puce: {
    alignSelf: 'flex-start',
    marginBottom: espaces.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    borderWidth: StyleSheet.hairlineWidth,
  },
  puceTexte: { fontFamily: polices.bold, fontSize: 12, lineHeight: 16 },
  chiffre: {
    fontFamily: polices.extraBold,
    fontSize: 64,
    lineHeight: 70,
    letterSpacing: -2.2,
    fontVariant: ['tabular-nums'],
  },
  debit: { flexDirection: 'row', alignItems: 'baseline', gap: espaces.s, flexWrap: 'wrap' },
  unite: { flexShrink: 1 },
  jauge: { height: 36, justifyContent: 'center', marginTop: -espaces.xs, marginBottom: espaces.s },
  piste: { height: 8, borderRadius: 4, overflow: 'hidden' },
  zone: { position: 'absolute', top: 0, bottom: 0, opacity: 0.85 },
  repere: {
    position: 'absolute',
    top: 10,
    width: 20,
    height: 20,
    marginLeft: -10,
    borderRadius: 10,
    borderWidth: 3,
  },
  bornes: { position: 'absolute', left: 0, right: 0, bottom: -6, height: 16 },
  borne: {
    position: 'absolute',
    width: 40,
    marginLeft: -20,
    textAlign: 'center',
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
  liste: { borderRadius: 24, paddingHorizontal: espaces.l },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: espaces.l, paddingVertical: 18 },
  ligneValeur: {
    minWidth: 44,
    fontFamily: polices.extraBold,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  ligneTextes: { flex: 1, gap: 2 },
  separateur: { height: StyleSheet.hairlineWidth },
  actions: { marginTop: 'auto', paddingTop: espaces.s },
})
