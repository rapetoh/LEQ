// A place of the city as its sheet shows it: its name and line, where the person stands in its
// career, what opens it when it is closed, and its activities, each with how many of its scenes
// are won. The same content serves the sheet over the map and the list shown when the map cannot.
import { estParlee, type Mecanique } from '@leq/domaine'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { nombreEntier } from '@/services/nombres'
import type { ActiviteVue, CarriereVue, LieuVu, MaVille } from '@/services/ville/donnees'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

/** The title a person holds in a career, in their agreement. */
export function titreDe(
  c: CarriereVue,
  accord: 'il' | 'elle' | null,
  rang = c.rang,
): string | null {
  const r = c.rangs.find((x) => x.rang === rang)
  if (!r) return null
  return accord === 'il' ? r.titre_m : r.titre_f
}

/** Why a closed place is closed, said as what opens it. */
export function raisonFermeture(
  lieu: LieuVu,
  ville: MaVille,
  accord: 'il' | 'elle' | null,
): string | null {
  const o = lieu.ouverture
  if (o.genre === 'victoires') {
    const reste = Math.max(1, o.n - ville.victoires)
    return reste === 1
      ? t('ville.lieu.encoreUneVictoire')
      : t('ville.lieu.encoreVictoires', { n: reste })
  }
  if (o.genre === 'rang') {
    const c = ville.carrieres.find((x) => x.cle === o.carriere)
    const titre = c ? titreDe(c, accord, o.rang) : null
    return titre ? t('ville.lieu.ouvreAuRang', { titre }) : null
  }
  return null
}

/** Each mechanic's icon, on a place's sheet and on the scene of the day. */
export const ICONES: Partial<
  Record<
    Mecanique,
    { sf: Parameters<typeof Icone>[0]['sf']; material: Parameters<typeof Icone>[0]['material'] }
  >
> = {
  plaider: { sf: 'building.columns.fill', material: 'account-balance' },
  repondre: { sf: 'questionmark.bubble.fill', material: 'help' },
  tenir: { sf: 'person.3.fill', material: 'groups' },
  dialoguer: { sf: 'bubble.left.and.bubble.right.fill', material: 'forum' },
  dire: { sf: 'text.alignleft', material: 'subject' },
  improviser: { sf: 'sparkles', material: 'auto-awesome' },
  raconter: { sf: 'book.fill', material: 'menu-book' },
  debattre: { sf: 'arrow.left.arrow.right', material: 'compare-arrows' },
  echauffer: { sf: 'waveform', material: 'graphic-eq' },
  choisir: { sf: 'checklist', material: 'checklist' },
  juger: { sf: 'eye.fill', material: 'visibility' },
  ordonner: { sf: 'list.number', material: 'format-list-numbered' },
  reperer: { sf: 'ear.fill', material: 'hearing' },
  couper: { sf: 'scissors', material: 'content-cut' },
  reflexe: { sf: 'bolt.fill', material: 'bolt' },
  ecouter_ton: { sf: 'speaker.wave.2.fill', material: 'volume-up' },
  lire_salle: { sf: 'theatermasks.fill', material: 'theater-comedy' },
  pauses: { sf: 'pause.fill', material: 'pause' },
  memoire: { sf: 'brain.head.profile', material: 'psychology' },
  tri: { sf: 'square.grid.2x2.fill', material: 'category' },
}

/**
 * The activities a place shows, in their order. One with no scene to play is left out: a game
 * Rebecca has just created reaches nobody before its first scene.
 */
export function activitesDuLieu(activites: readonly ActiviteVue[], lieu: string): ActiviteVue[] {
  return activites
    .filter((a) => a.lieu === lieu && a.scenarios > 0)
    .sort((a, b) => a.ordre - b.ordre)
}

