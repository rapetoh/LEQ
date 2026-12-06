// The skills La Ville makes grow, read from the scenes won (`ma_ville().competences`): on Progrès
// all nine, the ones not worked yet as quiet chips under the list; on the home screen the three
// strongest, with the door to Progrès. A skill's level comes from `niveauCompetence`, the same rule
// the result sheet uses.
import { niveauCompetence, toutesLesCompetences, type PointsCompetence } from '@leq/domaine'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { Carte } from '@/components/ui/Carte'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, polices, rayons, typographie } from '@/theme/tokens'

export function CarteCompetences({
  competences,
  limite,
  onVoirTout,
  titre = t('ville.competences.titre'),
}: {
  competences: readonly PointsCompetence[]
  /** The home screen shows the strongest few; Progrès shows them all. */
  limite?: number
  onVoirTout?: () => void
  /** « Tes compétences », or another player's on their house's sheet. */
  titre?: string
}) {
  const theme = useTheme()
  const toutes = toutesLesCompetences(competences)
  const travaillees = toutes.filter((c) => c.points > 0)
  const affichees = limite === undefined ? travaillees : travaillees.slice(0, limite)
  const restantes = toutes.filter((c) => c.points === 0)

  return (
    <Carte style={styles.carte}>
      <View style={styles.entete}>
        <Text style={[styles.etiquette, { color: theme.texteSecondaire }]}>{titre}</Text>
        {onVoirTout ? (
          <Pressable
            accessibilityRole="button"
            onPress={onVoirTout}
            hitSlop={10}
            style={({ pressed }) => [styles.lien, pressed && styles.presse]}
          >
            <Text style={[styles.lienTexte, { color: theme.lien }]}>
              {t('ville.competences.toutVoir')}
            </Text>
            <Icone sf="chevron.right" material="chevron-right" taille={13} couleur={theme.lien} />
          </Pressable>
        ) : null}
      </View>

      {affichees.length === 0 ? (
        <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
          {t('ville.competences.vide')}
        </Text>
      ) : (
        affichees.map((c) => {
          const niveau = niveauCompetence(c.points)
          return (
            <View
              key={c.competence}
              style={styles.ligne}
              accessible
              accessibilityLabel={t('ville.competences.lecture', {
                competence: c.competence,
                niveau: niveau.niveau,
              })}
            >
              <View style={styles.tete}>
                <Text style={[styles.nom, { color: theme.texte }]}>{c.competence}</Text>
                <Text style={[styles.niveau, { color: theme.lien }]}>
                  {t('ville.competences.niveau', { n: niveau.niveau })}
                </Text>
              </View>
              <View style={[styles.piste, { backgroundColor: theme.carteDouce }]}>
                <View
                  style={[
                    styles.remplie,
                    {
                      width: `${Math.max(4, Math.round(niveau.part * 100))}%`,
                      backgroundColor: theme.lien,
                    },
                  ]}
                />
              </View>
            </View>
          )
        })
      )}

      {limite === undefined && affichees.length > 0 && restantes.length > 0 ? (
        <View style={[styles.restantes, { borderTopColor: theme.bordure }]}>
          <Text style={[styles.restantesTitre, { color: theme.texteTertiaire }]}>
            {t('ville.competences.aDecouvrir')}
          </Text>
          <View style={styles.puces}>
            {restantes.map((c) => (
              <View key={c.competence} style={[styles.puce, { borderColor: theme.bordure }]}>
                <Text style={[styles.puceTexte, { color: theme.texteSecondaire }]}>
                  {c.competence}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Carte>
  )
}

const styles = StyleSheet.create({
  carte: { gap: espaces.s, paddingVertical: 18, paddingHorizontal: espaces.l },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  etiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  lien: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  lienTexte: { fontFamily: polices.bold, fontSize: 13 },
  presse: { opacity: 0.6 },
  ligne: { gap: 6 },
  tete: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  nom: { fontFamily: polices.bold, fontSize: 15 },
  niveau: { fontFamily: polices.bold, fontSize: 13 },
  piste: { height: 8, borderRadius: rayons.pilule, overflow: 'hidden' },
  remplie: { height: 8, borderRadius: rayons.pilule },
  restantes: {
    gap: espaces.xs,
    marginTop: espaces.xxs,
    paddingTop: espaces.s,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  restantesTitre: { fontFamily: polices.bold, fontSize: 12.5, lineHeight: 16 },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  puce: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: rayons.pilule,
    borderWidth: StyleSheet.hairlineWidth,
  },
  puceTexte: { fontFamily: polices.semiBold, fontSize: 12.5, lineHeight: 16 },
})
