import {
  QUESTIONS_ACCUEIL,
  type BlocageAccueil,
  type ContexteAccueil,
  type ObjectifAccueil,
} from '@leq/domaine'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Appui } from '@/components/ui/Appui'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { Titre } from '@/components/ui/Titre'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { type ReponsesLocales } from '@/services/accueil'
import { ecrireJson, CLES } from '@/services/stockage'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, polices, rayons, themeSombre, typographie } from '@/theme/tokens'

// A3 · Trois questions. One screen per question, answered by one touch: the answer lights up and
// the next question slides in, so three answers take three touches. The chevron goes back one
// question with the answer kept; from the first one, the system's back gesture leaves.

type Reponses = Partial<ReponsesLocales>

/** The sign of each answer, so the four read at a glance before the words. */
const SIGNES: Record<string, { sf: NomSF; material: NomMaterial }> = {
  travail: { sf: 'briefcase.fill', material: 'work' },
  etudes: { sf: 'graduationcap.fill', material: 'school' },
  public: { sf: 'music.mic', material: 'mic-external-on' },
  quotidien: { sf: 'bubble.left.and.bubble.right.fill', material: 'forum' },
  trac: { sf: 'bolt.heart.fill', material: 'favorite' },
  mots: { sf: 'questionmark.bubble.fill', material: 'contact-support' },
  regard: { sf: 'eye.fill', material: 'visibility' },
  notes: { sf: 'doc.text.fill', material: 'description' },
  stress: { sf: 'leaf.fill', material: 'spa' },
  clarte: { sf: 'list.bullet', material: 'format-list-bulleted' },
  rythme: { sf: 'metronome.fill', material: 'av-timer' },
  presence: { sf: 'person.wave.2.fill', material: 'record-voice-over' },
}

/** Long enough to see the answer light up, short enough to feel like one gesture. */
const PAUSE_MS = 380

export default function Questions() {
  const theme = useTheme()
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const reduites = useAnimationsReduites()
  const [index, setIndex] = useState(0)
  const [reponses, setReponses] = useState<Reponses>({})
  const minuteries = useMinuteries()
  const enAttente = useRef<(() => void) | null>(null)

  const question = QUESTIONS_ACCUEIL[index]
  if (!question) return null
  const choix = reponses[question.cle]

  const choisir = (option: string) => {
    enAttente.current?.()
    const suivantes = { ...reponses, [question.cle]: option } as Reponses
    setReponses(suivantes)
    enAttente.current = minuteries.apres(PAUSE_MS, () => {
      if (index + 1 < QUESTIONS_ACCUEIL.length) {
        setIndex(index + 1)
        return
      }
      void ecrireJson(CLES.reponsesAccueil, suivantes as ReponsesLocales)
      router.push('/accueil/prise')
    })
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.hero }}
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.s, paddingBottom: insets.bottom + espaces.xl },
      ]}
    >
      <View style={styles.haut}>
        {index > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('commun.retour')}
            hitSlop={12}
            onPress={() => {
              enAttente.current?.()
              setIndex(index - 1)
            }}
            style={[styles.precedent, { backgroundColor: theme.heroCarte }]}
          >
            <Icone
              sf="chevron.left"
              material="chevron-left"
              taille={16}
              couleur={theme.heroTexte}
            />
          </Pressable>
        ) : (
          <View style={styles.precedent} />
        )}
        <View style={styles.barres}>
          {QUESTIONS_ACCUEIL.map((q, i) => (
            <View key={q.cle} style={[styles.barre, { backgroundColor: theme.heroCarte }]}>
              {i <= index ? (
                <Animated.View
                  {...(reduites || i < index ? {} : { entering: FadeIn.duration(300) })}
                  style={[styles.barrePleine, { backgroundColor: theme.voix }]}
                />
              ) : null}
            </View>
          ))}
        </View>
        <View style={styles.precedent} />
      </View>

      <Animated.View
        key={question.cle}
        {...(reduites ? {} : { entering: FadeInRight.duration(320) })}
        style={styles.question}
      >
        <Text
          style={[typographie.etiquette, styles.majuscules, { color: theme.voix }]}
          accessibilityLabel={t('questions.compteur', {
            numero: index + 1,
            total: QUESTIONS_ACCUEIL.length,
          })}
        >
          {t('questions.compteur', { numero: index + 1, total: QUESTIONS_ACCUEIL.length })}
        </Text>
        <Titre niveau="ecran" surFondSombre>
          {question.question}
        </Titre>

        <View style={styles.options} accessibilityRole="radiogroup">
          {question.options.map((option) => {
            const actif = choix === option
            const libelle = (question.libelles as Record<string, string>)[option] ?? option
            const signe = SIGNES[option]
            return (
              <Appui
                key={option}
                echelle={0.98}
                vibre
                accessibilityRole="radio"
                accessibilityState={{ selected: actif }}
                onPress={() =>
                  choisir(option as ContexteAccueil & BlocageAccueil & ObjectifAccueil)
                }
                style={[
                  styles.option,
                  {
                    backgroundColor: actif ? themeSombre.voixDoux : theme.heroCarte,
                    borderColor: actif ? theme.voix : 'transparent',
                  },
                ]}
              >
                {signe ? (
                  <View
                    style={[
                      styles.signe,
                      { backgroundColor: actif ? theme.voix : themeSombre.voixDoux },
                    ]}
                  >
                    <Icone
                      sf={signe.sf}
                      material={signe.material}
                      taille={18}
                      couleur={actif ? theme.hero : theme.voix}
                    />
                  </View>
                ) : null}
                <Text style={[typographie.corpsFort, styles.libelle, { color: theme.heroTexte }]}>
                  {libelle}
                </Text>
                <View
                  style={[
                    styles.radio,
                    actif
                      ? { backgroundColor: theme.voix, borderColor: theme.voix }
                      : { borderColor: theme.heroBordure },
                  ]}
                >
                  {actif ? (
                    <Icone sf="checkmark" material="check" taille={12} couleur={theme.hero} />
                  ) : null}
                </View>
              </Appui>
            )
          })}
        </View>
      </Animated.View>

      <Text style={[typographie.petit, styles.note, { color: theme.heroTexteSecondaire }]}>
        {t('questions.note')}
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.xl },
  haut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  precedent: {
    width: 36,
    height: 36,
    borderRadius: rayons.pilule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barres: { flexDirection: 'row', gap: 6 },
  barre: { width: 44, height: 5, borderRadius: 3, overflow: 'hidden' },
  barrePleine: { flex: 1 },
  question: { gap: espaces.m },
  majuscules: { textTransform: 'uppercase', letterSpacing: 1 },
  options: { gap: 12, marginTop: espaces.s },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 17,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  signe: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libelle: { flex: 1, fontFamily: polices.bold },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { marginTop: 'auto', textAlign: 'center' },
})
