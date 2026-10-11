import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { Bulle } from '@/components/Bulle'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { genreDefi, iconeDefi, type GenreDefi } from '@/services/iconesDefi'
import type { EtapeCarte } from '@/services/parcours'
import { useContexteTheme } from '@/theme/ThemeProvider'
import { couleurs, typographie } from '@/theme/tokens'

// One step on the map, as a game draws its levels: a raised button that sinks when pressed.
// Three states read at a glance. Done is gold, with its stars for a game. The step to play now
// is the act's colour, larger, with a halo and « C'est parti » above it. What comes later is
// pale, in the tint of its kind (blue for a voice challenge, orange for a game), its icon
// visible so the road ahead says what is on it.

export const DIAMETRE_NOEUD = 66
export const DIAMETRE_COURANT = 84
const PROFONDEUR = 6

type Teinte = { face: string; socle: string; icone: string }

const VIVES: Record<GenreDefi, Teinte> = {
  voix: { face: couleurs.bleu, socle: '#0a2f6b', icone: couleurs.blanc },
  jeu: { face: couleurs.orange, socle: '#b53e00', icone: couleurs.blanc },
}
const PALES: Record<GenreDefi, Teinte> = {
  voix: { face: '#e1eaf8', socle: '#c4d3ec', icone: '#7f9cc8' },
  jeu: { face: '#fde7d8', socle: '#f2c6a8', icone: '#ee9157' },
}
const FAITE: Teinte = { face: couleurs.or, socle: '#d99b32', icone: couleurs.bleuNuit }

export function NoeudDefi({
  etape,
  ouvrable,
  onOuvrir,
}: {
  etape: EtapeCarte
  ouvrable: boolean
  onOuvrir: () => void
}) {
  const genre = genreDefi(etape.defi)
  const icone = iconeDefi(etape.defi)
  const courant = etape.statut === 'disponible'
  const fait = etape.statut === 'validee'
  const teinte = fait ? FAITE : courant ? VIVES[genre] : PALES[genre]
  const diametre = courant ? DIAMETRE_COURANT : DIAMETRE_NOEUD
  const etoiles = fait && genre === 'jeu' ? (etape.resultat?.etoiles ?? null) : null

  return (
    <View style={styles.colonne}>
      <View style={{ width: diametre, height: diametre + PROFONDEUR }}>
        {courant ? <Etiquette genre={genre} auDessus={diametre + PROFONDEUR + 6} /> : null}
        {courant ? <Halo diametre={diametre} couleur={VIVES[genre].face} /> : null}
        <Pressable
          accessibilityRole={ouvrable ? 'button' : undefined}
          accessibilityLabel={etape.defi.titre}
          accessibilityHint={t(
            fait ? 'carte.noeudFait' : courant ? 'carte.noeudCourant' : 'carte.noeudVerrouille',
          )}
          disabled={!ouvrable}
          onPress={onOuvrir}
          style={StyleSheet.absoluteFill}
        >
          {({ pressed }) => (
            <>
              <View
                style={[
                  styles.socle,
                  { width: diametre, height: diametre, borderRadius: diametre / 2 },
                  { top: PROFONDEUR, backgroundColor: teinte.socle },
                ]}
              />
              <View
                style={[
                  styles.face,
                  { width: diametre, height: diametre, borderRadius: diametre / 2 },
                  { backgroundColor: teinte.face, top: pressed ? PROFONDEUR - 1 : 0 },
                ]}
              >
                <Icone
                  sf={icone.sf}
                  material={icone.material}
                  taille={courant ? 34 : 27}
                  couleur={teinte.icone}
                />
              </View>
              {fait && genre === 'voix' ? (
                <Pastille fond={couleurs.bleuNuit} sf="checkmark" material="check" />
              ) : null}
              {!fait && !courant ? (
                <Pastille fond={couleurs.blanc} sf="lock.fill" material="lock" couleur="#9fb0c9" />
              ) : null}
            </>
          )}
        </Pressable>
        {courant ? <Bulle taille="petite" style={styles.bulle} /> : null}
      </View>
      {etoiles !== null ? <Etoiles nombre={etoiles} /> : null}
      <View style={[styles.titre, courant && styles.titreCourant]}>
        <Text
          numberOfLines={1}
          style={[
            typographie.etiquette,
            { color: fait || courant ? couleurs.bleuNuit : couleurs.encre2 },
          ]}
        >
          {etape.defi.titre}
        </Text>
      </View>
    </View>
  )
}