export function FicheLieu({
  lieu,
  ville,
  accord,
}: {
  lieu: LieuVu
  ville: MaVille
  accord: 'il' | 'elle' | null
}) {
  const theme = useTheme()
  const router = useRouter()
  const carriere = ville.carrieres.find((c) => c.lieu === lieu.cle)
  const activites = activitesDuLieu(ville.activites, lieu.cle)
  const raison = lieu.ouvert ? null : raisonFermeture(lieu, ville, accord)

  return (
    <View style={styles.fiche}>
      <EnteteFiche titre={lieu.nom} sousTitre={lieu.description} />

      {carriere && lieu.ouvert ? <Carriere carriere={carriere} accord={accord} /> : null}

      {!lieu.ouvert ? (
        <View style={[styles.ferme, { backgroundColor: theme.carteDouce }]}>
          <Icone sf="lock.fill" material="lock" taille={16} couleur={theme.texteSecondaire} />
          {raison ? (
            <Text style={[styles.fermeTexte, { color: theme.texte }]}>{raison}</Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.activites}>
          {lieu.cle === 'chez_toi' ? (
            <Pressable
              onPress={() => router.push('/ville/rendez-vous')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.rendezVous, pressed && styles.appuye]}
            >
              <View style={styles.rendezVousCorps}>
                <Text style={styles.rendezVousTitre}>{t('ville.lieu.rendezVousTitre')}</Text>
                <Text style={styles.rendezVousTexte}>{t('ville.lieu.rendezVousCorps')}</Text>
              </View>
              <View style={styles.rendezVousBouton}>
                <Text style={styles.rendezVousBoutonTexte}>{t('ville.lieu.rendezVousBouton')}</Text>
              </View>
            </Pressable>
          ) : null}
          {activites.map((a) => (
            <CarteActivite
              key={a.id}
              activite={a}
              onPress={() =>
                router.push({ pathname: '/ville/activite/[id]', params: { id: a.id } })
              }
            />
          ))}
        </View>
      )}
    </View>
  )
}

/**
 * The head of a sheet over the map: the name, and the line under it. `reserve` keeps the name
 * clear of the buttons in the sheet's corner.
 */
export function EnteteFiche({
  titre,
  sousTitre,
  reserve = 0,
}: {
  titre: string
  sousTitre?: string | null
  reserve?: number
}) {
  const theme = useTheme()
  return (
    <View style={[styles.tete, reserve > 0 && { paddingRight: reserve }]}>
      <Text style={[styles.nom, { color: theme.texte }]}>{titre}</Text>
      {sousTitre ? (
        <Text style={[styles.description, { color: theme.texteSecondaire }]}>{sousTitre}</Text>
      ) : null}
    </View>
  )
}

function Carriere({ carriere, accord }: { carriere: CarriereVue; accord: 'il' | 'elle' | null }) {
  const theme = useTheme()
  const titre = titreDe(carriere, accord)
  const suivant = carriere.rangs.find((r) => r.rang === carriere.rang + 1)
  const actuel = carriere.rangs.find((r) => r.rang === carriere.rang)
  const part =
    suivant && actuel
      ? (carriere.reputation - actuel.seuil) / Math.max(1, suivant.seuil - actuel.seuil)
      : 1
  return (
    <View style={[styles.carriere, { backgroundColor: theme.carteDouce }]}>
      <View style={styles.carriereTete}>
        <Text style={[styles.carriereNom, { color: theme.texteSecondaire }]}>
          {carriere.nom.toUpperCase()}
        </Text>
        {titre ? <Text style={[styles.carriereTitre, { color: theme.texte }]}>{titre}</Text> : null}
      </View>
      <View style={[styles.piste, { backgroundColor: theme.bordure }]}>
        <View
          style={[
            styles.remplie,
            { width: `${Math.round(Math.max(0.03, Math.min(1, part)) * 100)}%` },
          ]}
        />
      </View>
      <Text style={[styles.carriereSuite, { color: theme.texteSecondaire }]}>
        {suivant
          ? t('ville.lieu.versRang', {
              reputation: nombreEntier(carriere.reputation),
              seuil: nombreEntier(suivant.seuil),
              titre: accord === 'il' ? suivant.titre_m : suivant.titre_f,
            })
          : t('ville.lieu.rangMax')}
      </Text>
    </View>
  )
}

