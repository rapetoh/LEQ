import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native'

import { Carte } from '@/components/ui/Carte'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, typographie } from '@/theme/tokens'

// A list with nothing in it yet: one plain sentence in a dashed outline. It used to carry an
// « En construction » chip, which told the person a feature was unfinished when the list was
// only empty.

type Props = {
  phrase: string
  style?: StyleProp<ViewStyle>
}

export function CarteVide({ phrase, style }: Props) {
  const theme = useTheme()
  return (
    <Carte style={[styles.carte, { borderColor: theme.bordure }, style]} teinte="transparente">
      <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>{phrase}</Text>
    </Carte>
  )
}

const styles = StyleSheet.create({
  carte: { borderWidth: 1.5, borderStyle: 'dashed', gap: espaces.xs },
})
