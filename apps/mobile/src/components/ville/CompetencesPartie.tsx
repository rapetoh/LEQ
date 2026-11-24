// The skills a scene trains, on its result sheet: each skill of the activity with what this play
// gave it and how far it is from its next level. A win at a new difficulty makes them grow; a
// loss, or a difficulty already won, says what makes them grow. Drawn on bleu nuit.
import type { GainCompetence } from '@leq/domaine'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

import { Jauge, Surtitre } from '@/components/ville/etapes/commun'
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
            <Jauge valeur={g.apres.part} couleur={atteint ? couleurs.or : couleurs.vertSurNuit} />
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

const styles = StyleSheet.create({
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
