import type { JeuDe, ReponsesJeu } from '@leq/domaine'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { melanger } from '@/services/jeux'
import { vibrerErreur, vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

import { CadreJeu } from './CadreJeu'

// Le bon ordre: the pieces of a short speech, shuffled. The person taps them in the order they
// should be said. A right piece climbs into the speech being rebuilt, with its role named
// (« L'accroche »); a wrong one shakes where it is and counts a mistake.

export function BonOrdre({
  jeu,
  onFin,
  onQuitter,
}: {
  jeu: JeuDe<'bon_ordre'>
  onFin: (reponses: ReponsesJeu, dureeS: number) => void
  onQuitter: () => void
}) {
  // Shuffled until the first piece is not already first: a game that starts solved is no game.
  const [ordre] = useState(() => {
    let essai = melanger(jeu.morceaux.map((_m, i) => i))
    for (let n = 0; n < 5 && essai[0] === 0; n += 1) essai = melanger(essai)
    return essai
  })
  const [touches, setTouches] = useState<number[]>([])
  const [debut] = useState(() => Date.now())
  const fini = useRef(false)
  const minuteries = useMinuteries()

  const places = useMemo(() => {
    let place = 0
    for (const touche of touches) if (touche === place) place += 1
    return place
  }, [touches])
  const erreurs = touches.length - places

  const toucher = (index: number) => {
    if (fini.current || index < places) return
    const suivantes = [...touches, index]
    setTouches(suivantes)
    if (index === places) {
      vibrerLeger()
      if (places + 1 === jeu.morceaux.length) {
        fini.current = true
        // A beat to see the speech whole before the result.
        minuteries.apres(700, () =>
          onFin({ mecanique: 'bon_ordre', touches: suivantes }, (Date.now() - debut) / 1000),
        )
      }
    } else {
      vibrerErreur()
    }
  }

  return (
    <CadreJeu
      nom={t('jeux.noms.bon_ordre')}
      droite={
        <Text style={[styles.erreurs, erreurs > jeu.max_erreurs && { color: couleurs.orange }]}>
          {erreurs === 0
            ? t('jeux.aucuneErreur')
            : erreurs === 1
              ? t('jeux.uneErreur')
              : t('jeux.erreurs', { n: erreurs })}
        </Text>
      }
      progression={places / jeu.morceaux.length}
      onQuitter={onQuitter}
    >
      <View style={styles.contenu}>
        <Text style={styles.situation}>{jeu.situation}</Text>

        <View style={styles.discours}>
          {jeu.morceaux.slice(0, places).map((morceau, i) => (
            <Animated.View
              key={`place-${i}`}
              entering={FadeIn.duration(260)}
              layout={LinearTransition.duration(220)}
              style={styles.place}
            >
              <View style={styles.numero}>
                <Text style={styles.numeroTexte}>{i + 1}</Text>
              </View>
              <View style={styles.placeTextes}>
                <Text style={styles.role}>{morceau.role}</Text>
                <Text style={styles.texte}>{morceau.texte}</Text>
              </View>
            </Animated.View>
          ))}
          {places < jeu.morceaux.length ? (
            <Animated.View layout={LinearTransition.duration(220)} style={styles.vide}>
              {/* The role of the next piece is named: the game teaches the shape of a speech. */}
              <Text style={styles.videTexte}>{jeu.morceaux[places]?.role}</Text>
            </Animated.View>
          ) : null}
        </View>

        <View style={styles.reserve}>
          {ordre
            .filter((index) => index >= places)
            .map((index) => (
              <Morceau
                key={index}
                texte={jeu.morceaux[index]?.texte ?? ''}
                onToucher={() => toucher(index)}
                faux={touches[touches.length - 1] === index}
                compteur={touches.length}
              />
            ))}
        </View>
      </View>
    </CadreJeu>
  )
}

/** A piece still to place; it shakes when tapped out of turn. */
function Morceau({
  texte,
  onToucher,
  faux,
  compteur,
}: {
  texte: string
  onToucher: () => void
  faux: boolean
  compteur: number
}) {
  const secousse = useSharedValue(0)
  useEffect(() => {
    if (!faux) return
    secousse.set(
      withSequence(
        withTiming(8, { duration: 55 }),
        withTiming(-8, { duration: 55 }),
        withTiming(5, { duration: 55 }),
        withTiming(-5, { duration: 55 }),
        withTiming(0, { duration: 55 }),
      ),
    )
    // Each wrong tap shakes once, even twice in a row on the same piece.
  }, [faux, compteur, secousse])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: secousse.get() }] }))
  return (
    <Animated.View layout={LinearTransition.duration(220)}>
      <Animated.View style={style}>
        <Pressable
          accessibilityRole="button"
          onPress={onToucher}
          style={({ pressed }) => [
            styles.morceau,
            faux && styles.morceauFaux,
            pressed && styles.morceauPresse,
          ]}
        >
          <Text style={styles.morceauTexte}>{texte}</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  contenu: { flex: 1, paddingHorizontal: espaces.xl, paddingTop: espaces.l, gap: espaces.l },
  erreurs: { color: couleurs.encre3, fontFamily: polices.bold, fontSize: 12 },
  situation: {
    color: couleurs.blanc,
    fontFamily: polices.bold,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
  discours: { gap: espaces.xs },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    borderRadius: rayons.l,
    paddingHorizontal: espaces.m,
    paddingVertical: espaces.s,
    backgroundColor: couleurs.vertSurNuitFond,
  },
  placeTextes: { flex: 1, gap: 2 },
  numero: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: couleurs.vertJeu,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numeroTexte: { color: couleurs.blanc, fontFamily: polices.extraBold, fontSize: 13 },
  role: {
    color: couleurs.vertSurNuit,
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  texte: { color: couleurs.blanc, fontFamily: polices.semiBold, fontSize: 15, lineHeight: 21 },
  vide: {
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: couleurs.voileFort,
    paddingVertical: espaces.m,
    alignItems: 'center',
  },
  videTexte: { color: couleurs.encre3, fontFamily: polices.bold, fontSize: 13 },
  reserve: { gap: espaces.s, marginTop: 'auto' },
  // White keys, like the other games: they sink a little under the thumb.
  morceau: {
    borderRadius: rayons.xl,
    paddingHorizontal: espaces.l,
    paddingVertical: espaces.m,
    backgroundColor: couleurs.blanc,
    borderBottomWidth: 6,
    borderBottomColor: couleurs.socleTouche,
  },
  morceauFaux: { backgroundColor: '#ffe4d3', borderBottomColor: couleurs.orange },
  morceauPresse: { borderBottomWidth: 2, transform: [{ translateY: 4 }] },
  morceauTexte: {
    color: couleurs.bleuNuit,
    fontFamily: polices.semiBold,
    fontSize: 16,
    lineHeight: 22,
  },
})
