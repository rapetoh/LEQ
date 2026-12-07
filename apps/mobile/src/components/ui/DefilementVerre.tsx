import type { Ref } from 'react'
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'

import { VerreStatut } from '@/components/ui/VerreStatut'

// A page's scroll view when the page starts under the clock: the same props as a ScrollView,
// its ref included, with the frosted bar of the tabs coming in as soon as the page moves. `nuit`
// for a page on the night background, `rangee` when a back button floats under the clock.

type Props = ScrollViewProps & { nuit?: boolean; rangee?: boolean; ref?: Ref<ScrollView> }

export function DefilementVerre({ nuit = false, rangee = false, onScroll, ref, ...props }: Props) {
  const defilement = useSharedValue(0)
  return (
    <View style={styles.cadre}>
      <ScrollView
        ref={ref}
        scrollEventThrottle={16}
        {...props}
        onScroll={(e) => {
          defilement.set(e.nativeEvent.contentOffset.y)
          onScroll?.(e)
        }}
      />
      <VerreStatut defilement={defilement} nuit={nuit} rangee={rangee} />
    </View>
  )
}

const styles = StyleSheet.create({
  cadre: { flexGrow: 1, flexShrink: 1 },
})
