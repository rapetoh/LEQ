import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  annoterTranscription,
  PART_MIN_PAROLE,
  type ElementTranscription,
  type MomentRetour,
} from '@leq/domaine'
import { DefilementVerre } from '@/components/ui/DefilementVerre'
import { RANGEE_RETOUR } from '@/components/ui/VerreStatut'
import { Bulle } from '@/components/Bulle'
import { ResultatJeu } from '@/components/jeux/ResultatJeu'
import { EcranChargement, EcranErreur } from '@/components/EcransEtat'
import { TuilesMesures } from '@/components/TuilesMesures'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { useMinuteries } from '@/hooks/useMinuteries'
import { useEcranDevant } from '@/hooks/useEcranDevant'
import { t } from '@/i18n/fr'
import { invaliderArene, messageRefus, publierPrise } from '@/services/arene'
import { useDrapeaux } from '@/services/configuration'
import {
  CLE_CARTE,
  CLE_ETAPE_DU_JOUR,
  useRetour,
  type Retour as DonneesRetour,
} from '@/services/parcours'
import { useCarte } from '@/services/parcours'
import { CLE_PROFIL_LECTURE, definirPublierSousPrenom, useProfil } from '@/services/profil'
import { fermeLActe } from '@/services/rythme'
import { compter } from '@/services/usage'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'
import { allerAOnglet, allerVers, type Destination } from '@/services/onglets'

// B5 · Le retour (B5b with the flags off): Bulle answers "d'après l'analyse", never as
// Rebecca. Counts, never a note on the voice. Bulle and her speech card at the top (the outcome,
// then one sentence on the whole take), then the written feedback (2026-11-12): what worked and
// what to take again, each a moment quoted from the take with the second it was said, the
// answer to what the défi's brief promised to look at, and the one thing to try next in a bleu
// nuit card. Then the three tiles, the grid's lines once a grid is published, and what the
// person said, folded, with the filler words marked and the held pauses placed. A quoted moment
// opens it at that second. When the take validated a step, H2 follows on the same screen (the
// gold medal); when it closed an act, the next button opens H3.
//
// A take analysed before the written feedback existed has none of it, and shows no title for
// it: the outcome, the tiles and what was said, as before.

export default function Retour() {
  const params = useLocalSearchParams<{ tentativeId?: string; frais?: string }>()
  const id = typeof params.tentativeId === 'string' ? params.tentativeId : null
  const retour = useRetour(id)
  const router = useRouter()
  const clientRequetes = useQueryClient()

  // A result changes the step of the day and the map.
  useEffect(() => {
    if (retour.data?.resultat) {
      void clientRequetes.invalidateQueries({ queryKey: CLE_ETAPE_DU_JOUR })
      void clientRequetes.invalidateQueries({ queryKey: CLE_CARTE })
    }
  }, [retour.data?.resultat, clientRequetes])

  if (retour.isPending) return <EcranChargement />
  if (retour.isError) {
    return <EcranErreur message={retour.error.message} reessayer={() => void retour.refetch()} />
  }
  if (!retour.data) return <Vide texte={t('retour.introuvable')} />
  if (retour.data.statut !== 'retour_disponible' || !retour.data.mesures) {
    return (
      <Vide
        texte={t('retour.tropTot')}
        action={{
          libelle: t('retour.suivreAnalyse'),
          onPress: () => router.replace(`/analyse/${retour.data?.id}`),
        }}
      />
    )
  }
  // Opened again from the journal, the home or an act, the feedback is a page of history: a way
  // back at the top, and none of the routes that follow a result. Straight after the analysis, or
  // from a notification with nothing beneath it, it keeps them.
  const relu = params.frais !== '1' && router.canGoBack()
  return <ContenuRetour retour={retour.data} relu={relu} />
}

