import { formaterDureeLongue, type ResumeProgres } from '@leq/domaine'
import { useQueryClient } from '@tanstack/react-query'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, type ReactNode } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { Bulle } from '@/components/Bulle'
import { EcranErreur } from '@/components/EcransEtat'
import { LigneJournal, styleCarteJournal } from '@/components/journal/LigneJournal'
import { CarteCompetences } from '@/components/ville/CarteCompetences'
import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { Degrade } from '@/components/ui/Degrade'
import { Halo } from '@/components/ui/Halo'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { CarteSquelette, Os, Squelette } from '@/components/ui/Squelette'
import { Titre } from '@/components/ui/Titre'
import { useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { t } from '@/i18n/fr'
import { useActualisation } from '@/services/actualisation'
import { useDrapeaux } from '@/services/configuration'
import { CLE_JOURNAL_RECENT, useJournalRecent } from '@/services/journal'
import { nombreEntier } from '@/services/nombres'
import { CLE_PROGRES, useResumeProgres, useVoix } from '@/services/progres'
import {
  aDesPrisesRecentes,
  arrondir,
  dateCourte,
  debitAffiche,
  estPremierJour,
  evolutionAppuis,
  initialeJour,
  lireGrille,
  moinsDAppuis,
  positionDebit,
  zoneDebit,
  DEBIT_ZONE_MAX,
  DEBIT_ZONE_MIN,
  type LectureGrille,
} from '@/services/progresVue'
import { ilYA } from '@/services/rythme'
import { useMaVille } from '@/services/ville/donnees'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// D1 · Progrès. One fact in one place, in the order a person reads their progress: the streak and
// the week on the hero, the month in three numbers, the skills La Ville makes grow, the latest
// performances with the door to the whole journal, then what the voice is doing: Rebecca's grid
// when it has scored a take, the pace and where it sits, the crutch words over six weeks, the
// first take against the latest. Counts and measures, never a note on the voice. X1 stays until the person has done anything at all, a
// take, a scene of La Ville or a debate; a card with nothing to show is not drawn.

export default function Progres() {
  const resume = useResumeProgres()
  // What was loaded stays on screen: a pull to refresh that fails never replaces the page.
  if (resume.data) {
    return estPremierJour(resume.data) ? <PremierJour /> : <Progression resume={resume.data} />
  }
  if (resume.isError) {
    return <EcranErreur message={t('progres.erreur')} reessayer={() => void resume.refetch()} />
  }
  return <ProgresSquelette />
}

function Progression({ resume }: { resume: ResumeProgres }) {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const insets = useSafeAreaInsets()
  const espaceBarre = useEspaceBarreOnglets()
  const router = useRouter()
  const client = useQueryClient()
  const voix = useVoix()
  const journal = useJournalRecent()
  const drapeaux = useDrapeaux()
  const ville = drapeaux.data?.ville === true
  const maVille = useMaVille(ville)
  const entree = useEntree()
  const { defilement, surDefilement } = useDefilement()

  // The tab stays mounted: coming back to it reads again what went stale while away.
  useFocusEffect(
    useCallback(() => {
      void client.refetchQueries({ queryKey: CLE_PROGRES, stale: true, type: 'active' })
      void client.refetchQueries({ queryKey: CLE_JOURNAL_RECENT, stale: true, type: 'active' })
    }, [client]),
  )

  const { serie, mois, premiere, derniere } = resume
  const grille = voix.data ? lireGrille(voix.data) : null
  const debit = debitAffiche(resume)
  const appuis = aDesPrisesRecentes(resume.bequilles_semaines)
    ? evolutionAppuis(resume.bequilles_semaines)
    : null
  const comparaison =
    premiere && derniere && premiere.enregistre_le !== derniere.enregistre_le
      ? { premiere, derniere }
      : null
  const recents = journal.data ?? []

  return (
    <View style={[styles.racine, { backgroundColor: theme.fond }]}>
      <Animated.ScrollView
        onScroll={surDefilement}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={actualisation}
            onRefresh={() => void actualiser()}
            tintColor={theme.lien}
          />
        }
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.m, paddingBottom: espaceBarre },
        ]}
      >
        <View style={styles.entete}>
          <Titre niveau="ecran" style={styles.titre}>
            {t('progres.titre')}
          </Titre>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('progres.points', { points: nombreEntier(resume.points.solde) })}
            accessibilityHint={t('progres.recompenses')}
            onPress={() => router.push('/recompenses')}
            style={({ pressed }) => [
              styles.pastillePoints,
              { backgroundColor: theme.sombre ? theme.carteDouce : couleurs.bleuDoux },
              pressed && styles.presse,
            ]}
          >
            <Icone sf="bolt.fill" material="bolt" taille={15} couleur={theme.lien} />
            <Text style={[styles.pastilleTexte, { color: theme.lien }]}>
              {nombreEntier(resume.points.solde)}
            </Text>
          </Pressable>
        </View>

        <Animated.View {...entree(0)}>
          <HeroSerie serie={serie} />
        </Animated.View>

        <Animated.View {...entree(1)}>
          <Carte style={styles.carte}>
            <Etiquette>{t('progres.mois.titre')}</Etiquette>
            <View style={styles.chiffres}>
              <Chiffre
                valeur={formaterDureeLongue(mois.duree_parole_s)}
                libelle={t('progres.mois.parole')}
              />
              <View style={[styles.filetVertical, { backgroundColor: theme.bordure }]} />
              {ville ? (
                <>
                  <Chiffre
                    valeur={nombreEntier(mois.parties)}
                    libelle={t(mois.parties <= 1 ? 'progres.mois.scene' : 'progres.mois.scenes')}
                  />
                  <View style={[styles.filetVertical, { backgroundColor: theme.bordure }]} />
                  <Chiffre
                    valeur={nombreEntier(mois.scenes_gagnees)}
                    libelle={t(
                      mois.scenes_gagnees <= 1 ? 'progres.mois.gagnee' : 'progres.mois.gagnees',
                    )}
                  />
                </>
              ) : (
                <>
                  <Chiffre
                    valeur={nombreEntier(mois.prises)}
                    libelle={t(mois.prises <= 1 ? 'progres.mois.prise' : 'progres.mois.prises')}
                  />
                  <View style={[styles.filetVertical, { backgroundColor: theme.bordure }]} />
                  <Chiffre
                    valeur={nombreEntier(mois.defis_releves)}
                    libelle={t(
                      mois.defis_releves <= 1 ? 'progres.mois.defi' : 'progres.mois.defis',
                    )}
                  />
                </>
              )}
            </View>
          </Carte>
        </Animated.View>

        {ville && maVille.data ? (
          <Animated.View {...entree(2)}>
            <CarteCompetences competences={maVille.data.competences} />
          </Animated.View>
        ) : null}

        {recents.length > 0 ? (
          <Animated.View {...entree(2)}>
            <Carte style={styleCarteJournal}>
              <View style={styles.enteteJournal}>
                <Etiquette>{t('journal.titre')}</Etiquette>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/journal')}
                  hitSlop={10}
                  style={({ pressed }) => [styles.toutVoir, pressed && styles.presse]}
                >
                  <Text style={[styles.lien, { color: theme.lien }]}>{t('journal.toutVoir')}</Text>
                  <Icone
                    sf="chevron.right"
                    material="chevron-right"
                    taille={13}
                    couleur={theme.lien}
                  />
                </Pressable>
              </View>
              {recents.map((ligne, index) => (
                <LigneJournal
                  key={`${ligne.genre}:${ligne.id}`}
                  ligne={ligne}
                  premiere={index === 0}
                />
              ))}
            </Carte>
          </Animated.View>
        ) : null}

        {grille ? (
          <Animated.View {...entree(3)}>
            <CarteGrille grille={grille} />
          </Animated.View>
        ) : null}

        {debit ? (
          <Animated.View {...entree(4)}>
            <CarteDebit
              valeur={debit.valeur}
              premiere={
                premiere && premiere.debit !== null && premiere.enregistre_le !== debit.quand
                  ? premiere.debit
                  : null
              }
            />
          </Animated.View>
        ) : null}

        {appuis ? (
          <Animated.View {...entree(5)}>
            <Carte style={styles.carte}>
              <View style={styles.enteteCarte}>
                <Etiquette>{t('progres.appuis.titre')}</Etiquette>
                <Text style={[styles.sousEtiquette, { color: theme.texteTertiaire }]}>
                  {t('progres.appuis.sousTitre')}
                </Text>
              </View>
              {appuis.length === 0 ? (
                <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
                  {t('progres.appuis.aucun')}
                </Text>
              ) : (
                appuis.map((appui) => (
                  <View key={appui.mot} style={styles.ligne}>
                    <Text style={[styles.mot, { color: theme.texte, flex: 1 }]}>
                      « {appui.mot} »
                    </Text>
                    <Text style={[styles.mot, { color: theme.texte }]}>
                      {appui.avant === null
                        ? String(appui.apres)
                        : t('progres.appuis.evolution', { avant: appui.avant, apres: appui.apres })}
                    </Text>
                  </View>
                ))
              )}
              {moinsDAppuis(appuis) ? (
                <View style={styles.depuis}>
                  <Icone
                    sf="checkmark.circle.fill"
                    material="check-circle"
                    taille={15}
                    couleur={theme.succes}
                  />
                  <Text style={[styles.note, { color: theme.succes }]}>
                    {t('progres.appuis.moins')}
                  </Text>
                </View>
              ) : null}
            </Carte>
          </Animated.View>
        ) : null}

        {comparaison ? (
          <Animated.View {...entree(6)}>
            <Carte style={styles.carte}>
              <Etiquette>{t('progres.mesures.titre')}</Etiquette>
              <View style={styles.ligne}>
                <View style={{ flex: 1 }} />
                <Text
                  style={[styles.sousEtiquette, styles.colonne, { color: theme.texteTertiaire }]}
                >
                  {dateCourte(comparaison.premiere.enregistre_le)}
                </Text>
                <Text
                  style={[styles.sousEtiquette, styles.colonne, { color: theme.texteTertiaire }]}
                >
                  {ilYA(comparaison.derniere.enregistre_le)}
                </Text>
              </View>
              {comparaison.premiere.bequilles_par_minute !== null &&
              comparaison.derniere.bequilles_par_minute !== null ? (
                <Mesure
                  libelle={t('progres.mesures.bequilles')}
                  avant={arrondir(comparaison.premiere.bequilles_par_minute, 1)}
                  apres={arrondir(comparaison.derniere.bequilles_par_minute, 1)}
                />
              ) : null}
              {comparaison.premiere.silences_tenus !== null &&
              comparaison.derniere.silences_tenus !== null ? (
                <Mesure
                  libelle={t('progres.mesures.silences')}
                  avant={arrondir(comparaison.premiere.silences_tenus)}
                  apres={arrondir(comparaison.derniere.silences_tenus)}
                />
              ) : null}
            </Carte>
          </Animated.View>
        ) : null}
      </Animated.ScrollView>
      <VerreStatut defilement={defilement} />
    </View>
  )
}

