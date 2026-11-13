// What a past play's silent steps got wrong, with the right answer and why (« À revoir »): the
// card answered too late and the reply that worked, the passage as it should have stayed, the
// plan in its order. Drawn on bleu nuit, in the same shapes as the written retour above it.
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

import { t } from '@/i18n/fr'
import type { BlocRevue } from '@/services/ville/partie'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

export function RevuePartie({ blocs }: { blocs: readonly BlocRevue[] }) {
  if (blocs.length === 0) return null
  return (
    <View style={styles.revue}>
      <Text style={styles.section}>{t('ville.partie.aRevoir')}</Text>
      {blocs.map((b, i) => (
        <View key={i} style={styles.bloc}>
          {blocs.length > 1 ? <Text style={styles.consigne}>{b.consigne}</Text> : null}
          {b.elements.map((e, k) => (
            <Animated.View
              key={k}
              entering={FadeInDown.delay(80 * (k + 1)).duration(280)}
              style={styles.element}
            >
              {e.question ? <Text style={styles.question}>{e.question}</Text> : null}
              {e.reponse ? (
                <View style={styles.reponse}>
                  <Text style={styles.reponseTexte}>{e.reponse}</Text>
                </View>
              ) : null}
              {e.explication ? <Text style={styles.explication}>{e.explication}</Text> : null}
            </Animated.View>
          ))}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  revue: { gap: espaces.s, paddingTop: espaces.xs },
  section: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  bloc: { gap: 8 },
  consigne: { ...typographie.petit, color: couleurs.encre2 },
  element: {
    borderRadius: rayons.l,
    backgroundColor: couleurs.voileClair,
    padding: 14,
    gap: 8,
  },
  question: { fontFamily: polices.extraBold, fontSize: 15, lineHeight: 20, color: couleurs.blanc },
  reponse: { borderLeftWidth: 3, borderLeftColor: couleurs.vertSurNuit, paddingLeft: espaces.s },
  reponseTexte: {
    fontFamily: polices.semiBold,
    fontSize: 15,
    lineHeight: 21,
    color: couleurs.encreClair,
  },
  explication: { ...typographie.corps, fontSize: 15, lineHeight: 21, color: couleurs.encre3 },
})