function ContenuRetour({ retour, relu = false }: { retour: DonneesRetour; relu?: boolean }) {
  const theme = useTheme()
  const router = useRouter()
  const devant = useEcranDevant()
  const insets = useSafeAreaInsets()
  const clientRequetes = useQueryClient()
  const { evaluation, etape, resultat } = retour
  // An Arena or duel take is published from here, and only from here: the second, deliberate
  // gesture of chapter 11. Left unpublished, it stays private and the person records again.
  const publique = retour.type === 'arene' || retour.type === 'duel'
  const [publication, setPublication] = useState<{ enCours: boolean; erreur: string | null }>({
    enCours: false,
    erreur: null,
  })
  const publier = async () => {
    setPublication({ enCours: true, erreur: null })
    try {
      await publierPrise(retour.id)
      compter('arene_prise_publiee', { contexte: retour.type })
      invaliderArene(clientRequetes)
      if (devant()) {
        if (retour.type === 'duel' && retour.duel_id) router.replace(`/duel/${retour.duel_id}`)
        else allerAOnglet('arene')
      }
    } catch (erreur) {
      setPublication({ enCours: false, erreur: messageRefus(erreur) })
    }
  }
  const carte = useCarte()
  // With La Ville the map of défis is gone: no button leads back to it from a first take.
  const ville = useDrapeaux().data?.ville === true
  const suivante = etape
    ? (carte.data
        ?.flatMap((a) => a.etapes)
        .find((e) => e.ordre_global === etape.ordre_global + 1) ?? null)
    : null
  const mesures = retour.mesures!

  useEffect(() => {
    compter('retour_ouvert', { type: retour.type, resultat: resultat ?? 'sans' })
    if (resultat === 'etape_validee') compter('defi_valide')
  }, [retour.id, retour.type, resultat])
  const sousNotes = evaluation ? Object.entries(evaluation.sous_notes) : []
  const noteVisible =
    evaluation && evaluation.note_totale !== null && evaluation.note_max !== null
      ? t('defi.resultat.grille', {
          note: formaterNombre(evaluation.note_totale),
          max: formaterNombre(evaluation.note_max),
        })
      : null

  const redaction = evaluation?.redaction ?? null
  const focusDefi = etape?.defi.focus?.trim() ? etape.defi.focus.trim() : null

  // What was said, as paragraphs, with the fillers and the held pauses the analysis placed.
  const paragraphes = useMemo(
    () =>
      retour.transcription && retour.transcription.mots.length > 0
        ? annoterTranscription(retour.transcription, {
            bequilles: mesures.mots_bequilles.occurrences,
            silences: mesures.silences.positions,
          })
        : [],
    [retour.transcription, mesures],
  )
  const [dit, setDit] = useState(false)
  const [cible, setCible] = useState<{ t: number; mots: number } | null>(null)
  const defilement = useRef<ScrollView>(null)
  const hautDit = useRef(0)
  const hautParagraphes = useRef(new Map<number, number>())
  const minuteries = useMinuteries()
  const attente = useRef<(() => void) | null>(null)
  const surlignage = useMemo(() => motsSurlignes(paragraphes, cible), [paragraphes, cible])

  /** Opens what was said and brings the quoted words into view, once they are laid out. */
  const allerAuMoment = (moment: MomentRetour) => {
    const nouvelle = { t: moment.t, mots: motsDeLaCitation(moment.citation) }
    setDit(true)
    setCible(nouvelle)
    const paragraphe = motsSurlignes(paragraphes, nouvelle).paragraphe
    if (paragraphe === null) return
    attente.current?.()
    const essayer = (restants: number) => {
      const y = hautParagraphes.current.get(paragraphe)
      if (y !== undefined) {
        defilement.current?.scrollTo({
          y: Math.max(0, hautDit.current + y - espaces.xxl),
          animated: true,
        })
      } else if (restants > 0) {
        attente.current = minuteries.apres(60, () => essayer(restants - 1))
      }
    }
    essayer(20)
  }

  // A game played out loud: the game's own result heads the feedback, and the bubble says what
  // it did to the step.
  const jeu = etape?.defi.format === 'jeu' ? etape.defi.jeu : null
  const resultatJeu = jeu ? retour.jeu : null

  let titre: string
  let corps: string | null = null
  if (resultatJeu && etape) {
    titre = etape.defi.titre
    corps =
      resultat === 'etape_validee'
        ? t('jeux.valide', { points: etape.defi.points })
        : t('jeux.nonValide')
  } else if (publique) {
    titre = t(retour.type === 'duel' ? 'retour.titreDuel' : 'retour.titreArene')
    corps = retour.type === 'duel' ? null : t('retour.corpsArene')
  } else if (resultat === 'etape_validee') {
    titre = t('defi.resultat.reussi')
    corps = [etape?.defi.titre, noteVisible].filter(Boolean).join(' · ')
  } else if (resultat === 'etape_echouee') {
    titre = t('defi.resultat.echoue')
    corps = t('defi.resultat.echoueCorps')
  } else if (!etape) {
    // The first take answers no défi: nothing waits for a grid.
    titre = t('prise.surtitre')
  } else {
    // No verdict on this défi: the title and the feedback below say everything there is.
    titre = etape.defi.titre
  }

  const actions: { libelle: string; cible: Destination; variante?: 'secondaire' | 'texte' }[] = []
  if (publique) {
    // The buttons below are the publish gesture, not a route.
  } else if (resultat === 'etape_validee' && etape) {
    if (fermeLActe(retour)) {
      actions.push({ libelle: t('commun.continuer'), cible: `/acte/${etape.acte_id}/traverse` })
    } else if (suivante) {
      actions.push({
        libelle: t('defi.resultat.suivant', { titre: suivante.defi.titre }),
        cible: `/defi/${suivante.id}`,
      })
      actions.push({
        libelle: t('defi.resultat.carte'),
        cible: { onglet: 'defis' },
        variante: 'texte',
      })
    } else {
      actions.push({ libelle: t('defi.resultat.carte'), cible: { onglet: 'defis' } })
    }
    if (!suivante || fermeLActe(retour)) {
      actions.push({
        libelle: t('defi.versAujourdhui'),
        cible: { onglet: 'aujourdhui' },
        variante: 'texte',
      })
    }
  } else if (resultat === 'etape_echouee' && etape) {
    if (etape.rattrapage_propose) {
      actions.push({
        libelle: t('defi.resultat.exerciceDabord'),
        cible: `/defi/${etape.id}/rattrapage`,
      })
    } else {
      actions.push({ libelle: t('defi.resultat.retenter'), cible: `/defi/${etape.id}` })
    }
    actions.push({
      libelle: t('defi.versAujourdhui'),
      cible: { onglet: 'aujourdhui' },
      variante: 'texte',
    })
  } else {
    actions.push({ libelle: t('defi.versAujourdhui'), cible: { onglet: 'aujourdhui' } })
    if (!ville) {
      actions.push({
        libelle: t('defi.resultat.carte'),
        cible: { onglet: 'defis' },
        variante: 'texte',
      })
    }
  }

  // The judge's remarks read the same take from the text alone. Under a written feedback they
  // repeat it in other words, or disagree with it, in the same card: the written feedback wins.
  const remarques = redaction ? [] : (evaluation?.hors_grille ?? [])
  // The grid's own lists, once a grid is published. The written feedback says the same things
  // with the person's words, so a list shows only where the feedback has nothing of its kind.
  const axes = redaction?.levier ? [] : (evaluation?.axes_travail ?? [])
  const pointsForts =
    redaction && redaction.forces.length > 0 ? [] : (evaluation?.points_forts ?? [])
  const nomDe = (cle: string) => retour.criteres[cle] ?? cle
  const ombre = theme.sombre ? null : styles.ombre

  return (
    <View style={styles.racine}>
      <DefilementVerre
        ref={defilement}
        rangee={relu}
        style={{ backgroundColor: theme.fond }}
        contentContainerStyle={[
          styles.contenu,
          {
            paddingTop: insets.top + (relu ? RANGEE_RETOUR + espaces.xs : espaces.l),
            paddingBottom: insets.bottom + espaces.l,
          },
        ]}
      >
        {resultat === 'etape_validee' ? (
          <View style={styles.medailleBloc}>
            <View style={[styles.halo, { backgroundColor: theme.voixDoux }]}>
              <View style={[styles.medaille, { backgroundColor: theme.voix }]}>
                <Icone sf="checkmark" material="check" taille={30} couleur={couleurs.bleuNuit} />
              </View>
            </View>
          </View>
        ) : null}

        {jeu && resultatJeu ? (
          <View style={[styles.jeu, { backgroundColor: theme.hero }]}>
            <ResultatJeu
              mecanique={jeu.mecanique}
              resultat={resultatJeu}
              {...(jeu.mecanique === 'sans_euh' ? { vies: jeu.vies } : {})}
              {...(jeu.mecanique === 'sans_euh' || jeu.mecanique === 'mots_imposes'
                ? { minimumParoleS: Math.round(jeu.duree_s * PART_MIN_PAROLE) }
                : {})}
            />
          </View>
        ) : null}

        <View style={styles.entete}>
          <Bulle taille="petite" />
          <View style={styles.parole}>
            <Text style={[styles.surtitre, { color: theme.texteTertiaire }]}>
              {t('retour.surtitre')}
            </Text>
            <View style={[styles.bulleCarte, { backgroundColor: theme.carte }, ombre]}>
              <Text style={[styles.titre, { color: theme.texte }]} accessibilityRole="header">
                {titre}
              </Text>
              {corps ? (
                <Text style={[styles.corps, { color: theme.texteSecondaire }]}>{corps}</Text>
              ) : null}
              {redaction && redaction.bilan !== '' ? (
                <Text style={[styles.bilan, { color: theme.texte }]}>{redaction.bilan}</Text>
              ) : null}
              {remarques.map((remarque) => (
                <Text
                  key={remarque.sujet + remarque.remarque}
                  style={[styles.corps, { color: theme.texteSecondaire }]}
                >
                  {remarque.remarque}
                </Text>
              ))}
            </View>
          </View>
        </View>

        {redaction && redaction.forces.length > 0 ? (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={[styles.etiquette, { color: theme.succes }]}>
              {t('retour.pointsForts')}
            </Text>
            {redaction.forces.map((moment) => (
              <Moment
                key={`${moment.t}-${moment.titre}`}
                moment={moment}
                couleur={theme.succes}
                onPress={paragraphes.length > 0 ? () => allerAuMoment(moment) : null}
              />
            ))}
          </View>
        ) : null}

        {redaction && redaction.a_reprendre.length > 0 ? (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={[styles.etiquette, { color: theme.accent }]}>
              {t('retour.aReprendre')}
            </Text>
            {redaction.a_reprendre.map((moment) => (
              <Moment
                key={`${moment.t}-${moment.titre}`}
                moment={moment}
                couleur={theme.accent}
                onPress={paragraphes.length > 0 ? () => allerAuMoment(moment) : null}
              />
            ))}
          </View>
        ) : null}

        {/* The brief promised « Le retour regardera : ton débit ». Same mark, same words. */}
        {redaction?.focus && focusDefi ? (
          <View style={[styles.focus, { backgroundColor: theme.carteDouce }]}>
            <View style={[styles.focusIcone, { backgroundColor: theme.lien }]}>
              <Icone sf="scope" material="gps-fixed" taille={20} couleur={couleurs.blanc} />
            </View>
            <View style={styles.focusTexte}>
              <Text accessibilityRole="header" style={[styles.focusTitre, { color: theme.lien }]}>
                {majuscule(focusDefi)}
              </Text>
              <Text style={[styles.focusCorps, { color: theme.texte }]}>{redaction.focus}</Text>
            </View>
          </View>
        ) : null}

        {redaction?.levier ? (
          <View
            style={[
              styles.levier,
              { backgroundColor: theme.sombre ? theme.heroCarte : theme.hero },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[styles.levierEtiquette, { color: theme.voix }]}
            >
              {t('retour.prochainePrise')}
            </Text>
            <Text style={[styles.levierTitre, { color: theme.heroTexte }]}>
              {redaction.levier.titre}
            </Text>
            <Text style={[styles.levierCorps, { color: theme.heroTexteSecondaire }]}>
              {redaction.levier.conseil}
            </Text>
          </View>
        ) : null}

        <TuilesMesures mesures={mesures} />

        {axes.length > 0 ? (
          <View style={[styles.levier, { backgroundColor: theme.hero }]}>
            <Text style={[styles.levierEtiquette, { color: theme.voix }]}>{t('retour.axes')}</Text>
            <Text style={[styles.levierTitre, { color: theme.heroTexte }]}>
              {nomDe(axes[0]!.critere)}
            </Text>
            {axes.slice(1).map((axe, index) => (
              <Text
                key={`${axe.critere}-${index}`}
                style={[styles.levierCorps, { color: theme.heroTexteSecondaire }]}
              >
                {nomDe(axe.critere)}
              </Text>
            ))}
          </View>
        ) : null}

        {pointsForts.length > 0 ? (
          <View style={[styles.reussites, { backgroundColor: couleurs.vertDoux }]}>
            <Text style={[styles.reussitesEtiquette, { color: couleurs.vert }]}>
              {t('retour.pointsForts')}
            </Text>
            {pointsForts.map((point, index) => (
              <View key={`${point.critere}-${index}`} style={styles.reussite}>
                <View style={[styles.puce, { backgroundColor: couleurs.vert }]} />
                <Text style={[styles.reussiteTexte, { color: couleurs.vert }]}>
                  {nomDe(point.critere)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {sousNotes.length > 0 ? (
          <View style={[styles.grille, { backgroundColor: theme.carte }, ombre]}>
            <View style={styles.ligne}>
              <Text style={[styles.grilleEtiquette, { color: theme.lien, flex: 1 }]}>
                {t('defi.resultat.entendu')}
              </Text>
            </View>
            {sousNotes.map(([cle, sousNote]) => {
              const atteint = sousNote.max > 0 && sousNote.score / sousNote.max >= 0.8
              return (
                <View key={cle} style={styles.ligne}>
                  <View
                    style={[
                      styles.marqueur,
                      { backgroundColor: atteint ? theme.voix : theme.carteDouce },
                    ]}
                  >
                    {atteint ? (
                      <Icone
                        sf="checkmark"
                        material="check"
                        taille={12}
                        couleur={couleurs.bleuNuit}
                      />
                    ) : (
                      <View style={[styles.tiret, { backgroundColor: theme.texteTertiaire }]} />
                    )}
                  </View>
                  <Text style={[styles.critere, { color: theme.texteSecondaire, flex: 1 }]}>
                    {nomDe(cle)}
                  </Text>
                  <Text
                    style={[
                      styles.sousNote,
                      { color: atteint ? couleurs.rouge : theme.texteTertiaire },
                    ]}
                  >
                    {t('defi.resultat.sousNote', {
                      score: formaterNombre(sousNote.score),
                      max: formaterNombre(sousNote.max),
                    })}
                  </Text>
                </View>
              )
            })}
          </View>
        ) : null}

        {paragraphes.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: dit }}
            onPress={() => setDit((ouvert) => !ouvert)}
            style={({ pressed }) => [styles.dit, pressed && { opacity: 0.85 }]}
          >
            <Text style={[typographie.corpsFort, { color: theme.lien }]}>
              {dit ? t('retour.ditMasquer') : t('retour.dit')}
            </Text>
            <Icone
              sf={dit ? 'chevron.up' : 'chevron.down'}
              material={dit ? 'expand-less' : 'expand-more'}
              taille={16}
              couleur={theme.lien}
            />
          </Pressable>
        ) : null}

        {dit && paragraphes.length > 0 ? (
          <View
            style={[styles.transcription, { backgroundColor: theme.carte }, ombre]}
            onLayout={(evenement) => {
              hautDit.current = evenement.nativeEvent.layout.y
            }}
          >
            {paragraphes.map((paragraphe, p) => (
              <Text
                key={p}
                onLayout={(evenement) =>
                  hautParagraphes.current.set(p, evenement.nativeEvent.layout.y)
                }
                style={[styles.paragraphe, { color: theme.texte }]}
              >
                {paragraphe.map((element, i) => (
                  <Fragment key={i}>
                    {i > 0 ? ' ' : null}
                    <Element element={element} surligne={surlignage.cles.has(`${p}:${i}`)} />
                  </Fragment>
                ))}
              </Text>
            ))}
            <Text style={[typographie.petit, { color: theme.texteTertiaire }]}>
              {t('retour.malEntendus')}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {publique ? (
            <>
              {retour.type === 'arene' ? <ChoixPrenom /> : null}
              {publication.erreur ? (
                <Text style={[typographie.corps, { color: theme.accent }]}>
                  {publication.erreur}
                </Text>
              ) : null}
              <Bouton
                libelle={t(retour.type === 'duel' ? 'retour.envoyerDuel' : 'retour.publierArene')}
                chargement={publication.enCours}
                onPress={() => void publier()}
              />
              {retour.type === 'arene' ? (
                <Bouton
                  libelle={t('retour.garderPourMoi')}
                  variante="blanc"
                  onPress={() => allerAOnglet('arene')}
                />
              ) : null}
            </>
          ) : relu ? null : (
            actions.map((action) => (
              <Bouton
                key={action.libelle}
                libelle={action.libelle}
                variante={action.variante ?? 'principal'}
                onPress={() => allerVers(action.cible, 'replace')}
              />
            ))
          )}
        </View>
      </DefilementVerre>
      {relu ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('commun.retour')}
          onPress={() => router.back()}
          hitSlop={8}
          style={[
            styles.retourHaut,
            { top: insets.top + espaces.xs, backgroundColor: theme.carte },
          ]}
        >
          <Icone sf="chevron.left" material="chevron-left" taille={18} couleur={theme.texte} />
        </Pressable>
      ) : null}
    </View>
  )
}

/**
 * One moment of the take: what happened, the person's words with the second they were said,
 * and why it counts. A tap opens what was said at that second.
 */
function Moment({
  moment,
  couleur,
  onPress,
}: {
  moment: MomentRetour
  couleur: string
  onPress: (() => void) | null
}) {
  const theme = useTheme()
  const contenu = (
    <View style={[styles.moment, { backgroundColor: theme.carte }, !theme.sombre && styles.ombre]}>
      <Text style={[styles.momentTitre, { color: theme.texte }]}>{moment.titre}</Text>
      <View style={[styles.citation, { borderLeftColor: couleur }]}>
        <Text style={[styles.instant, { color: theme.texteTertiaire }]}>{instantDe(moment.t)}</Text>
        <Text style={[styles.citationTexte, { color: theme.texte }]}>
          {t('retour.citation', { texte: moment.citation })}
        </Text>
      </View>
      <Text style={[styles.corps, { color: theme.texteSecondaire }]}>{moment.explication}</Text>
    </View>
  )
  if (!onPress) return contenu
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('retour.voirMoment')}
      onPress={onPress}
      style={({ pressed }) => [pressed && { opacity: 0.85 }]}
    >
      {contenu}
    </Pressable>
  )
}

/** A word of what was said, or a held pause between two words. */
function Element({ element, surligne }: { element: ElementTranscription; surligne: boolean }) {
  const theme = useTheme()
  if (element.genre === 'silence') {
    return (
      <Text style={[styles.silence, { color: theme.texteTertiaire }]}>
        {t('retour.silence', { duree: formaterNombre(element.duree_s) })}
      </Text>
    )
  }
  // A plain word stays a string inside the paragraph: one native text per marked word only.
  if (!element.bequille && !surligne) return <>{element.texte}</>
  return (
    <Text
      style={[
        surligne && { backgroundColor: theme.voixDoux },
        element.bequille && [styles.bequille, { color: theme.accent }],
        element.bequille && !surligne && { backgroundColor: theme.accentDoux },
      ]}
    >
      {element.texte}
    </Text>
  )
}

/** « 0:42 », the second a quote starts at. */
export function instantDe(secondes: number): string {
  const entieres = Math.max(0, Math.floor(secondes))
  return t('retour.instant', {
    minutes: Math.floor(entieres / 60),
    secondes: String(entieres % 60).padStart(2, '0'),
  })
}

/** How many written words the first piece of a quote holds: that many are lit in what was said. */
export function motsDeLaCitation(citation: string): number {
  const premier = citation.split('…')[0] ?? citation
  return premier.split(/\s+/u).filter((mot) => mot !== '').length
}

/**
 * The words of what was said that a tapped moment lights: from the word said at `t`, that many
 * words, pauses skipped. Answers their keys (`paragraphe:element`) and the paragraph they start
 * in, null when no word was said at that second.
 */
export function motsSurlignes(
  paragraphes: readonly (readonly ElementTranscription[])[],
  cible: { t: number; mots: number } | null,
): { cles: Set<string>; paragraphe: number | null } {
  const cles = new Set<string>()
  if (!cible) return { cles, paragraphe: null }
  let depart: number | null = null
  let restants = cible.mots
  paragraphes.forEach((paragraphe, p) => {
    paragraphe.forEach((element, i) => {
      if (element.genre !== 'mot' || restants <= 0) return
      if (depart === null) {
        if (element.debut_s === null || Math.abs(element.debut_s - cible.t) > 0.011) return
        depart = p
      }
      cles.add(`${p}:${i}`)
      restants -= 1
    })
  })
  return { cles, paragraphe: depart }
}

/** « ton débit » under the brief, « Ton débit » as a title here. */
function majuscule(texte: string): string {
  return texte.charAt(0).toLocaleUpperCase('fr-FR') + texte.slice(1)
}

/**
 * C2, at the moment of publishing: under whose name the passage goes into the Arena. The switch
 * of Réglages, offered where the choice is actually made, and written on the profile at once so
 * the ranking and the podium read the same thing.
 */
function ChoixPrenom() {
  const theme = useTheme()
  const clientRequetes = useQueryClient()
  const profil = useProfil()
  const [enCours, setEnCours] = useState(false)
  const valeur = profil.data?.publier_sous_prenom === true
  if (!profil.data) return null
  return (
    <View style={[styles.choix, { backgroundColor: theme.carte, borderColor: theme.bordure }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typographie.corpsFort, { color: theme.texte }]}>
          {t('reglages.voix.publierPrenom')}
        </Text>
        <Text style={[typographie.petit, { color: theme.texteSecondaire }]}>
          {t('reglages.voix.publierPrenomDetail')}
        </Text>
      </View>
      <Switch
        value={valeur}
        disabled={enCours}
        onValueChange={(nouvelle) => {
          setEnCours(true)
          void definirPublierSousPrenom(nouvelle)
            .then(() => clientRequetes.invalidateQueries({ queryKey: CLE_PROFIL_LECTURE }))
            .catch((erreur: unknown) => console.warn('retour: choix du prénom', erreur))
            .finally(() => setEnCours(false))
        }}
        trackColor={{ true: theme.lien, false: theme.bordure }}
      />
    </View>
  )
}

function Vide({
  texte,
  action,
}: {
  texte: string
  action?: { libelle: string; onPress: () => void }
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.contenu,
        styles.centre,
        {
          backgroundColor: theme.fond,
          paddingTop: insets.top + espaces.xl,
          paddingBottom: insets.bottom + espaces.xl,
        },
      ]}
    >
      <Bulle taille="moyenne" calme />
      <Text style={[typographie.corps, styles.texteCentre, { color: theme.texteSecondaire }]}>
        {texte}
      </Text>
      <View style={styles.actions}>
        {action ? <Bouton libelle={action.libelle} onPress={action.onPress} /> : null}
        <Bouton
          libelle={t('defi.versAujourdhui')}
          variante={action ? 'texte' : 'principal'}
          onPress={() => allerAOnglet('aujourdhui')}
        />
      </View>
    </View>
  )
}