/** Cards rise into place once, the first time the page shows; never with reduced motion. */
function useEntree() {
  const reduites = useAnimationsReduites()
  return (rang: number) =>
    reduites ? {} : { entering: FadeInDown.duration(320).delay(40 + rang * 45) }
}

/** The streak on the hero: the run in days, the record, and the seven days of the week. */
function HeroSerie({ serie }: { serie: ResumeProgres['serie'] }) {
  const titre =
    serie.courante === 1
      ? t('progres.serie.jour')
      : serie.courante > 1
        ? t('progres.serie.jours', { n: serie.courante })
        : t('progres.serie.semaine')
  const record =
    serie.record === 0
      ? null
      : serie.record === 1
        ? t('progres.serie.recordUn')
        : t('progres.serie.record', { n: serie.record })
  return (
    <View style={styles.heroOmbre}>
      <View style={styles.hero}>
        <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={rayons.hero} id="progres-serie" />
        <View style={styles.heroHaut}>
          <View style={styles.heroTextes}>
            <Text style={styles.heroTitre} accessibilityRole="header">
              {titre}
            </Text>
            {record ? <Text style={styles.heroCorps}>{record}</Text> : null}
          </View>
          <Bulle taille="petite" calme visage="sourit" />
        </View>
        <View style={styles.semaine}>
          {serie.semaine.map((jour, index) => {
            const aujourdhui = index === serie.semaine.length - 1
            return (
              <View key={jour.jour} style={styles.jour}>
                <View
                  style={[
                    styles.disque,
                    jour.actif ? styles.disqueActif : styles.disqueEteint,
                    aujourdhui && styles.disqueAujourdhui,
                  ]}
                >
                  {jour.actif ? (
                    <Icone
                      sf="flame.fill"
                      material="local-fire-department"
                      taille={17}
                      couleur={couleurs.blanc}
                    />
                  ) : null}
                </View>
                <Text style={[styles.initiale, aujourdhui && styles.initialeAujourdhui]}>
                  {initialeJour(jour.jour)}
                </Text>
              </View>
            )
          })}
        </View>
      </View>
    </View>
  )
}

