// The skills a scene trains, on its result sheet: each skill of the activity with what this play
// gave it and how far it is from its next level. A win at a new difficulty makes them grow; a
// loss, or a difficulty already won, says what makes them grow. Drawn on bleu nuit.
import type { GainCompetence } from '@leq/domaine'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'

import { Surtitre } from '@/components/ville/etapes/commun'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { t } from '@/i18n/fr'
import { couleurs, espaces, polices } from '@/theme/tokens'

export function CompetencesPartie({
  gains,
  gagnee,
  niveauSuivant,
}: {
  gains: readonly GainCompetence[]
  gagnee: boolean
  /** The difficulty to win next for them to grow, when this one was already won; else null. */
  niveauSuivant: string | null
}) {
  if (gains.length === 0) return null
  const progres = gains.some((g) => g.gain > 0)
  return (
    <Animated.View entering={FadeIn.delay(300)} style={styles.bloc}>
      <Surtitre>{t('ville.resultat.competences')}</Surtitre>
      {gains.map((g) => {
        const atteint = g.apres.niveau > g.avant.niveau
        return (
          <View key={g.competence} style={styles.ligne}>
            <View style={styles.tete}>
              <Text style={styles.nom}>{g.competence}</Text>
              {g.gain > 0 ? (
                <Text style={styles.gain}>{t('ville.resultat.gain', { n: g.gain })}</Text>
              ) : null}
              <Text style={[styles.niveau, atteint && styles.niveauAtteint]}>
                {atteint
                  ? t('ville.resultat.niveauAtteint', { n: g.apres.niveau })
                  : t('ville.resultat.niveau', { n: g.apres.niveau })}
              </Text>
            </View>
            <JaugeCroissante
              de={atteint ? 0 : g.avant.part}
              a={g.apres.part}
              couleur={atteint ? couleurs.or : couleurs.vertSurNuit}
            />
          </View>
        )
      })}
      {progres ? null : (
        <Text style={styles.aide}>
          {gagnee && niveauSuivant
            ? t('ville.resultat.competencesNiveau', { niveau: niveauSuivant })
            : gagnee
              ? t('ville.resultat.competencesMax')
              : t('ville.resultat.competencesGagner')}
        </Text>
      )}
    </Animated.View>
  )
}

/** The skill's bar, growing from where it stood to where this play takes it. */
function JaugeCroissante({ de, a, couleur }: { de: number; a: number; couleur: string }) {
  const reduites = useAnimationsReduites()
  const valeur = useSharedValue(reduites ? a : de)
  useEffect(() => {
    if (reduites) return
    valeur.set(withDelay(650, withTiming(a, { duration: 900, easing: Easing.out(Easing.cubic) })))
  }, [a, reduites, valeur])
  const largeur = useAnimatedStyle(() => ({
    width: `${Math.round(Math.max(0, Math.min(1, valeur.get())) * 100)}%`,
  }))
  return (
    <View style={styles.jauge}>
      <Animated.View style={[styles.jaugeRemplie, { backgroundColor: couleur }, largeur]} />
    </View>
  )
}

const styles = StyleSheet.create({
  jauge: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  jaugeRemplie: { height: 8, borderRadius: 4 },
  bloc: { gap: espaces.xs, paddingTop: espaces.xs },
  ligne: { gap: 6 },
  tete: { flexDirection: 'row', alignItems: 'baseline', gap: espaces.xs },
  nom: { fontFamily: polices.bold, fontSize: 15, color: couleurs.blanc },
  gain: { fontFamily: polices.extraBold, fontSize: 13, color: couleurs.vertSurNuit },
  niveau: {
    marginLeft: 'auto',
    fontFamily: polices.semiBold,
    fontSize: 13,
    color: couleurs.encre3,
  },
  niveauAtteint: { fontFamily: polices.extraBold, color: couleurs.or },
  aide: { fontFamily: polices.medium, fontSize: 14, lineHeight: 20, color: couleurs.encre2 },
})
