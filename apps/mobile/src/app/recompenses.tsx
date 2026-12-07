import type { RecompenseBoutique } from '@leq/domaine'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BlurView } from 'expo-blur'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DefilementVerre } from '@/components/ui/DefilementVerre'
import { nombreEntier as formaterEntier } from '@/services/nombres'
import { EcranChargement, EcranErreur } from '@/components/EcransEtat'
import { ImageMedia } from '@/components/ImageMedia'
import { PorteCompte } from '@/components/PorteCompte'
import { PortraitRebecca } from '@/components/Rebecca'
import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { Degrade } from '@/components/ui/Degrade'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { useActualisation } from '@/services/actualisation'
import { useEstAnonyme, versCompte } from '@/services/compte'
import { useConfiguration, useDrapeaux } from '@/services/configuration'
import {
  ErreurEchange,
  echangerRecompense,
  invaliderProgres,
  useBoutique,
} from '@/services/progres'
import { ilYA } from '@/services/rythme'
import { compter } from '@/services/usage'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// D2 · Mes récompenses. The points first, large, on bleu nuit, with the next reward they are
// heading for; then the reward of the month (never bought); then the shop as cards with a face,
// a price and the way to it; then what the person already exchanged.
//
// Rebuilt on 2026-10-11 after Roch's -35/10: it was an orange tile, a list of identical white
// rows with a thin bar, and two grey sentences explaining the shop to its reader.

type Visuel = { sf: NomSF; material: NomMaterial; de: string; a: string }

const VISUELS: Record<RecompenseBoutique['type'], Visuel> = {
  contenu: {
    sf: 'play.rectangle.fill',
    material: 'play-circle-outline',
    de: couleurs.bleu,
    a: couleurs.bleuNuit,
  },
  reduction: { sf: 'percent', material: 'percent', de: couleurs.orange, a: couleurs.orangeSombre },
  atelier: { sf: 'person.3.fill', material: 'groups', de: '#2d6fd6', a: couleurs.bleu },
  distinction: { sf: 'crown.fill', material: 'emoji-events', de: couleurs.or, a: couleurs.orange },
}

const estDistinction = (r: RecompenseBoutique) =>
  r.type === 'distinction' || !r.echangeable || r.cout_points === null