/**
 * The pace on the night, as the profile of the first minute showed it: the number in large, then
 * a line from posed to pressed with the comfortable zone lit in green and the pace as a gold knob.
 */
function CarteDebit({ valeur, premiere }: { valeur: number; premiere: number | null }) {
  const zone = zoneDebit(valeur)
  const debutZone = positionDebit(DEBIT_ZONE_MIN)
  const finZone = positionDebit(DEBIT_ZONE_MAX)
  return (
    <View style={styles.carteDebit}>
      <Halo couleur={couleurs.or} intensite={0.16} style={styles.haloDebit} />
      <Text style={[styles.etiquette, { color: couleurs.encre3 }]}>{t('progres.debit.titre')}</Text>
      <View style={styles.debitValeur}>
        <Text style={styles.debitChiffre}>{arrondir(valeur)}</Text>
        <Text style={styles.debitUnite}>{t('profil.debit')}</Text>
      </View>
      <View style={styles.jaugeDebit} accessible={false}>
        <View style={styles.piste}>
          <View
            style={[
              styles.zone,
              { left: `${debutZone * 100}%`, width: `${(finZone - debutZone) * 100}%` },
            ]}
          />
        </View>
        <View style={[styles.repere, { left: `${positionDebit(valeur) * 100}%` }]} />
        <Text style={[styles.borne, { left: `${debutZone * 100}%` }]}>{DEBIT_ZONE_MIN}</Text>
        <Text style={[styles.borne, { left: `${finZone * 100}%` }]}>{DEBIT_ZONE_MAX}</Text>
      </View>
      <View style={styles.ligne}>
        {(['pose', 'zone', 'presse'] as const).map((z) => (
          <Text
            key={z}
            style={[
              styles.sousEtiquette,
              {
                flex: 1,
                textAlign: z === 'pose' ? 'left' : z === 'zone' ? 'center' : 'right',
                color: zone === z ? couleurs.blanc : couleurs.encre2,
              },
            ]}
          >
            {t(`progres.debit.${z}`)}
          </Text>
        ))}
      </View>
      {premiere !== null ? (
        <View style={[styles.depuis, styles.depuisNuit]}>
          <Icone
            sf="clock.arrow.circlepath"
            material="history"
            taille={14}
            couleur={couleurs.encre2}
          />
          <Text style={[styles.note, { color: couleurs.encre3 }]}>
            {t('progres.debit.premiere', { debit: arrondir(premiere) })}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

/** Rebecca's grid, axis by axis, this month against the last. */
function CarteGrille({ grille }: { grille: LectureGrille }) {
  const theme = useTheme()
  const sousTitre =
    grille.periode === 'moisDernier'
      ? t('progres.voix.moisDernier')
      : grille.toutNouveau
        ? t('progres.voix.ceMois')
        : t('progres.voix.sousTitre')
  return (
    <Carte style={styles.carte}>
      <View style={styles.enteteCarte}>
        <Etiquette>{t('progres.voix.titre')}</Etiquette>
        <Text style={[styles.sousEtiquette, { color: theme.texteTertiaire }]}>{sousTitre}</Text>
      </View>
      <View style={{ gap: 13 }}>
        {grille.lignes.map((ligne) => {
          const sens = grille.toutNouveau ? null : ligne.sens
          const couleur =
            sens === 'hausse' ? theme.lien : sens === 'baisse' ? couleurs.rouge : couleurs.encre2
          const texte =
            sens === 'hausse'
              ? t('progres.voix.hausse', { n: ligne.delta })
              : sens === 'baisse'
                ? t('progres.voix.baisse', { n: ligne.delta })
                : sens === 'stable'
                  ? t('progres.voix.stable')
                  : sens === 'nouveau'
                    ? t('progres.voix.nouveau')
                    : null
          return (
            <View key={ligne.cle} style={{ gap: 5 }}>
              <View style={styles.enteteCarte}>
                <Text style={[styles.mot, { color: theme.texte }]}>{ligne.nom}</Text>
                {texte ? (
                  <View style={styles.delta}>
                    {sens === 'hausse' || sens === 'baisse' ? (
                      <Icone
                        sf={sens === 'hausse' ? 'arrowtriangle.up.fill' : 'arrowtriangle.down.fill'}
                        material={sens === 'hausse' ? 'arrow-drop-up' : 'arrow-drop-down'}
                        taille={12}
                        couleur={couleur}
                      />
                    ) : null}
                    <Text style={[styles.deltaTexte, { color: couleur }]}>{texte}</Text>
                  </View>
                ) : null}
              </View>
              <View style={[styles.jauge, { backgroundColor: theme.carteDouce }]}>
                <View
                  style={[
                    styles.jaugePleine,
                    {
                      width: `${Math.max(2, Math.min(100, ligne.valeur))}%`,
                      backgroundColor:
                        sens === 'baisse'
                          ? couleurs.rouge
                          : grille.periode === 'moisDernier'
                            ? couleurs.encre2
                            : theme.lien,
                    },
                  ]}
                />
              </View>
            </View>
          )
        })}
      </View>
    </Carte>
  )
}

function Etiquette({ children }: { children: ReactNode }) {
  const theme = useTheme()
  return <Text style={[styles.etiquette, { color: theme.texteSecondaire }]}>{children}</Text>
}

function Chiffre({ valeur, libelle }: { valeur: string; libelle: string }) {
  const theme = useTheme()
  return (
    <View style={styles.chiffre}>
      <Text style={[styles.chiffreValeur, { color: theme.texte }]} numberOfLines={1}>
        {valeur}
      </Text>
      <Text style={[styles.chiffreLibelle, { color: theme.texteSecondaire }]}>{libelle}</Text>
    </View>
  )
}

function Mesure({ libelle, avant, apres }: { libelle: string; avant: string; apres: string }) {
  const theme = useTheme()
  return (
    <View style={styles.ligne}>
      <Text style={[typographie.corps, { color: theme.texteSecondaire, flex: 1 }]}>{libelle}</Text>
      <Text style={[typographie.corpsFort, styles.colonne, { color: theme.texteTertiaire }]}>
        {avant}
      </Text>
      <Text style={[typographie.corpsFort, styles.colonne, { color: theme.texte }]}>{apres}</Text>
    </View>
  )
}

/** The page on its way: its own shape, the title, the hero, the month and the journal. */
function ProgresSquelette() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.contenu,
        { flex: 1, backgroundColor: theme.fond, paddingTop: insets.top + espaces.m },
      ]}
    >
      <Squelette style={styles.pile}>
        <View style={styles.entete}>
          <Os largeur={130} hauteur={30} rayon={rayons.s} />
          <Os largeur={72} hauteur={34} rayon={rayons.pilule} />
        </View>
        <Os hauteur={168} rayon={rayons.hero} />
        <CarteSquelette lignes={2} />
        <CarteSquelette lignes={3} />
      </Squelette>
    </View>
  )
}

