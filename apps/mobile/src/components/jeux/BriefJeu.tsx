import { estVocale, type Jeu, type MecaniqueJeu } from '@leq/domaine'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { EnteteDefi } from '@/components/EnteteDefi'
import { Bouton } from '@/components/ui/Bouton'
import { Degrade } from '@/components/ui/Degrade'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

// B3 for a game: what the game is, how it is won, how it is played (with the thumb or the
// voice), and the button that starts it. A step already validated offers to play again.

const ICONES: Record<MecaniqueJeu, { sf: NomSF; material: NomMaterial }> = {
  mots_tombants: { sf: 'hand.tap.fill', material: 'touch-app' },
  phrase_a_trou: { sf: 'character.cursor.ibeam', material: 'text-fields' },
  bon_ordre: { sf: 'list.number', material: 'format-list-numbered' },
  sans_euh: { sf: 'waveform', material: 'graphic-eq' },
  mots_imposes: { sf: 'text.bubble.fill', material: 'chat-bubble' },
}

export function pourGagner(jeu: Jeu): string {
  switch (jeu.mecanique) {
    case 'mots_tombants':
      return t('jeux.gagnerMotsTombants', { min: jeu.min_attrapes })
    case 'phrase_a_trou':
      return t('jeux.gagnerPhrase', { min: jeu.min_bonnes, total: jeu.questions.length })
    case 'bon_ordre':
      return jeu.max_erreurs === 0
        ? t('jeux.gagnerOrdreSansErreur')
        : jeu.max_erreurs === 1
          ? t('jeux.gagnerOrdreUneErreur')
          : t('jeux.gagnerOrdre', { max: jeu.max_erreurs })
    case 'sans_euh':
      return t('jeux.gagnerSansEuh', { secondes: jeu.duree_s })
    case 'mots_imposes':
      return t('jeux.gagnerMotsImposes', { secondes: jeu.duree_s })
  }
}

export function BriefJeu({
  jeu,
  titre,
  points,
  position,
  progression,
  dejaValide,
  voirResultat,
  onJouer,
  onRetour,
}: {
  jeu: Jeu
  titre: string
  points: number
  position: string
  progression: { ordre: number; total: number }
  dejaValide: boolean
  /** A game played out loud and validated: the button shows its result again. */
  voirResultat: boolean
  onJouer: () => void
  onRetour: () => void
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const vocale = estVocale(jeu.mecanique)
  const icone = ICONES[jeu.mecanique]

  return (
    <ScrollView
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.xl, paddingBottom: insets.bottom + espaces.l },
      ]}
    >
      <EnteteDefi
        niveau="ecran"
        surtitre={t('jeux.surtitreCourt')}
        points={t('defi.points', { points })}
        titre={titre}
        progression={progression}
        position={position}
      />

      <View style={styles.scene}>
        <Degrade de={couleurs.bleuNuit} a={couleurs.bleu} rayon={rayons.hero} id="jeu" />
        <View style={styles.icone}>
          <Icone sf={icone.sf} material={icone.material} taille={34} couleur={couleurs.or} />
        </View>
        {/* The game's name, unless the title already is it: one mention per screen. */}
        {t(`jeux.noms.${jeu.mecanique}`) !== titre ? (
          <Text style={styles.nom}>{t(`jeux.noms.${jeu.mecanique}`)}</Text>
        ) : null}
        <Text style={styles.regle}>{t(`jeux.regles.${jeu.mecanique}`)}</Text>
        <View style={styles.mode}>
          <Icone
            sf={vocale ? 'mic.fill' : 'hand.point.up.left.fill'}
            material={vocale ? 'mic' : 'pan-tool'}
            taille={13}
            couleur={couleurs.encre3}
          />
          <Text style={styles.modeTexte}>{vocale ? t('jeux.voix') : t('jeux.toucher')}</Text>
        </View>
      </View>

      <View style={[styles.gagner, { backgroundColor: theme.carteDouce }]}>
        <Icone sf="trophy.fill" material="emoji-events" taille={20} couleur={theme.lien} />
        <View style={styles.gagnerTexte}>
          <Text style={[styles.gagnerTitre, { color: theme.lien }]}>{t('jeux.pourGagner')}</Text>
          <Text style={[styles.gagnerDetail, { color: theme.texte }]}>{pourGagner(jeu)}</Text>
        </View>
      </View>

      {dejaValide && !voirResultat ? (
        <Text style={[styles.note, { color: theme.texteSecondaire }]}>
          {t('jeux.entrainement')}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Bouton
          libelle={
            voirResultat
              ? t('jeux.terminer')
              : dejaValide
                ? t('jeux.rejouer')
                : vocale
                  ? t('jeux.jeMeLance')
                  : t('jeux.jouer')
          }
          onPress={onJouer}
        />
        <Bouton libelle={t('commun.retour')} variante="texte" onPress={onRetour} />
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: 14 },
  scene: {
    borderRadius: rayons.hero,
    overflow: 'hidden',
    padding: espaces.xl,
    alignItems: 'center',
    gap: espaces.s,
    marginTop: espaces.xs,
  },
  icone: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.voile,
    borderWidth: 1.5,
    borderColor: couleurs.or,
    marginBottom: espaces.xs,
  },
  nom: { color: couleurs.blanc, fontFamily: polices.extraBold, fontSize: 22, lineHeight: 28 },
  regle: {
    color: couleurs.encreClair,
    fontFamily: polices.medium,
    fontSize: 15.5,
    lineHeight: 22,
    textAlign: 'center',
  },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: espaces.xxs },
  modeTexte: { color: couleurs.encre3, fontFamily: polices.bold, fontSize: 12.5 },
  gagner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.xxl,
  },
  gagnerTexte: { flex: 1, gap: 2 },
  gagnerTitre: { fontFamily: polices.extraBold, fontSize: 13.5, lineHeight: 18 },
  gagnerDetail: { fontFamily: polices.semiBold, fontSize: 14.5, lineHeight: 20 },
  note: { fontFamily: polices.medium, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  actions: { marginTop: 'auto', gap: espaces.xs, paddingTop: espaces.l },
})