export default function Recompenses() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const clientRequetes = useQueryClient()
  const boutique = useBoutique()
  const configuration = useConfiguration()
  const drapeaux = useDrapeaux()
  const anonyme = useEstAnonyme()
  const [message, setMessage] = useState<{ texte: string; succes: boolean } | null>(null)
  // Past the blue hero, the status bar needs its frosted strip; over the hero it would be a
  // pale band on blue.
  const [defile, setDefile] = useState(false)

  const echange = useMutation({
    mutationFn: echangerRecompense,
    onSuccess: () => {
      setMessage({ texte: t('recompenses.fait'), succes: true })
      compter('recompense_echangee')
      invaliderProgres(clientRequetes)
    },
    onError: (erreur: Error) => {
      const refus = erreur instanceof ErreurEchange ? erreur.refus : null
      setMessage({ texte: t(`recompenses.refus.${refus ?? 'inconnu'}`), succes: false })
      invaliderProgres(clientRequetes)
    },
  })

  if (boutique.isPending) return <EcranChargement />
  if (boutique.isError) {
    return (
      <EcranErreur message={t('recompenses.erreur')} reessayer={() => void boutique.refetch()} />
    )
  }
  const { points, recompenses, echanges } = boutique.data
  const distinctions = recompenses.filter(estDistinction)
  const aEchanger = recompenses.filter((r) => !estDistinction(r))
  // The cheapest reward not reached yet: what the points are heading for.
  const prochaine =
    [...aEchanger]
      .filter((r) => (r.cout_points ?? 0) > points.solde)
      .sort((a, b) => (a.cout_points ?? 0) - (b.cout_points ?? 0))[0] ?? null
  // What earns points today. With La Ville the défis are gone: a scene won for the first time at
  // a difficulty pays (the scene of the day too), and a vote pays only where the week's subject
  // is open.
  const ville = drapeaux.data?.ville === true
  const parDefi = ville ? null : (configuration.data?.points_par_defi ?? null)
  const parScene = ville ? (configuration.data?.points_par_partie_ville ?? null) : null
  const parVote =
    ville && drapeaux.data?.arene !== true ? null : (configuration.data?.points_par_vote ?? null)

  const confirmer = (recompense: RecompenseBoutique) => {
    if (recompense.cout_points === null) return
    if (anonyme) {
      router.push(versCompte('boutique'))
      return
    }
    Alert.alert(
      t('recompenses.confirmerTitre', { cout: formaterEntier(recompense.cout_points) }),
      t('recompenses.confirmerCorps', { titre: recompense.titre }),
      [
        { text: t('commun.retour'), style: 'cancel' },
        { text: t('recompenses.confirmer'), onPress: () => echange.mutate(recompense.id) },
      ],
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.fond }}>
      <DefilementVerre
        refreshControl={
          <RefreshControl
            refreshing={actualisation}
            onRefresh={() => void actualiser()}
            tintColor={couleurs.blanc}
          />
        }
        style={{ backgroundColor: theme.fond }}
        contentContainerStyle={{ paddingBottom: insets.bottom + espaces.xxl }}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const passe = e.nativeEvent.contentOffset.y > 260
          if (passe !== defile) setDefile(passe)
        }}
      >
        <View style={[styles.hero, { paddingTop: insets.top + espaces.s }]}>
          <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={0} id="points-hero" />
          <View style={[styles.halo, { top: insets.top - 40 }]} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('commun.retour')}
            onPress={() => router.back()}
            hitSlop={8}
            style={styles.retour}
          >
            <Icone sf="chevron.left" material="arrow-back" taille={20} couleur={couleurs.blanc} />
          </Pressable>

          <Text style={styles.surtitre}>{t('recompenses.titre')}</Text>
          <View style={styles.soldeLigne}>
            <Icone sf="bolt.fill" material="bolt" taille={38} couleur={couleurs.or} />
            <Text style={styles.solde}>{formaterEntier(points.solde)}</Text>
          </View>
          {points.cette_semaine > 0 ? (
            <View style={styles.pastilleSemaine}>
              <Text style={styles.pastilleSemaineTexte}>
                {t('recompenses.semaine', { points: formaterEntier(points.cette_semaine) })}
              </Text>
            </View>
          ) : null}

          {prochaine && prochaine.cout_points !== null ? (
            <View style={styles.prochaine}>
              <View style={styles.prochaineEntete}>
                <Text style={styles.prochaineEtiquette}>{t('recompenses.prochaine')}</Text>
                <Text style={styles.prochaineManque}>
                  {t('recompenses.encore', {
                    manque: formaterEntier(prochaine.cout_points - points.solde),
                  })}
                </Text>
              </View>
              <Text style={styles.prochaineTitre} numberOfLines={1}>
                {prochaine.titre}
              </Text>
              <Barre valeur={points.solde / prochaine.cout_points} sombre />
            </View>
          ) : null}

          {parDefi !== null || parScene !== null || parVote !== null ? (
            <View style={styles.gains}>
              {parDefi !== null ? (
                <Gain
                  icone={{ sf: 'flag.fill', material: 'flag' }}
                  texte={t('recompenses.parDefi', { points: parDefi })}
                />
              ) : null}
              {parScene !== null ? (
                <Gain
                  icone={{ sf: 'building.2.fill', material: 'location-city' }}
                  texte={t('recompenses.parScene', { points: parScene })}
                />
              ) : null}
              {parVote !== null ? (
                <Gain
                  icone={{ sf: 'hand.thumbsup.fill', material: 'thumb-up' }}
                  texte={t('recompenses.parVote', { points: parVote })}
                />
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={[styles.feuille, { backgroundColor: theme.fond }]}>
          {anonyme ? <PorteCompte raison="boutique" /> : null}

          {message ? (
            <View
              style={[
                styles.bandeau,
                { backgroundColor: message.succes ? couleurs.vertDoux : theme.accentDoux },
              ]}
            >
              <Icone
                sf={message.succes ? 'checkmark.circle.fill' : 'exclamationmark.circle.fill'}
                material={message.succes ? 'check-circle' : 'error'}
                taille={20}
                couleur={message.succes ? couleurs.vert : couleurs.rouge}
              />
              <Text style={[typographie.corpsFort, { color: couleurs.bleuNuit, flex: 1 }]}>
                {message.texte}
              </Text>
            </View>
          ) : null}

          {distinctions.map((r) => (
            <CarteDistinction key={r.id} recompense={r} />
          ))}

          {aEchanger.length > 0 ? (
            <View style={styles.section}>
              <Text style={[typographie.titreSection, { color: theme.texte }]}>
                {t('recompenses.boutique')}
              </Text>
              {aEchanger.map((r) => (
                <CarteRecompense
                  key={r.id}
                  recompense={r}
                  solde={points.solde}
                  enCours={echange.isPending && echange.variables === r.id}
                  onEchanger={() => confirmer(r)}
                />
              ))}
            </View>
          ) : null}

          {echanges.length > 0 ? (
            <View style={styles.section}>
              <Text style={[typographie.titreSection, { color: theme.texte }]}>
                {t('recompenses.historique')}
              </Text>
              <Carte style={styles.historique}>
                {echanges.map((e, index) => (
                  <View
                    key={e.id}
                    style={[
                      styles.echange,
                      index > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: theme.bordure,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={[typographie.corpsFort, { color: theme.texte }]}>{e.titre}</Text>
                      <Text style={[typographie.petit, { color: theme.texteTertiaire }]}>
                        {`${t('recompenses.cout', { cout: formaterEntier(e.cout_points) })} · ${ilYA(e.cree_le)}`}
                      </Text>
                    </View>
                    <Statut statut={e.statut} />
                  </View>
                ))}
              </Carte>
            </View>
          ) : null}
        </View>
      </DefilementVerre>
      {/* The status bar keeps a frosted strip under it, so the cards never run into the clock. */}
      {defile ? (
        <BlurView
          pointerEvents="none"
          intensity={60}
          tint={theme.sombre ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          style={[styles.barreEtat, { height: insets.top }]}
        />
      ) : null}
    </View>
  )
}

function Gain({ icone, texte }: { icone: { sf: NomSF; material: NomMaterial }; texte: string }) {
  return (
    <View style={styles.gain}>
      <Icone sf={icone.sf} material={icone.material} taille={13} couleur={couleurs.or} />
      <Text style={styles.gainTexte}>{texte}</Text>
    </View>
  )
}

/** A rounded bar, gold on the dark hero, orange on a card. */
function Barre({ valeur, sombre = false }: { valeur: number; sombre?: boolean }) {
  const theme = useTheme()
  const part = Math.max(0.03, Math.min(1, valeur))
  return (
    <View
      style={[
        styles.piste,
        { backgroundColor: sombre ? 'rgba(255, 255, 255, 0.16)' : theme.carteDouce },
      ]}
    >
      <View
        style={[
          styles.remplissage,
          {
            width: `${Math.round(part * 100)}%`,
            backgroundColor: sombre ? couleurs.or : couleurs.orange,
          },
        ]}
      />
    </View>
  )
}

/** The hour with Rebecca: won, never bought. Drawn as the prize it is. */
function CarteDistinction({ recompense }: { recompense: RecompenseBoutique }) {
  return (
    <View style={styles.distinction}>
      <Degrade
        de={couleurs.or}
        a={couleurs.orange}
        rayon={rayons.hero}
        id={`distinction-${recompense.id}`}
      />
      <View style={styles.distinctionContenu}>
        <PortraitRebecca taille={64} style={styles.distinctionPortrait} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.distinctionEtiquetteLigne}>
            <Icone
              sf="crown.fill"
              material="emoji-events"
              taille={14}
              couleur={couleurs.bleuNuit}
            />
            <Text style={styles.distinctionEtiquette}>{t('recompenses.duMois')}</Text>
          </View>
          <Text style={styles.distinctionTitre}>{recompense.titre}</Text>
          {recompense.sous_titre ? (
            <Text style={styles.distinctionSousTitre}>{recompense.sous_titre}</Text>
          ) : null}
        </View>
      </View>
    </View>
  )
}

function CarteRecompense({
  recompense,
  solde,
  enCours,
  onEchanger,
}: {
  recompense: RecompenseBoutique
  solde: number
  enCours: boolean
  onEchanger: () => void
}) {
  const theme = useTheme()
  const cout = recompense.cout_points ?? 0
  const restantes = recompense.restantes_ce_mois
  const epuisee = restantes !== null && restantes <= 0
  const atteint = solde >= cout
  const visuel = VISUELS[recompense.type]
  const places =
    restantes === null || epuisee
      ? null
      : restantes === 1
        ? t('recompenses.place')
        : t('recompenses.places', { restantes })

  return (
    <Carte style={[styles.carte, epuisee && styles.carteEpuisee]}>
      <View style={styles.visuel}>
        {recompense.image_chemin ? (
          <ImageMedia chemin={recompense.image_chemin} ratio={16 / 7} style={styles.image} />
        ) : (
          <>
            <Degrade de={visuel.de} a={visuel.a} rayon={0} id={`visuel-${recompense.id}`} />
            <View style={styles.visuelRond} />
            <View style={styles.visuelIcone}>
              <Icone
                sf={visuel.sf}
                material={visuel.material}
                taille={34}
                couleur={couleurs.blanc}
              />
            </View>
          </>
        )}
        <View style={styles.prix}>
          <Icone sf="bolt.fill" material="bolt" taille={13} couleur={couleurs.orange} />
          <Text style={styles.prixTexte}>
            {t('recompenses.cout', { cout: formaterEntier(cout) })}
          </Text>
        </View>
      </View>

      <View style={styles.corps}>
        <View style={{ gap: 3 }}>
          <Text style={[styles.titre, { color: theme.texte }]}>{recompense.titre}</Text>
          {recompense.sous_titre ? (
            <Text style={[typographie.petit, { color: theme.texteSecondaire }]}>
              {recompense.sous_titre}
            </Text>
          ) : null}
          {recompense.description ? (
            <Text style={[typographie.petit, { color: theme.texteSecondaire }]}>
              {recompense.description}
            </Text>
          ) : null}
        </View>

        {epuisee ? (
          <Text style={[typographie.etiquette, { color: theme.texteTertiaire }]}>
            {t('recompenses.plusDePlace')}
          </Text>
        ) : atteint ? (
          <View style={styles.pied}>
            {places ? (
              <Text style={[typographie.petit, { color: theme.texteTertiaire, flex: 1 }]}>
                {places}
              </Text>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <Bouton libelle={t('recompenses.echanger')} chargement={enCours} onPress={onEchanger} />
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            <Barre valeur={cout > 0 ? solde / cout : 0} />
            <View style={styles.pied}>
              <Text style={[typographie.etiquette, { color: theme.texte, flex: 1 }]}>
                {t('recompenses.manque', { manque: formaterEntier(cout - solde) })}
              </Text>
              {places ? (
                <Text style={[typographie.petit, { color: theme.texteTertiaire }]}>{places}</Text>
              ) : null}
            </View>
          </View>
        )}
      </View>
    </Carte>
  )
}

function Statut({ statut }: { statut: 'a_traiter' | 'honore' | 'annule' }) {
  const theme = useTheme()
  const fond =
    statut === 'honore'
      ? couleurs.vertDoux
      : statut === 'a_traiter'
        ? couleurs.orangeDoux
        : theme.carteDouce
  const encre =
    statut === 'honore'
      ? couleurs.vert
      : statut === 'a_traiter'
        ? couleurs.rouge
        : theme.texteTertiaire
  return (
    <View style={[styles.statut, { backgroundColor: fond }]}>
      <Text style={[styles.statutTexte, { color: encre }]}>
        {t(`recompenses.statutsCourts.${statut}`)}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  barreEtat: { position: 'absolute', top: 0, left: 0, right: 0 },
  hero: {
    paddingHorizontal: espaces.xl,
    paddingBottom: espaces.xxl + espaces.m,
    gap: espaces.s,
    overflow: 'hidden',
    backgroundColor: couleurs.bleuNuit,
  },
  halo: {
    position: 'absolute',
    right: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255, 189, 89, 0.14)',
  },
  retour: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espaces.m,
  },
  surtitre: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  soldeLigne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  solde: {
    fontFamily: polices.extraBold,
    fontSize: 64,
    lineHeight: 72,
    letterSpacing: -2,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  pastilleSemaine: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(255, 189, 89, 0.18)',
  },
  pastilleSemaineTexte: { fontFamily: polices.bold, fontSize: 13, color: couleurs.or },
  prochaine: {
    marginTop: espaces.m,
    padding: espaces.m,
    borderRadius: rayons.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    gap: 8,
  },
  prochaineEntete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  prochaineEtiquette: {
    fontFamily: polices.bold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.65)',
  },
  prochaineManque: { fontFamily: polices.bold, fontSize: 13, color: couleurs.or },
  prochaineTitre: {
    fontFamily: polices.extraBold,
    fontSize: 17,
    lineHeight: 22,
    color: couleurs.blanc,
  },
  gains: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: espaces.s },
  gain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  gainTexte: {
    fontFamily: polices.semiBold,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  piste: { height: 8, borderRadius: 4, overflow: 'hidden' },
  remplissage: { height: '100%', borderRadius: 4 },
  // The content rises over the hero as a sheet, as on Rebecca's page.
  feuille: {
    marginTop: -espaces.xl,
    borderTopLeftRadius: rayons.hero + 4,
    borderTopRightRadius: rayons.hero + 4,
    paddingTop: espaces.xl,
    paddingHorizontal: espaces.xl,
    gap: espaces.l,
  },
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    padding: espaces.m,
    borderRadius: rayons.l,
  },
  section: { gap: espaces.m },
  distinction: { borderRadius: rayons.hero, overflow: 'hidden' },
  distinctionContenu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.m,
    padding: espaces.l,
  },
  distinctionPortrait: { borderColor: couleurs.blanc },
  distinctionEtiquetteLigne: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  distinctionEtiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: couleurs.bleuNuit,
  },
  distinctionTitre: {
    fontFamily: polices.extraBold,
    fontSize: 20,
    lineHeight: 25,
    color: couleurs.bleuNuit,
  },
  distinctionSousTitre: {
    fontFamily: polices.semiBold,
    fontSize: 13.5,
    color: 'rgba(0, 22, 54, 0.75)',
  },
  carte: { padding: 0, overflow: 'hidden' },
  carteEpuisee: { opacity: 0.6 },
  visuel: { height: 132, justifyContent: 'center', overflow: 'hidden' },
  image: { borderRadius: 0, height: 132 },
  visuelRond: {
    position: 'absolute',
    right: -30,
    top: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  visuelIcone: {
    marginLeft: espaces.l,
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prix: {
    position: 'absolute',
    top: espaces.s,
    right: espaces.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.blanc,
  },
  prixTexte: { fontFamily: polices.extraBold, fontSize: 13, color: couleurs.bleuNuit },
  corps: { padding: espaces.l, gap: espaces.m },
  titre: { fontFamily: polices.extraBold, fontSize: 19, lineHeight: 24 },
  pied: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  historique: { paddingVertical: 0 },
  echange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: espaces.m,
  },
  statut: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: rayons.pilule },
  statutTexte: { fontFamily: polices.bold, fontSize: 12 },
})
