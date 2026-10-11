import { StyleSheet, Text, View } from 'react-native'

import { Degrade } from '@/components/ui/Degrade'
import { Icone } from '@/components/ui/Icone'
import type { GenreDefi, IconeDefi } from '@/services/iconesDefi'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

// The head of a challenge, drawn as a game draws a level before it starts: a card in the colour
// of its kind (blue for a voice challenge, orange for a game) with the big medallion of what it
// is, what it is worth, its name, and where it sits in the act. The same card heads the voice
// brief and the game brief, so the two read as one family.

const FONDS: Record<GenreDefi, { de: string; a: string; icone: string }> = {
  voix: { de: '#2a6fe0', a: couleurs.bleu, icone: couleurs.bleu },
  jeu: { de: '#ff8a3d', a: couleurs.orangeSombre, icone: couleurs.orange },
}

export function HeroNiveau({
  genre,
  icone,
  surtitre,
  points,
  titre,
  position,
  progression,
}: {
  genre: GenreDefi
  icone: IconeDefi
  /** The kind and its length: « Défi · 2 min », « Jeu ». */
  surtitre: string
  /** « +25 pts ». */
  points: string
  titre: string
  /** « Acte I · Poser sa voix · défi 2 sur 10 ». */
  position: string
  progression?: { ordre: number; total: number }
}) {
  const fond = FONDS[genre]
  return (
    <View style={styles.carte}>
      <Degrade de={fond.de} a={fond.a} rayon={rayons.hero} id={`hero-${genre}`} />
      <View style={[styles.rond, styles.rondHaut]} />
      <View style={[styles.rond, styles.rondBas]} />

      <View style={styles.pilules}>
        <View style={styles.pilule}>
          <Text style={styles.piluleTexte}>{surtitre}</Text>
        </View>
        <View style={[styles.pilule, styles.piluleOr]}>
          <Icone sf="star.fill" material="star" taille={12} couleur={couleurs.bleuNuit} />
          <Text style={[styles.piluleTexte, { color: couleurs.bleuNuit }]}>{points}</Text>
        </View>
      </View>

      <View style={styles.medaillon}>
        <View style={styles.medaillonSocle} />
        <View style={styles.medaillonFace}>
          <Icone sf={icone.sf} material={icone.material} taille={40} couleur={fond.icone} />
        </View>
      </View>

      <Text style={styles.titre} accessibilityRole="header">
        {titre}
      </Text>

      <View style={styles.position} accessibilityLabel={position}>
        {progression && progression.total > 1 ? (
          <View style={styles.points}>
            {Array.from({ length: Math.min(progression.total, 12) }, (_v, i) => {
              const numero = i + 1
              return (
                <View
                  key={numero}
                  style={[
                    styles.point,
                    numero < progression.ordre && styles.pointFait,
                    numero === progression.ordre && styles.pointCourant,
                  ]}
                />
              )
            })}
          </View>
        ) : null}
        <Text style={styles.positionTexte}>{position}</Text>
      </View>
    </View>
  )
}

const MEDAILLON = 92

const styles = StyleSheet.create({
  carte: {
    borderRadius: rayons.hero,
    overflow: 'hidden',
    paddingHorizontal: espaces.l,
    paddingTop: espaces.l,
    paddingBottom: espaces.xl,
    alignItems: 'center',
    gap: espaces.s,
  },
  rond: { position: 'absolute', borderRadius: 200, backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  rondHaut: { width: 220, height: 220, top: -90, right: -70 },
  rondBas: { width: 160, height: 160, bottom: -70, left: -50 },
  pilules: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between' },
  pilule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  piluleOr: { backgroundColor: couleurs.or },
  piluleTexte: {
    color: couleurs.blanc,
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  medaillon: { width: MEDAILLON, height: MEDAILLON + 6, marginTop: espaces.xs },
  medaillonSocle: {
    position: 'absolute',
    top: 6,
    width: MEDAILLON,
    height: MEDAILLON,
    borderRadius: MEDAILLON / 2,
    backgroundColor: 'rgba(0, 22, 54, 0.25)',
  },
  medaillonFace: {
    width: MEDAILLON,
    height: MEDAILLON,
    borderRadius: MEDAILLON / 2,
    backgroundColor: couleurs.blanc,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titre: {
    color: couleurs.blanc,
    fontFamily: polices.extraBold,
    fontSize: 28,
    lineHeight: 34,
    textAlign: 'center',
  },
  position: { alignItems: 'center', gap: 8 },
  points: { flexDirection: 'row', gap: 5 },
  point: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.3)' },
  pointFait: { backgroundColor: couleurs.or },
  pointCourant: {
    width: 18,
    backgroundColor: couleurs.blanc,
  },
  positionTexte: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontFamily: polices.bold,
    fontSize: 13,
    textAlign: 'center',
  },
})
