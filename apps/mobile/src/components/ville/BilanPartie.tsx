// The blocks of a play's result, shared by the sheet at the end of a scene and by a past play
// reopened (`/ville/partie/[id]`): the lines under the verdict, and the written retour (one
// sentence on the scene, what worked and what to take again on the person's own words with when
// they said them, the one thing for next time). While the retour is written the sheet holds its
// place calmly; when it does not come, the advice written for the scene stands, as before.
// Drawn on bleu nuit.
import type { ElementRetour, RetourPartie } from '@leq/domaine'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { LigneResultat, type LigneBilan } from '@/components/ville/etapes/commun'
import { t } from '@/i18n/fr'
import { instant, type EtatRetour } from '@/services/ville/partie'
import { useContexteTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

export function LignesPartie({ lignes }: { lignes: readonly LigneBilan[] }) {
  if (lignes.length === 0) return null
  return (
    <View style={styles.lignes}>
      {lignes.map((l, i) => (
        <LigneResultat key={i} ligne={l} />
      ))}
    </View>
  )
}

/**
 * The written part of the result: the retour once it is there, a quiet placeholder while it is
 * written, and otherwise the advice written for the scene. Nothing when there is none of these.
 */
export function BlocRetour({ etat, conseil }: { etat: EtatRetour; conseil: string | null }) {
  if (etat.etat === 'attente') return <AttenteRetour />
  if (etat.etat === 'pret') return <RetourEcrit retour={etat.retour} conseil={conseil} />
  return conseil ? <Conseil texte={conseil} /> : null
}

function AttenteRetour() {
  const { animationsReduites } = useContexteTheme()
  const systeme = useReducedMotion()
  const immobile = animationsReduites || systeme
  const opacite = useSharedValue(1)
  useEffect(() => {
    if (immobile) return
    opacite.set(
      withRepeat(withTiming(0.4, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true),
    )
  }, [immobile, opacite])
  const souffle = useAnimatedStyle(() => ({ opacity: opacite.get() }))
  return (
    <Animated.View
      entering={FadeIn.duration(300)}
      style={styles.attente}
      accessibilityRole="progressbar"
      accessibilityLabel={t('ville.resultat.retourEnCours')}
    >
      <Text style={styles.attenteTexte}>{t('ville.resultat.retourEnCours')}</Text>
      <Animated.View style={[styles.os, souffle]}>
        <View style={[styles.barre, { width: '92%' }]} />
        <View style={[styles.barre, { width: '78%' }]} />
        <View style={[styles.barre, { width: '55%' }]} />
      </Animated.View>
    </Animated.View>
  )
}

export function RetourEcrit({ retour, conseil }: { retour: RetourPartie; conseil: string | null }) {
  const levier = retour.levier
  return (
    <Animated.View entering={FadeIn.duration(450)} style={styles.retour}>
      <Text style={styles.section}>{t('ville.resultat.tonRetour')}</Text>
      {retour.bilan !== '' ? <Text style={styles.bilan}>{retour.bilan}</Text> : null}
      {retour.forces.length > 0 ? (
        <Groupe
          titre={t('ville.resultat.forces')}
          genre="force"
          elements={retour.forces}
          rang={0}
        />
      ) : null}
      {retour.a_reprendre.length > 0 ? (
        <Groupe
          titre={t('ville.resultat.aReprendre')}
          genre="a_reprendre"
          elements={retour.a_reprendre}
          rang={retour.forces.length}
        />
      ) : null}
      {levier || conseil ? (
        <Animated.View
          entering={FadeInDown.delay(
            120 * (retour.forces.length + retour.a_reprendre.length + 1),
          ).duration(320)}
          style={styles.levier}
        >
          <Text style={styles.levierEtiquette}>{t('ville.resultat.levier')}</Text>
          {levier ? <Text style={styles.levierTitre}>{levier.titre}</Text> : null}
          <Text style={levier ? styles.levierTexte : styles.conseilTexte}>
            {levier ? levier.conseil : conseil}
          </Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

function Groupe({
  titre,
  genre,
  elements,
  rang,
}: {
  titre: string
  genre: 'force' | 'a_reprendre'
  elements: readonly ElementRetour[]
  rang: number
}) {
  const couleur = genre === 'force' ? couleurs.vertSurNuit : couleurs.orangeSurNuit
  return (
    <View style={styles.groupe}>
      <Text style={[styles.sousSection, { color: couleur }]}>{titre}</Text>
      {elements.map((e, i) => (
        <Animated.View
          key={i}
          entering={FadeInDown.delay(120 * (rang + i + 1)).duration(320)}
          style={styles.element}
        >
          <Text style={styles.elementTitre}>{e.titre}</Text>
          <View style={[styles.citation, { borderLeftColor: couleur }]}>
            <Text style={styles.instant}>{instant(e.t)}</Text>
            <Text style={styles.citationTexte}>
              {t('ville.resultat.citation', { texte: e.citation })}
            </Text>
          </View>
          <Text style={styles.explication}>{e.explication}</Text>
        </Animated.View>
      ))}
    </View>
  )
}

function Conseil({ texte }: { texte: string }) {
  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.conseil}>
      <Text style={styles.conseilTexte}>{texte}</Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  lignes: { gap: 10, paddingVertical: espaces.xs },
  attente: {
    borderRadius: rayons.l,
    backgroundColor: couleurs.voileClair,
    padding: 14,
    gap: 10,
  },
  attenteTexte: { ...typographie.petit, color: couleurs.encre2 },
  os: { gap: 8 },
  barre: { height: 12, borderRadius: 6, backgroundColor: couleurs.voile },
  retour: { gap: espaces.s, paddingTop: espaces.xs },
  section: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  bilan: { ...typographie.corpsFort, color: couleurs.blanc },
  groupe: { gap: 8, paddingTop: espaces.xxs },
  sousSection: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  element: {
    borderRadius: rayons.l,
    backgroundColor: couleurs.voileClair,
    padding: 14,
    gap: 8,
  },
  elementTitre: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    lineHeight: 20,
    color: couleurs.blanc,
  },
  citation: { borderLeftWidth: 3, paddingLeft: espaces.s, gap: 2 },
  instant: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: couleurs.encre2,
    fontVariant: ['tabular-nums'],
  },
  citationTexte: {
    fontFamily: polices.semiBold,
    fontSize: 15,
    lineHeight: 21,
    color: couleurs.encreClair,
  },
  explication: { ...typographie.corps, fontSize: 15, lineHeight: 21, color: couleurs.encre3 },
  levier: {
    marginTop: espaces.xxs,
    borderRadius: rayons.l,
    backgroundColor: 'rgba(255, 189, 89, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.35)',
    padding: 14,
    gap: 6,
  },
  levierEtiquette: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  levierTitre: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 22,
    color: couleurs.blanc,
  },
  levierTexte: { ...typographie.corps, color: couleurs.encreClair },
  conseil: {
    borderRadius: rayons.l,
    backgroundColor: 'rgba(255, 189, 89, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.35)',
    padding: 14,
  },
  conseilTexte: { ...typographie.corpsFort, color: couleurs.blanc },
})