/** "25" or "12,5": French decimal comma through Intl. */
export function formaterNombre(valeur: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(valeur)
}

const styles = StyleSheet.create({
  racine: { flex: 1 },
  retourHaut: {
    position: 'absolute',
    left: espaces.xl,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jeu: { borderRadius: rayons.hero, paddingVertical: espaces.xl, paddingHorizontal: espaces.l },
  choix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.m,
    padding: espaces.m,
    borderRadius: rayons.xl,
    borderWidth: 1,
  },
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: 14 },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  texteCentre: { textAlign: 'center' },
  // The mockup's card shadow: 0 1px 2px at seven percent.
  ombre: Platform.select({
    ios: {
      shadowColor: couleurs.bleuNuit,
      shadowOpacity: 0.07,
      shadowRadius: 2,
      shadowOffset: { width: 0, height: 1 },
    },
    android: { elevation: 1 },
    default: {},
  }) as ViewStyle,
  medailleBloc: { alignItems: 'center', paddingTop: espaces.s },
  halo: { padding: 10, borderRadius: 47 },
  medaille: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entete: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  parole: { flex: 1, gap: 6 },
  surtitre: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.84,
    textTransform: 'uppercase',
  },
  bulleCarte: {
    paddingVertical: espaces.m,
    paddingHorizontal: 18,
    borderTopLeftRadius: 4,
    borderTopRightRadius: rayons.xxl,
    borderBottomRightRadius: rayons.xxl,
    borderBottomLeftRadius: rayons.xxl,
    gap: espaces.xs,
  },
  titre: { fontFamily: polices.bold, fontSize: 16.5, lineHeight: 24 },
  corps: { fontFamily: polices.medium, fontSize: 14, lineHeight: 21 },
  bilan: { fontFamily: polices.semiBold, fontSize: 15, lineHeight: 22 },
  section: { gap: 10 },
  etiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  moment: {
    paddingVertical: espaces.m,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.xxl,
    gap: 10,
  },
  momentTitre: { fontFamily: polices.bold, fontSize: 16, lineHeight: 22 },
  citation: { borderLeftWidth: 3, paddingLeft: espaces.s, paddingVertical: 2, gap: 2 },
  instant: {
    fontFamily: polices.bold,
    fontSize: 11.5,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
  },
  citationTexte: { fontFamily: polices.semiBold, fontSize: 15, lineHeight: 22 },
  focus: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 18,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.xxl,
  },
  focusIcone: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusTexte: { flex: 1, gap: 4 },
  focusTitre: { fontFamily: polices.extraBold, fontSize: 13.5, lineHeight: 18 },
  focusCorps: { fontFamily: polices.medium, fontSize: 14, lineHeight: 21 },
  dit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: espaces.xs,
  },
  transcription: {
    paddingVertical: espaces.m,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.xxl,
    gap: espaces.s,
  },
  paragraphe: { fontFamily: polices.medium, fontSize: 15, lineHeight: 24 },
  bequille: { fontFamily: polices.bold },
  silence: { fontFamily: polices.semiBold, fontSize: 13 },
  levier: { padding: espaces.l, borderRadius: rayons.xxxl, gap: espaces.s },
  levierEtiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  levierTitre: { fontFamily: polices.extraBold, fontSize: 23, lineHeight: 27, letterSpacing: -0.5 },
  levierCorps: { fontFamily: polices.medium, fontSize: 14, lineHeight: 22 },
  reussites: {
    paddingVertical: espaces.s,
    paddingHorizontal: espaces.m,
    borderRadius: rayons.l,
    gap: espaces.xs,
  },
  reussitesEtiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  reussite: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  puce: { width: 8, height: 8, borderRadius: 4 },
  reussiteTexte: { fontFamily: polices.semiBold, fontSize: 13, lineHeight: 18, flex: 1 },
  grille: {
    paddingVertical: espaces.m,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.xxl,
    gap: 10,
  },
  grilleEtiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  marqueur: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiret: { width: 8, height: 2.5, borderRadius: 2 },
  critere: { fontFamily: polices.bold, fontSize: 13, lineHeight: 18 },
  sousNote: { fontFamily: polices.extraBold, fontSize: 12.5, lineHeight: 16 },
  actions: { marginTop: 'auto', gap: 10, paddingTop: espaces.l, alignSelf: 'stretch' },
})
