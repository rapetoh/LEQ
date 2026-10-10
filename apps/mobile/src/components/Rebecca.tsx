import { useState } from 'react'
import {
  Image,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { t } from '@/i18n/fr'
import { couleurs } from '@/theme/tokens'

// Rebecca's face and stage, taken from her own site (liebeneloquence.com): the portrait for every
// place the app speaks of her, the Pont du Gard photo for her page. A letter « R » stood in for
// her face until 2026-10-10.

export const PORTRAIT_REBECCA = require('../../assets/rebecca/portrait.jpg')
export const SCENE_REBECCA = require('../../assets/rebecca/scene.jpg')

/** Her portrait in a gold ring, the mockup's B1 treatment. */
export function PortraitRebecca({
  taille = 56,
  style,
}: {
  taille?: number
  style?: StyleProp<ViewStyle>
}) {
  const anneau = Math.max(2, Math.round(taille / 22))
  return (
    <View
      style={[
        styles.anneau,
        { width: taille, height: taille, borderRadius: taille / 2, borderWidth: anneau },
        style,
      ]}
    >
      <Image
        source={PORTRAIT_REBECCA}
        accessibilityRole="image"
        accessibilityLabel={t('rebecca.portrait')}
        style={{ width: '100%', height: '100%', borderRadius: taille / 2 }}
        resizeMode="cover"
      />
    </View>
  )
}

/**
 * A veil over a photo, clear at the top and deep bleu nuit at the bottom, so white text set on
 * the photo stays readable whatever the picture holds.
 */
export function Voile({
  rayon = 0,
  depart = 0.25,
  opaciteBas = 0.92,
  id,
}: {
  rayon?: number
  depart?: number
  opaciteBas?: number
  id: string
}) {
  const [taille, setTaille] = useState<{ l: number; h: number } | null>(null)
  const surLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    if (!taille || taille.l !== width || taille.h !== height) setTaille({ l: width, h: height })
  }
  return (
    <View style={StyleSheet.absoluteFill} onLayout={surLayout} pointerEvents="none">
      {taille ? (
        <Svg width={taille.l} height={taille.h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={couleurs.bleuNuit} stopOpacity={0.15} />
              <Stop offset={String(depart)} stopColor={couleurs.bleuNuit} stopOpacity={0.05} />
              <Stop offset="1" stopColor={couleurs.bleuNuit} stopOpacity={opaciteBas} />
            </LinearGradient>
          </Defs>
          <Rect width={taille.l} height={taille.h} rx={rayon} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  anneau: { borderColor: couleurs.or, overflow: 'hidden', backgroundColor: couleurs.bleuDoux },
})
