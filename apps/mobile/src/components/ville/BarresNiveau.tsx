import { RANGS, type Rang } from '@leq/domaine'
import { StyleSheet, View } from 'react-native'

// The mark of a difficulty: four bars rising, lit up to its level, like a signal. On the scene's
// ladder and under the verdict of its result.

export function BarresNiveau({ rang, couleur }: { rang: Rang; couleur: string }) {
  return (
    <View style={styles.barres} accessible={false}>
      {RANGS.map((b) => (
        <View
          key={b}
          style={[
            styles.barre,
            { height: 4 + b * 3, backgroundColor: couleur, opacity: b <= rang ? 1 : 0.22 },
          ]}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  barres: { height: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barre: { width: 4, borderRadius: 1.5 },
})
