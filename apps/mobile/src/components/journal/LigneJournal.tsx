import type { GenreJournal, LigneJournal as Ligne } from '@leq/domaine'
import { useRouter } from 'expo-router'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'

import { Os } from '@/components/ui/Squelette'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import {
  libelleAccessible,
  puceIssue,
  routeLigne,
  sousTitreLigne,
  titreLigne,
  type TonIssue,
} from '@/services/journalVue'
import { useMaVille } from '@/services/ville/donnees'
import { vignetteDuLieu } from '@/services/ville/vignettes'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, type Theme } from '@/theme/tokens'

// One performance in the journal, the same row on Progrès and on /journal: the mark of its kind,
// what it was, its line (the place, the difficulty, one measure), and what it gave as a chip.
// Tapping it opens its feedback. A scene of La Ville shows its place as the city draws it, the same
// picture as on the home, rather than the mark of its kind.

type Famille = 'voix' | 'jeu' | 'ville' | 'nuit'

const ICONES: Record<GenreJournal, { sf: NomSF; material: NomMaterial; famille: Famille }> = {
  diagnostic: { sf: 'waveform', material: 'graphic-eq', famille: 'voix' },
  defi: { sf: 'flag.fill', material: 'flag', famille: 'voix' },
  jeu: { sf: 'gamecontroller.fill', material: 'sports-esports', famille: 'jeu' },
  arene: { sf: 'flame.fill', material: 'local-fire-department', famille: 'jeu' },
  duel: { sf: 'person.2.fill', material: 'people', famille: 'jeu' },
  partie: { sf: 'building.2.fill', material: 'location-city', famille: 'ville' },
  debat: { sf: 'bubble.left.and.bubble.right.fill', material: 'forum', famille: 'nuit' },
}

function couleursFamille(famille: Famille, theme: Theme): { fond: string; icone: string } {
  switch (famille) {
    case 'voix':
      return { fond: theme.sombre ? theme.carteDouce : couleurs.bleuDoux, icone: theme.lien }
    case 'jeu':
      return theme.sombre
        ? { fond: couleurs.orangeSurNuitFond, icone: couleurs.orangeSurNuit }
        : { fond: couleurs.orangeDoux, icone: couleurs.orange }
    case 'ville':
      return theme.sombre
        ? { fond: couleurs.vertSurNuitFond, icone: couleurs.vertSurNuit }
        : { fond: couleurs.vertDoux, icone: couleurs.vert }
    case 'nuit':
      return { fond: theme.sombre ? theme.heroCarte : couleurs.bleuNuit, icone: couleurs.or }
  }
}

function couleursPuce(ton: TonIssue, theme: Theme): { fond: string; texte: string } {
  switch (ton) {
    case 'succes':
      return theme.sombre
        ? { fond: couleurs.vertSurNuitFond, texte: couleurs.vertSurNuit }
        : { fond: couleurs.vertDoux, texte: couleurs.vert }
    case 'attention':
      return theme.sombre
        ? { fond: couleurs.orangeSurNuitFond, texte: couleurs.orangeSurNuit }
        : { fond: couleurs.orangeDoux, texte: couleurs.rouge }
    case 'info':
      return { fond: theme.sombre ? theme.carteDouce : couleurs.bleuDoux, texte: theme.lien }
    case 'neutre':
      return {
        fond: theme.sombre ? theme.carteDouce : couleurs.neutreDoux,
        texte: theme.texteSecondaire,
      }
  }
}

export function LigneJournal({ ligne, premiere }: { ligne: Ligne; premiere: boolean }) {
  const theme = useTheme()
  const router = useRouter()
  const icone = ICONES[ligne.genre]
  const teinte = couleursFamille(icone.famille, theme)
  const puce = puceIssue(ligne.issue)
  const couleurPuce = puce ? couleursPuce(puce.ton, theme) : null
  const sousTitre = sousTitreLigne(ligne)
  const ville = useMaVille(ligne.genre === 'partie')
  const lieu =
    ligne.genre === 'partie' && ligne.sous_titre
      ? (ville.data?.lieux.find((l) => l.nom === ligne.sous_titre) ?? null)
      : null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelleAccessible(ligne)}
      onPress={() => router.push(routeLigne(ligne) as never)}
      style={({ pressed }) => [
        styles.ligne,
        !premiere && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.bordure },
        pressed && styles.presse,
      ]}
    >
      {lieu ? (
        <Image source={vignetteDuLieu(lieu.cle)} style={styles.vignette} resizeMode="cover" />
      ) : (
        <View style={[styles.pastille, { backgroundColor: teinte.fond }]}>
          <Icone sf={icone.sf} material={icone.material} taille={18} couleur={teinte.icone} />
        </View>
      )}
      <View style={styles.textes}>
        <Text style={[styles.titre, { color: theme.texte }]} numberOfLines={1}>
          {titreLigne(ligne)}
        </Text>
        {sousTitre ? (
          <Text style={[styles.sousTitre, { color: theme.texteSecondaire }]} numberOfLines={1}>
            {sousTitre}
          </Text>
        ) : null}
      </View>
      {puce && couleurPuce ? (
        <View style={[styles.puce, { backgroundColor: couleurPuce.fond }]}>
          <Text style={[styles.puceTexte, { color: couleurPuce.texte }]} numberOfLines={1}>
            {puce.libelle}
          </Text>
        </View>
      ) : null}
      <Icone
        sf="chevron.right"
        material="chevron-right"
        taille={14}
        couleur={theme.texteTertiaire}
      />
    </Pressable>
  )
}

/** Rows on their way: the shape of a row, so nothing moves when they land. */
export function LignesJournalSquelette({ nombre = 3 }: { nombre?: number }) {
  const theme = useTheme()
  return (
    <>
      {Array.from({ length: nombre }, (_v, i) => (
        <View
          key={i}
          style={[
            styles.ligne,
            i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.bordure },
          ]}
        >
          <Os largeur={40} hauteur={40} rayon={rayons.s} />
          <View style={styles.textes}>
            <Os largeur={i % 2 === 0 ? '70%' : '55%'} hauteur={14} />
            <Os largeur={i % 2 === 0 ? '45%' : '60%'} hauteur={11} />
          </View>
          <Os largeur={56} hauteur={22} rayon={rayons.pilule} />
        </View>
      ))}
    </>
  )
}

/** The card the rows sit in: the rows carry their own vertical rhythm. */
export const styleCarteJournal = { paddingVertical: espaces.xxs, paddingHorizontal: espaces.m }

const styles = StyleSheet.create({
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: 13,
    minHeight: 66,
  },
  presse: { opacity: 0.7 },
  pastille: {
    width: 40,
    height: 40,
    borderRadius: rayons.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vignette: { width: 40, height: 40, borderRadius: rayons.s },
  textes: { flex: 1, gap: 3 },
  titre: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  sousTitre: { fontFamily: polices.medium, fontSize: 12.5, lineHeight: 17 },
  puce: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: rayons.pilule,
    maxWidth: 110,
  },
  puceTexte: { fontFamily: polices.bold, fontSize: 11.5, lineHeight: 15 },
})
