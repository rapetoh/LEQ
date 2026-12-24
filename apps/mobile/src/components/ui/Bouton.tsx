import { useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

import { useFondSombre } from '@/theme/FondSombre'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, rayons, typographie } from '@/theme/tokens'

// The button shapes of the mockup, which draws every tall button as a rounded rectangle of
// radius 18 and never as a pill: the orange action with its glow, the bleu nuit one, the white
// one with a hairline, the outline, the plain text, and the gold one of the celebration. Labels
// are verbs. A mark (Apple, Google) sits left of the label when the button carries one.

export type VarianteBouton = 'principal' | 'secondaire' | 'texte' | 'blanc' | 'or' | 'nuit'

type Props = {
  libelle: string
  onPress: () => void
  variante?: VarianteBouton
  /** On a bleu nuit ground the outline and text turn white. Read from the ground when omitted. */
  surFondSombre?: boolean
  desactive?: boolean
  chargement?: boolean
  accessibilityHint?: string
  /** A mark left of the label: the Apple logo, the Google « G ». */
  icone?: ReactNode
  /** A raised key that sinks when pressed, for the button that starts a challenge or a game. */
  relief?: boolean
  style?: StyleProp<ViewStyle>
}

// A label stays on one line: a long one shrinks a little (to four fifths) rather than wrapping
// inside a 56 point button, as the mockup never shows a two-line button. The shrink is measured
// here, not left to iOS: its own fitting (`adjustsFontSizeToFit`) drew « Commencer le débat » at
// a third of its size in the Arène on 2026-12-24 and never grew it back.
export function Bouton({
  libelle,
  onPress,
  variante = 'principal',
  surFondSombre,
  desactive = false,
  chargement = false,
  accessibilityHint,
  icone,
  relief = false,
  style,
}: Props) {
  const theme = useTheme()
  const fondSombre = useFondSombre()
  const sombre = surFondSombre ?? fondSombre
  const inactif = desactive || chargement
  // A filled button that cannot be pressed yet turns neutral instead of a faded orange, which
  // reads as brown on bleu nuit and as a stain on the light ground. Loading keeps its colour.
  const eteint = desactive && !chargement && (variante === 'principal' || variante === 'or')

  const couleurTexte = eteint
    ? theme.texteTertiaire
    : variante === 'principal'
      ? theme.accentTexte
      : variante === 'blanc' || variante === 'or'
        ? couleurs.bleuNuit
        : variante === 'nuit'
          ? couleurs.blanc
          : sombre
            ? theme.heroTexte
            : variante === 'texte'
              ? theme.lien
              : theme.texte

  const styleVariante: ViewStyle = eteint
    ? { backgroundColor: sombre ? couleurs.voile : theme.carteDouce }
    : variante === 'principal'
      ? { backgroundColor: couleurs.orange, ...styles.lueur }
      : variante === 'nuit'
        ? { backgroundColor: couleurs.bleuNuit }
        : variante === 'blanc'
          ? {
              backgroundColor: couleurs.blanc,
              borderWidth: 1.5,
              borderColor: sombre ? couleurs.blanc : theme.bordure,
            }
          : variante === 'or'
            ? { backgroundColor: couleurs.or }
            : variante === 'secondaire'
              ? {
                  backgroundColor: 'transparent',
                  borderWidth: 1.5,
                  borderColor: sombre ? theme.heroBordure : theme.bordure,
                }
              : { backgroundColor: 'transparent', minHeight: 44 }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: inactif, busy: chargement }}
      {...(accessibilityHint ? { accessibilityHint } : {})}
      disabled={inactif}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styleVariante,
        relief && variante === 'principal' && !eteint && styles.relief,
        pressed && (relief && variante === 'principal' ? styles.reliefPresse : styles.presse),
        inactif && !eteint && styles.inactif,
        style,
      ]}
    >
      {chargement ? (
        <ActivityIndicator color={couleurTexte} />
      ) : icone ? (
        <View style={styles.avecIcone}>
          {icone}
          <Text
            style={[typographie.bouton, styles.libelleIcone, { color: couleurTexte }]}
            numberOfLines={1}
          >
            {libelle}
          </Text>
        </View>
      ) : (
        <Libelle texte={libelle} couleur={couleurTexte} />
      )}
    </Pressable>
  )
}

/** The smallest a label may get, against its full size. */
const ECHELLE_MIN = 0.8

/**
 * The label on one line: drawn at full size when it fits, otherwise shrunk just enough, never
 * under four fifths. Its full width is read from a copy nobody sees, laid out in a wide box.
 */
function Libelle({ texte, couleur }: { texte: string; couleur: string }) {
  const [place, setPlace] = useState(0)
  const [plein, setPlein] = useState(0)
  const echelle = place > 0 && plein > place ? Math.max(ECHELLE_MIN, place / plein) : 1
  return (
    <View style={styles.libelle} onLayout={(e) => setPlace(e.nativeEvent.layout.width)}>
      <Text
        style={[
          typographie.bouton,
          { color: couleur },
          echelle < 1 && {
            fontSize: typographie.bouton.fontSize * echelle,
            lineHeight: typographie.bouton.lineHeight * echelle,
          },
        ]}
        numberOfLines={1}
      >
        {texte}
      </Text>
      <View
        style={styles.mesure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Text
          style={[typographie.bouton, styles.mesureTexte]}
          onLayout={(e) => setPlein(e.nativeEvent.layout.width)}
        >
          {texte}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    paddingHorizontal: espaces.xl,
    paddingVertical: espaces.s,
    borderRadius: rayons.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avecIcone: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  libelleIcone: { flexShrink: 1 },
  // The label's box spans the button, so its width is the room the label has.
  libelle: { alignSelf: 'stretch', alignItems: 'center' },
  mesure: { position: 'absolute', top: 0, left: 0, width: 2000, opacity: 0 },
  mesureTexte: { alignSelf: 'flex-start' },
  // The mockup's orange glow: 0 10px 24px at 30 percent.
  lueur: Platform.select({
    ios: {
      shadowColor: couleurs.orange,
      shadowOpacity: 0.3,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 10 },
    },
    android: { elevation: 6 },
    default: {},
  }) as ViewStyle,
  presse: { opacity: 0.85 },
  relief: { borderBottomWidth: 5, borderBottomColor: '#c24300', shadowOpacity: 0, elevation: 0 },
  reliefPresse: { borderBottomWidth: 2, transform: [{ translateY: 3 }] },
  inactif: { opacity: 0.5 },
})