function CarteActivite({ activite, onPress }: { activite: ActiviteVue; onPress: () => void }) {
  const theme = useTheme()
  const mecanique = activite.mecanique as Mecanique
  const icone = ICONES[mecanique] ?? ICONES.plaider!
  const silencieuse = !estParlee(mecanique)
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.activite,
        { backgroundColor: theme.carte, borderColor: theme.bordure },
        pressed && styles.appuye,
      ]}
    >
      <View
        style={[
          styles.activiteIcone,
          { backgroundColor: silencieuse ? theme.carteDouce : theme.accentDoux },
        ]}
      >
        <Icone
          sf={icone.sf}
          material={icone.material}
          taille={18}
          couleur={silencieuse ? theme.lien : theme.accent}
        />
      </View>
      <View style={styles.activiteCorps}>
        <Text style={[styles.activiteTitre, { color: theme.texte }]}>{activite.titre}</Text>
        <Text style={[styles.activiteDescription, { color: theme.texteSecondaire }]}>
          {activite.description}
        </Text>
        {silencieuse ? (
          <Text style={[styles.sansParler, { color: theme.lien }]}>
            {t('ville.lieu.sansParler')}
          </Text>
        ) : null}
      </View>
      <View style={styles.compte}>
        <Icone
          sf="trophy.fill"
          material="emoji-events"
          taille={13}
          couleur={activite.gagnes > 0 ? couleurs.or : theme.texteTertiaire}
        />
        <Text style={[styles.compteTexte, { color: theme.texteSecondaire }]}>
          {t('ville.lieu.gagnees', { n: activite.gagnes, total: activite.scenarios })}
        </Text>
      </View>
    </Pressable>
  )
}

/** The sheet's shapes, shared by a house's sheet (FicheVoisin) so both read as one family. */
export const stylesFiche = StyleSheet.create({
  fiche: { gap: espaces.m },
  tete: { gap: 4 },
  nom: { ...typographie.titreEcran, fontSize: 26, lineHeight: 32 },
  description: { ...typographie.corps, fontSize: 15, lineHeight: 22 },
  ferme: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: rayons.l,
    padding: 14,
  },
  fermeTexte: { ...typographie.corpsFort, flex: 1 },
  carriere: { borderRadius: rayons.l, padding: 14, gap: 8 },
  carriereTete: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  carriereNom: { fontFamily: polices.extraBold, fontSize: 11, letterSpacing: 1.1 },
  carriereTitre: { fontFamily: polices.extraBold, fontSize: 15 },
  piste: { height: 6, borderRadius: 3, overflow: 'hidden' },
  remplie: { height: 6, borderRadius: 3, backgroundColor: couleurs.or },
  carriereSuite: { ...typographie.petit },
  activites: { gap: espaces.xs },
  activite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: rayons.xl,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  appuye: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  activiteIcone: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activiteCorps: { flex: 1, gap: 2 },
  activiteTitre: { ...typographie.titreCarte, fontSize: 16 },
  activiteDescription: { ...typographie.petit, fontSize: 13.5, lineHeight: 19 },
  sansParler: { fontFamily: polices.bold, fontSize: 12, paddingTop: 2 },
  compte: { alignItems: 'center', gap: 2, minWidth: 44 },
  compteTexte: { fontFamily: polices.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  rendezVous: {
    borderRadius: rayons.xl,
    backgroundColor: couleurs.bleuNuit,
    padding: espaces.m,
    gap: espaces.s,
  },
  rendezVousCorps: { gap: 4 },
  rendezVousTitre: { fontFamily: polices.extraBold, fontSize: 17, color: couleurs.blanc },
  rendezVousTexte: { ...typographie.petit, fontSize: 14, lineHeight: 20, color: couleurs.encre3 },
  rendezVousBouton: {
    alignSelf: 'flex-start',
    backgroundColor: couleurs.or,
    borderRadius: rayons.pilule,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  rendezVousBoutonTexte: { fontFamily: polices.extraBold, fontSize: 14, color: couleurs.bleuNuit },
})

const styles = stylesFiche
