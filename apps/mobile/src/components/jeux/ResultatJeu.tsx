import type { MecaniqueJeu, ResultatJeu as Resultat } from '@leq/domaine'
import { useEffect } from 'react'
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated'

import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

import { Vies } from './CadreJeu'

// The end of a game: three stars that land one after the other, won or lost, and what happened
// in the game's own terms (words caught, right answers, fillers heard, words placed). The same
// card closes a game played by tapping and heads the feedback of a game played out loud.

export function ResultatJeu({
  mecanique,
  resultat,
  vies,
  minimumParoleS,
}: {
  mecanique: MecaniqueJeu
  resultat: Resultat
  /** Lives the game started with, for the games that have lives. */
  vies?: number
  /** The speaking time a game played out loud asked for at least. */
  minimumParoleS?: number
}) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(resultat.reussi ? t('jeux.gagne') : t('jeux.perdu'))
  }, [resultat.reussi])

  return (
    <View style={styles.carte}>
      <Etoiles n={resultat.etoiles} />
      <Text style={styles.titre} accessibilityRole="header">
        {resultat.reussi ? t('jeux.gagne') : t('jeux.perdu')}
      </Text>
      {vies !== undefined && resultat.vies_restantes !== null ? (
        <Vies restantes={resultat.vies_restantes} total={vies} />
      ) : null}
      <Details mecanique={mecanique} resultat={resultat} minimumParoleS={minimumParoleS} />
    </View>
  )
}

function Etoiles({ n }: { n: number }) {
  const premiere = useSharedValue(0)
  const deuxieme = useSharedValue(0)
  const troisieme = useSharedValue(0)
  useEffect(() => {
    ;[premiere, deuxieme, troisieme].forEach((echelle, i) =>
      echelle.set(withDelay(180 * i, withSpring(1, { damping: 9 }))),
    )
  }, [premiere, deuxieme, troisieme])
  return (
    <View
      style={styles.etoiles}
      accessible
      accessibilityLabel={n === 1 ? t('jeux.uneEtoile') : t('jeux.etoiles', { n })}
    >
      <Etoile echelle={premiere} allumee={n >= 1} />
      <Etoile echelle={deuxieme} allumee={n >= 2} centre />
      <Etoile echelle={troisieme} allumee={n >= 3} />
    </View>
  )
}

function Etoile({
  echelle,
  allumee,
  centre = false,
}: {
  echelle: SharedValue<number>
  allumee: boolean
  centre?: boolean
}) {
  const style = useAnimatedStyle(() => ({
    opacity: echelle.get(),
    transform: [{ scale: echelle.get() }],
  }))
  return (
    <Animated.View style={[centre && styles.etoileCentre, style]}>
      <Icone
        sf="star.fill"
        material="star"
        taille={centre ? 54 : 42}
        couleur={allumee ? couleurs.or : couleurs.voile}
      />
    </Animated.View>
  )
}

function Details({
  mecanique,
  resultat,
  minimumParoleS,
}: {
  mecanique: MecaniqueJeu
  resultat: Resultat
  minimumParoleS: number | undefined
}) {
  const d = resultat.details as Record<string, unknown>
  const lignes: string[] = []
  switch (mecanique) {
    case 'mots_tombants': {
      const pieges = Number(d['pieges_touches'] ?? 0)
      lignes.push(t('jeux.resultatMotsTombants', { attrapes: resultat.score }))
      lignes.push(
        pieges === 0
          ? t('jeux.resultatAucunPiege')
          : pieges === 1
            ? t('jeux.resultatUnPiege')
            : t('jeux.resultatPieges', { n: pieges }),
      )
      break
    }
    case 'phrase_a_trou':
      lignes.push(t('jeux.resultatPhrase', { n: resultat.score, total: resultat.max }))
      break
    case 'bon_ordre': {
      const erreurs = Number(d['erreurs'] ?? 0)
      lignes.push(
        resultat.score === resultat.max
          ? t('jeux.resultatOrdre')
          : t('jeux.resultatOrdreIncomplet', { n: resultat.score, total: resultat.max }),
      )
      lignes.push(
        erreurs === 0
          ? t('jeux.aucuneErreur')
          : erreurs === 1
            ? t('jeux.uneErreur')
            : t('jeux.erreurs', { n: erreurs }),
      )
      break
    }
    case 'sans_euh': {
      const bequilles = Array.isArray(d['bequilles']) ? (d['bequilles'] as string[]) : []
      const mots = bequilles.map((mot) => t('jeux.citation', { mot })).join(', ')
      lignes.push(
        bequilles.length === 0
          ? t('jeux.resultatAucuneBequille')
          : bequilles.length === 1
            ? t('jeux.resultatUneBequille', { mots })
            : t('jeux.resultatBequilles', { n: bequilles.length, mots }),
      )
      break
    }
    case 'mots_imposes':
      break
  }
  if (d['trop_court'] === true && minimumParoleS !== undefined) {
    lignes.push(
      t('jeux.tropCourt', { secondes: Number(d['duree_parole_s'] ?? 0), min: minimumParoleS }),
    )
  }

  const mots = Array.isArray(d['mots']) ? (d['mots'] as string[]) : []
  const utilises = Array.isArray(d['utilises']) ? (d['utilises'] as boolean[]) : []

  return (
    <View style={styles.details}>
      {mecanique === 'mots_imposes' && mots.length > 0 ? (
        <>
          <Text style={styles.ligne}>
            {resultat.score === resultat.max
              ? t('jeux.resultatMotsTous')
              : t('jeux.resultatMotsPlaces', { n: resultat.score })}
          </Text>
          <View style={styles.puces}>
            {mots.map((mot, i) => (
              <View key={mot} style={[styles.puce, utilises[i] ? styles.puceOui : styles.puceNon]}>
                <Icone
                  sf={utilises[i] ? 'checkmark' : 'xmark'}
                  material={utilises[i] ? 'check' : 'close'}
                  taille={12}
                  couleur={utilises[i] ? couleurs.vertSurNuit : couleurs.orangeSurNuit}
                />
                <Text
                  style={[
                    styles.puceTexte,
                    { color: utilises[i] ? couleurs.vertSurNuit : couleurs.orangeSurNuit },
                  ]}
                >
                  {mot}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {lignes.map((ligne) => (
        <Text key={ligne} style={styles.ligne}>
          {ligne}
        </Text>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  carte: { alignItems: 'center', gap: espaces.s },
  etoiles: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: espaces.s,
    marginBottom: espaces.xs,
  },
  etoileCentre: { marginBottom: espaces.s },
  titre: { color: couleurs.blanc, fontFamily: polices.extraBold, fontSize: 28, lineHeight: 34 },
  details: { alignItems: 'center', gap: 6 },
  ligne: {
    color: couleurs.encre3,
    fontFamily: polices.semiBold,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  puces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: espaces.xs },
  puce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: rayons.pilule,
    paddingHorizontal: espaces.s,
    paddingVertical: 4,
  },
  puceOui: { backgroundColor: couleurs.vertSurNuitFond },
  puceNon: { backgroundColor: couleurs.orangeSurNuitFond },
  puceTexte: { fontFamily: polices.extraBold, fontSize: 14 },
})
