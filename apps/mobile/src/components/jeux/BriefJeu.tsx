import { estVocale, type Jeu } from '@leq/domaine'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HeroNiveau } from '@/components/HeroNiveau'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { ICONES_JEU } from '@/services/iconesDefi'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

// B3 for a game: what the game is, how it is won, how it is played (with the thumb or the
// voice), and the button that starts it. A step already validated offers to play again.

const ICONES = ICONES_JEU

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
      <HeroNiveau
        genre="jeu"
        icone={icone}
        surtitre={
          t(`jeux.noms.${jeu.mecanique}`) !== titre
            ? t('jeux.surtitre', { nom: t(`jeux.noms.${jeu.mecanique}`) })
            : t('jeux.surtitreCourt')
        }
        points={t('defi.points', { points })}
        titre={titre}
        progression={progression}
        position={position}
      />

      <View style={[styles.regleCarte, { backgroundColor: theme.carte }]}>
        <Text style={[styles.regle, { color: theme.texte }]}>
          {t(`jeux.regles.${jeu.mecanique}`)}
        </Text>
        <View style={[styles.mode, { backgroundColor: theme.carteDouce }]}>
          <Icone
            sf={vocale ? 'mic.fill' : 'hand.point.up.left.fill'}
            material={vocale ? 'mic' : 'pan-tool'}
            taille={13}
            couleur={theme.lien}
          />
          <Text style={[styles.modeTexte, { color: theme.lien }]}>
            {vocale ? t('jeux.voix') : t('jeux.toucher')}
          </Text>
        </View>
      </View>

      <View style={styles.gagner}>
        <View style={styles.trophee}>
          <Icone sf="trophy.fill" material="emoji-events" taille={20} couleur={couleurs.bleuNuit} />
        </View>
        <View style={styles.gagnerTexte}>
          <Text style={[styles.gagnerTitre, { color: '#8a5300' }]}>{t('jeux.pourGagner')}</Text>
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
          relief
          icone={
            <Icone
              sf={vocale ? 'mic.fill' : 'play.fill'}
              material={vocale ? 'mic' : 'play-arrow'}
              taille={20}
              couleur={couleurs.blanc}
            />
          }
        />
        <Bouton libelle={t('commun.retour')} variante="texte" onPress={onRetour} />
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: 14 },
  regleCarte: { borderRadius: rayons.xxl, padding: espaces.l, gap: espaces.s },
  regle: { fontFamily: polices.semiBold, fontSize: 16, lineHeight: 23 },
  mode: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
  },
  modeTexte: { fontFamily: polices.bold, fontSize: 12.5 },
  trophee: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: couleurs.or,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gagner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.xxl,
    backgroundColor: couleurs.orangeDoux,
  },
  gagnerTexte: { flex: 1, gap: 2 },
  gagnerTitre: { fontFamily: polices.extraBold, fontSize: 13.5, lineHeight: 18 },
  gagnerDetail: { fontFamily: polices.semiBold, fontSize: 14.5, lineHeight: 20 },
  note: { fontFamily: polices.medium, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  actions: { marginTop: 'auto', gap: espaces.xs, paddingTop: espaces.l },
})