/** X1 · Progrès, the first day: what will appear here, and the first gesture that fills it. */
function PremierJour() {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const espaceBarre = useEspaceBarreOnglets()
  const drapeaux = useDrapeaux()
  const ville = drapeaux.data?.ville === true
  return (
    <ScrollView
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[
        styles.vide,
        { paddingTop: insets.top + espaces.xxl, paddingBottom: espaceBarre },
      ]}
    >
      <Bulle taille="moyenne" visage="sourit" style={styles.bulle} />
      <Titre niveau="ecran" centre>
        {t('progres.vide.titre')}
      </Titre>
      <View style={styles.apercus}>
        <Apercu
          libelle={t('progres.vide.apercuDebit')}
          sf="speedometer"
          material="speed"
          teinte="voix"
        />
        {ville ? (
          <Apercu
            libelle={t('progres.vide.apercuParole')}
            sf="waveform"
            material="graphic-eq"
            teinte="ville"
          />
        ) : (
          <Apercu
            libelle={t('progres.vide.apercuBequilles')}
            sf="text.bubble.fill"
            material="chat-bubble"
            teinte="jeu"
          />
        )}
      </View>
      <Bouton
        libelle={t(ville ? 'progres.vide.actionVille' : 'progres.vide.action')}
        style={styles.action}
        onPress={() => (ville ? allerAOnglet('ville') : router.push('/accueil/micro'))}
      />
    </ScrollView>
  )
}

