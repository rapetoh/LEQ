import { Image, StyleSheet } from 'react-native'

// Rétor's face, cut from his picture in the city's tribunal (the Arena's door shows all of it):
// the same character on the debate's setup, its debrief and the Arena, never a drawn icon.

const PORTRAIT_RETOR = require('../../assets/arene/retor-portrait.jpg')

export function PortraitRetor({ taille = 48 }: { taille?: number }) {
  return (
    <Image
      source={PORTRAIT_RETOR}
      accessibilityIgnoresInvertColors
      style={[styles.portrait, { width: taille, height: taille, borderRadius: taille / 2 }]}
    />
  )
}

const styles = StyleSheet.create({
  portrait: { overflow: 'hidden' },
})