/** A small round badge on the node's shoulder: the check of a voice challenge, a padlock. */
function Pastille({
  fond,
  sf,
  material,
  couleur = couleurs.blanc,
}: {
  fond: string
  sf: 'checkmark' | 'lock.fill'
  material: 'check' | 'lock'
  couleur?: string
}) {
  return (
    <View style={[styles.pastille, { backgroundColor: fond }]}>
      <Icone sf={sf} material={material} taille={11} couleur={couleur} />
    </View>
  )
}

function Etoiles({ nombre }: { nombre: number }) {
  return (
    <View style={styles.etoiles} accessibilityLabel={t('carte.etoiles', { nombre })}>
      {[0, 1, 2].map((i) => (
        <Icone
          key={i}
          sf="star.fill"
          material="star"
          taille={14}
          couleur={i < nombre ? '#f5a623' : couleurs.encre3}
        />
      ))}
    </View>
  )
}

function useImmobile(): boolean {
  const { animationsReduites } = useContexteTheme()
  const systeme = useReducedMotion()
  return animationsReduites || systeme
}

/** « C'est parti », bobbing gently above the step to play now. */
function Etiquette({ genre, auDessus }: { genre: GenreDefi; auDessus: number }) {
  const immobile = useImmobile()
  const decalage = useSharedValue(0)
  useEffect(() => {
    if (immobile) return
    decalage.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 700, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    )
  }, [immobile, decalage])
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: decalage.value }] }))
  return (
    <Animated.View pointerEvents="none" style={[styles.cestParti, { bottom: auDessus }, style]}>
      <View style={styles.cestPartiBulle}>
        <Text style={[styles.cestPartiTexte, { color: VIVES[genre].face }]}>
          {t('carte.cestParti')}
        </Text>
      </View>
      <View style={styles.cestPartiPointe} />
    </Animated.View>
  )
}

/** A ring that swells and fades around the step to play now. */
function Halo({ diametre, couleur }: { diametre: number; couleur: string }) {
  const immobile = useImmobile()
  const avance = useSharedValue(0)
  useEffect(() => {
    if (immobile) return
    avance.value = withRepeat(
      withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }),
      -1,
    )
  }, [immobile, avance])
  const style = useAnimatedStyle(() => ({
    opacity: immobile ? 0.25 : 0.45 * (1 - avance.value),
    transform: [{ scale: immobile ? 1.18 : 1 + avance.value * 0.45 }],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.halo,
        { width: diametre, height: diametre, borderRadius: diametre / 2, borderColor: couleur },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  colonne: { alignItems: 'center', gap: 6 },
  socle: { position: 'absolute', left: 0 },
  face: {
    position: 'absolute',
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pastille: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: couleurs.blanc,
  },
  halo: { position: 'absolute', left: 0, top: 0, borderWidth: 6 },
  bulle: { position: 'absolute', left: DIAMETRE_COURANT + 8, top: -10 },
  etoiles: { flexDirection: 'row', gap: 2, marginTop: -2 },
  titre: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 100,
    backgroundColor: couleurs.blanc,
    maxWidth: 190,
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  titreCourant: { paddingHorizontal: 12, paddingVertical: 5 },
  cestParti: { position: 'absolute', left: -80, right: -80, alignItems: 'center' },
  cestPartiBulle: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: couleurs.blanc,
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  cestPartiTexte: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  cestPartiPointe: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: couleurs.blanc,
  },
})