function Apercu({
  libelle,
  sf,
  material,
  teinte,
}: {
  libelle: string
  sf: NomSF
  material: NomMaterial
  teinte: 'voix' | 'jeu' | 'ville'
}) {
  const theme = useTheme()
  const couleur =
    teinte === 'voix'
      ? { fond: theme.sombre ? theme.carteDouce : couleurs.bleuDoux, icone: theme.lien }
      : teinte === 'jeu'
        ? theme.sombre
          ? { fond: couleurs.orangeSurNuitFond, icone: couleurs.orangeSurNuit }
          : { fond: couleurs.orangeDoux, icone: couleurs.orange }
        : theme.sombre
          ? { fond: couleurs.vertSurNuitFond, icone: couleurs.vertSurNuit }
          : { fond: couleurs.vertDoux, icone: couleurs.vert }
  return (
    <Carte style={styles.apercu}>
      <View style={[styles.apercuTuile, { backgroundColor: couleur.fond }]}>
        <Icone sf={sf} material={material} taille={15} couleur={couleur.icone} />
      </View>
      <Text style={[styles.apercuTexte, { color: theme.texteSecondaire, flex: 1 }]}>{libelle}</Text>
    </Carte>
  )
}

const styles = StyleSheet.create({
  racine: { flex: 1 },
  contenu: { paddingHorizontal: espaces.xl, gap: 14 },
  pile: { gap: 14 },
  presse: { opacity: 0.8 },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaces.s,
    marginBottom: 2,
  },
  titre: { letterSpacing: -0.7 },
  pastillePoints: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: espaces.xs,
    borderRadius: rayons.pilule,
  },
  pastilleTexte: { fontFamily: polices.extraBold, fontSize: 14, lineHeight: 18 },
  heroOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.bleu,
    shadowOpacity: 0.28,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  hero: {
    gap: 18,
    padding: espaces.l,
    borderRadius: rayons.hero,
    overflow: 'hidden',
  },
  heroHaut: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroTextes: { flex: 1, gap: 4 },
  heroTitre: {
    fontFamily: polices.extraBold,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.7,
    color: couleurs.blanc,
  },
  heroCorps: { fontFamily: polices.semiBold, fontSize: 13, lineHeight: 18, color: couleurs.encre3 },
  semaine: { flexDirection: 'row', justifyContent: 'space-between' },
  jour: { alignItems: 'center', gap: 6, flex: 1 },
  disque: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disqueActif: { backgroundColor: couleurs.orange },
  disqueEteint: { backgroundColor: couleurs.voile },
  disqueAujourdhui: { borderWidth: 2, borderColor: couleurs.or },
  initiale: { fontFamily: polices.bold, fontSize: 11, lineHeight: 14, color: couleurs.encre2 },
  initialeAujourdhui: { color: couleurs.or },
  carte: { gap: espaces.s, paddingVertical: 18, paddingHorizontal: espaces.l },
  // On a narrow phone the line under the title goes below it rather than squeezing it.
  enteteCarte: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: espaces.s,
    rowGap: 2,
  },
  enteteJournal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: espaces.xxs,
  },
  toutVoir: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  lien: { fontFamily: polices.bold, fontSize: 13.5, lineHeight: 18 },
  etiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  sousEtiquette: { fontFamily: polices.bold, fontSize: 11, lineHeight: 14 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  chiffres: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: espaces.xxs },
  chiffre: { flex: 1, alignItems: 'center', gap: 2 },
  chiffreValeur: {
    fontFamily: polices.extraBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  chiffreLibelle: { fontFamily: polices.bold, fontSize: 10.5, lineHeight: 14, textAlign: 'center' },
  filetVertical: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  mot: { fontFamily: polices.bold, fontSize: 13.5, lineHeight: 18 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  deltaTexte: { fontFamily: polices.extraBold, fontSize: 11.5, lineHeight: 15 },
  jauge: { height: 7, borderRadius: rayons.pilule, overflow: 'hidden' },
  jaugePleine: { height: 7, borderRadius: rayons.pilule },
  depuis: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  note: { fontFamily: polices.semiBold, fontSize: 12.5, lineHeight: 18 },
  carteDebit: {
    borderRadius: rayons.hero,
    padding: espaces.xl,
    gap: espaces.xs,
    overflow: 'hidden',
    backgroundColor: couleurs.bleuNuit,
  },
  haloDebit: { top: -140, right: -140, left: '35%', bottom: '25%' },
  debitValeur: { flexDirection: 'row', alignItems: 'baseline', gap: espaces.s, flexWrap: 'wrap' },
  debitChiffre: {
    fontFamily: polices.extraBold,
    fontSize: 56,
    lineHeight: 62,
    letterSpacing: -2,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  debitUnite: { fontFamily: polices.bold, fontSize: 16, color: couleurs.encre3, flexShrink: 1 },
  jaugeDebit: { height: 44, justifyContent: 'center', marginTop: -espaces.xs },
  piste: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  zone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    opacity: 0.9,
    backgroundColor: couleurs.vertSurNuit,
  },
  repere: {
    position: 'absolute',
    top: 8,
    width: 20,
    height: 20,
    marginLeft: -10,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: couleurs.bleuNuit,
    backgroundColor: couleurs.or,
  },
  borne: {
    position: 'absolute',
    bottom: -4,
    width: 40,
    marginLeft: -20,
    textAlign: 'center',
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    color: couleurs.encre2,
    fontVariant: ['tabular-nums'],
  },
  depuisNuit: { marginTop: espaces.xs },
  colonne: { width: 72, textAlign: 'right' },
  vide: { flexGrow: 1, paddingHorizontal: espaces.xl, alignItems: 'center', gap: espaces.m },
  bulle: { marginBottom: espaces.s },
  apercus: {
    alignSelf: 'stretch',
    gap: espaces.xs,
    marginTop: espaces.l,
    maxWidth: 300,
    width: '100%',
  },
  apercu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: rayons.m,
  },
  apercuTuile: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apercuTexte: { fontFamily: polices.bold, fontSize: 12.5, lineHeight: 17 },
  action: { alignSelf: 'stretch', marginTop: 'auto' },
})
