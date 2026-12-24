import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { Debat, MomentDebrief, TourDebat, VerdictDebat } from '@leq/domaine'

import { DefilementVerre } from '@/components/ui/DefilementVerre'
import { Avatar } from '@/components/Avatar'
import { Bulle } from '@/components/Bulle'
import { Couronne } from '@/components/Couronne'
import { EcranChargement, EcranErreur } from '@/components/EcransEtat'
import { PortraitRetor } from '@/components/PortraitRetor'
import { PortraitRebecca } from '@/components/Rebecca'
import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { Titre } from '@/components/ui/Titre'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { chargerTranscription, messageRefus, useDebat } from '@/services/debat'
import { urlAvatar } from '@/services/photo'
import { useProfil } from '@/services/profil'
import { Icone } from '@/components/ui/Icone'
import { useBarreEtatClaire } from '@/components/BarreEtat'
import { FondSombre } from '@/theme/FondSombre'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// E4 · Le débrief. Written from the text of the debate and never from its sound, because there
// is no sound kept anywhere (chapter 2). The screen says so, at the bottom, in one line.
//
// It opens on who won, said as the analysis's verdict and never as Rebecca's, then the moments
// that decided it: each one titled, quoted from the transcript, and followed by why it counted.
// A moment is one tap from the turn it quotes, since the text is all that is kept of the debate.
// Then the one thing to work on. Notes written before 2026-10-11 have none of this: they carry
// only plain sentences (`moments`) and a single `axe`, and they render as they did.

/** The worker writes the note a moment after the debate ends; the screen waits for it. */
const INTERVALLE_MS = 4000
/** After this many tries the note is not coming, and saying so beats a spinner that never ends. */
const ESSAIS_MAX = 30
/** How long the quoted turn stays lit once the screen has scrolled to it. */
const SURLIGNAGE_MS = 2200

export default function Debrief() {
  const theme = useTheme()
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const minuteries = useMinuteries()
  const { debatId = '' } = useLocalSearchParams<{ debatId: string }>()
  const debat = useDebat(debatId)
  const profil = useProfil()
  const debrief = debat.data?.debrief ?? null

  const [essais, setEssais] = useState(0)
  const [relire, setRelire] = useState(false)
  const [cible, setCible] = useState<number | null>(null)
  const defilement = useRef<ScrollView>(null)
  const hautTranscription = useRef(0)
  const hautTours = useRef(new Map<number, number>())
  const rafraichir = debat.refetch
  // Read at once, the debate being over: the count of turns sits under the title, a tapped
  // moment opens the debate at its turn, and a debate where nobody spoke offers nothing to reread.
  const transcription = useQuery({
    queryKey: ['transcription_debat', debatId],
    queryFn: () => chargerTranscription(debatId),
    enabled: debatId !== '',
    staleTime: 60_000,
  })

  useEffect(() => {
    if (debrief !== null || debat.isError || essais >= ESSAIS_MAX) return
    return minuteries.chaque(INTERVALLE_MS, () => {
      setEssais((precedents) => precedents + 1)
      void rafraichir()
    })
  }, [debrief, debat.isError, essais, rafraichir, minuteries])

  useEffect(() => {
    if (cible === null) return
    return minuteries.apres(SURLIGNAGE_MS, () => setCible(null))
  }, [cible, minuteries])

  /** Opens the debate and brings the quoted turn into view, once it has been laid out. */
  const allerAuTour = (numero: number) => {
    setRelire(true)
    setCible(numero)
    const essayer = (restants: number) => {
      const y = hautTours.current.get(numero)
      if (y !== undefined) {
        defilement.current?.scrollTo({
          y: Math.max(0, hautTranscription.current + y - espaces.xxl),
          animated: true,
        })
      } else if (restants > 0) {
        minuteries.apres(60, () => essayer(restants - 1))
      }
    }
    essayer(20)
  }

  if (debat.isPending) return <EcranChargement />
  if (debat.isError || !debat.data) {
    return (
      <EcranErreur message={messageRefus(debat.error)} reessayer={() => void debat.refetch()} />
    )
  }

  const verdict = debrief?.verdict ?? null
  const reel = debrief !== null && !debrief.provisoire && debrief.moments.length > 0
  const tours = transcription.data ?? []
  const titre = !debrief
    ? t('debat.debriefEnCours')
    : verdict
      ? titreVerdict(verdict)
      : t('debat.debriefTitre')
  const levier =
    debrief?.levier ??
    (debrief && debrief.axe !== '' ? { titre: null, conseil: debrief.axe } : null)

  return (
    <FondSombre>
      <DefilementVerre
        nuit
        ref={defilement}
        style={{ backgroundColor: theme.hero }}
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.xl, paddingBottom: insets.bottom + espaces.xxl },
        ]}
      >
        <View style={styles.entete}>
          <Bulle
            taille="moyenne"
            visage={!debrief ? 'attend' : verdict?.vainqueur === 'retor' ? 'parle' : 'sourit'}
            calme
          />
          <Text style={[typographie.etiquette, styles.majuscules, { color: theme.voix }]}>
            {t('debat.titre')}
          </Text>
          <Titre niveau="ecran" surFondSombre centre>
            {titre}
          </Titre>
          {debrief && debrief.bilan !== '' ? (
            <Text style={[typographie.corps, styles.centre, { color: theme.heroTexte }]}>
              {debrief.bilan}
            </Text>
          ) : null}
          <Text style={[typographie.petit, styles.centre, { color: theme.heroTexteSecondaire }]}>
            {t('debat.debriefCitation', { texte: debat.data.these_texte })}
          </Text>
          {debrief && tours.length > 0 ? (
            <Text style={[styles.meta, { color: theme.heroTexteSecondaire }]}>
              {t(tours.length === 1 ? 'debat.debriefMetaUnTour' : 'debat.debriefMeta', {
                minutes: minutesDuDebat(debat.data),
                tours: tours.length,
              })}
            </Text>
          ) : null}
        </View>

        {!debrief ? (
          <Text style={[typographie.corps, styles.centre, { color: theme.heroTexteSecondaire }]}>
            {essais >= ESSAIS_MAX ? t('debat.debriefTarde') : t('debat.debriefEnCoursDetail')}
          </Text>
        ) : debrief.provisoire ? (
          <Carte teinte="sombre" style={styles.bloc}>
            <Text style={[typographie.corps, { color: theme.heroTexteSecondaire }]}>
              {t('debat.debriefProvisoire')}
            </Text>
          </Carte>
        ) : debrief.moments.length === 0 ? (
          <Carte teinte="sombre" style={styles.bloc}>
            <Text style={[typographie.corps, { color: theme.heroTexteSecondaire }]}>
              {t('debat.debriefVide')}
            </Text>
          </Carte>
        ) : (
          <>
            {verdict ? (
              <FaceAFace
                verdict={verdict}
                prenom={profil.data?.prenom ?? null}
                photo={urlAvatar(profil.data?.avatar_chemin)}
              />
            ) : null}

            <Text style={[styles.section, { color: theme.voix }]}>{t('debat.debriefMoments')}</Text>
            {debrief.moments_cites.length > 0
              ? debrief.moments_cites.map((moment, index) => (
                  <Moment
                    key={index}
                    moment={moment}
                    locuteur={tours.find((tour) => tour.numero === moment.tour)?.locuteur ?? null}
                    onPress={() => allerAuTour(moment.tour)}
                  />
                ))
              : debrief.moments.map((moment, index) => (
                  <Carte key={index} teinte="sombre" style={styles.bloc}>
                    <Text style={[typographie.corps, { color: theme.heroTexte }]}>{moment}</Text>
                  </Carte>
                ))}

            {levier ? (
              <Carte teinte="voix" style={[styles.bloc, styles.levier]}>
                <Text style={[styles.etiquetteLevier, { color: theme.texteSecondaire }]}>
                  {levier.titre ? t('debat.debriefLevier') : t('debat.debriefAxe')}
                </Text>
                {levier.titre ? (
                  <Text style={[typographie.titreSection, { color: theme.texte }]}>
                    {levier.titre}
                  </Text>
                ) : null}
                <Text
                  style={[
                    levier.titre ? typographie.corps : typographie.corpsFort,
                    { color: theme.texte },
                  ]}
                >
                  {levier.conseil}
                </Text>
              </Carte>
            ) : null}
          </>
        )}

        {reel ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/rebecca')}
            style={({ pressed }) => [
              styles.rebecca,
              { borderColor: theme.heroBordure },
              pressed && { opacity: 0.85 },
            ]}
          >
            <PortraitRebecca taille={40} />
            <Text style={[typographie.corpsFort, styles.rebeccaTexte, { color: theme.heroTexte }]}>
              {t('rebecca.titre')}
            </Text>
            <Icone
              sf="chevron.right"
              material="chevron-right"
              taille={16}
              couleur={theme.heroTexteSecondaire}
            />
          </Pressable>
        ) : null}

        {/* A debate where nobody spoke has nothing to read again. */}
        {tours.length === 0 ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={() => setRelire((ouvert) => !ouvert)}
            style={({ pressed }) => [styles.relire, pressed && { opacity: 0.85 }]}
          >
            <Text style={[typographie.corpsFort, { color: theme.voix }]}>
              {relire ? t('debat.debriefMasquer') : t('debat.debriefRelire')}
            </Text>
            <Icone
              sf={relire ? 'chevron.up' : 'chevron.down'}
              material={relire ? 'expand-less' : 'expand-more'}
              taille={16}
              couleur={theme.voix}
            />
          </Pressable>
        )}

        {relire ? (
          <View
            style={styles.transcription}
            onLayout={(evenement) => {
              hautTranscription.current = evenement.nativeEvent.layout.y
            }}
          >
            {tours.map((tour) => (
              <Tour
                key={tour.numero}
                tour={tour}
                eclaire={tour.numero === cible}
                onLayout={(y) => hautTours.current.set(tour.numero, y)}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.actions}>
          <Bouton
            libelle={t('debat.debriefAutre')}
            onPress={() => router.replace('/face-a-face')}
          />
          <Bouton
            libelle={t('commun.retour')}
            variante="secondaire"
            // Back to the Arène, where the face-à-face's door is (it was on Moi until December).
            onPress={() => allerAOnglet('arene')}
          />
        </View>
      </DefilementVerre>
    </FondSombre>
  )
}

function titreVerdict(verdict: VerdictDebat): string {
  if (verdict.vainqueur === 'personne') return t('debat.debriefGagne')
  if (verdict.vainqueur === 'retor') return t('debat.debriefPerdu')
  return t('debat.debriefEgalite')
}

/** From the first word to the close, in whole minutes, never zero. */
function minutesDuDebat(debat: Debat): number {
  const fin = Date.parse(debat.termine_le ?? debat.derniere_activite_le)
  const debut = Date.parse(debat.commence_le)
  const secondes = Number.isFinite(fin - debut) ? (fin - debut) / 1000 : 0
  return Math.max(1, Math.round(secondes / 60))
}

/**
 * The two sides of the table, the winner crowned, and the reason under them. The verdict is
 * labelled as the analysis's own, so nobody takes it for Rebecca's judgement.
 */
function FaceAFace({
  verdict,
  prenom,
  photo,
}: {
  verdict: VerdictDebat
  prenom: string | null
  photo: string | null
}) {
  const theme = useTheme()
  return (
    <Carte teinte="sombre" style={styles.verdict}>
      <View style={styles.cotes}>
        <Cote nom={t('debat.toi')} couronne={verdict.vainqueur === 'personne'}>
          <Avatar prenom={prenom} uri={photo} taille={52} />
        </Cote>
        <Text style={[styles.vs, { color: theme.heroTexteSecondaire }]}>{t('duel.vsSigle')}</Text>
        <Cote nom={t('debat.retor')} couronne={verdict.vainqueur === 'retor'}>
          <PortraitRetor taille={52} />
        </Cote>
      </View>
      <View style={[styles.separateur, { backgroundColor: theme.heroBordure }]} />
      <Text style={[styles.section, { color: theme.voix }]}>{t('debat.debriefVerdict')}</Text>
      <Text style={[typographie.corps, { color: theme.heroTexte }]}>{verdict.raison}</Text>
    </Carte>
  )
}

function Cote({
  nom,
  couronne,
  children,
}: {
  nom: string
  couronne: boolean
  children: React.ReactNode
}) {
  const theme = useTheme()
  return (
    <View style={styles.cote}>
      <View style={styles.couronne}>{couronne ? <Couronne taille={28} /> : null}</View>
      <View style={[styles.siege, couronne && { borderColor: couleurs.or }]}>{children}</View>
      <Text
        style={[
          typographie.corpsFort,
          { color: couronne ? theme.heroTexte : theme.heroTexteSecondaire },
        ]}
      >
        {nom}
      </Text>
    </View>
  )
}

/** One moment: what kind it is, who said the quoted words and when, the words, and why. */
function Moment({
  moment,
  locuteur,
  onPress,
}: {
  moment: MomentDebrief
  locuteur: TourDebat['locuteur'] | null
  onPress: () => void
}) {
  const theme = useTheme()
  const force = moment.genre === 'force'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('debat.debriefVoirMoment')}
      onPress={onPress}
      style={({ pressed }) => [pressed && { opacity: 0.9 }]}
    >
      <Carte teinte="sombre" style={styles.moment}>
        <View style={styles.ligneMoment}>
          <View
            style={[styles.puce, { backgroundColor: force ? VERT_PUCE.fond : ORANGE_PUCE.fond }]}
          >
            <Icone
              sf={force ? 'arrow.up.right' : 'arrow.uturn.backward'}
              material={force ? 'north-east' : 'undo'}
              taille={11}
              couleur={force ? VERT_PUCE.texte : ORANGE_PUCE.texte}
            />
            <Text
              style={[styles.puceTexte, { color: force ? VERT_PUCE.texte : ORANGE_PUCE.texte }]}
            >
              {force ? t('debat.debriefForce') : t('debat.debriefAReprendre')}
            </Text>
          </View>
          {locuteur ? (
            <Text style={[styles.meta, { color: theme.heroTexteSecondaire }]}>
              {t(locuteur === 'retor' ? 'debat.debriefTourRetor' : 'debat.debriefTourToi', {
                numero: moment.tour,
              })}
            </Text>
          ) : null}
        </View>
        <Text style={[typographie.titreCarte, { color: theme.heroTexte }]}>{moment.titre}</Text>
        <View
          style={[
            styles.citation,
            { borderLeftColor: locuteur === 'retor' ? couleurs.or : couleurs.encre3 },
          ]}
        >
          <Text style={[typographie.corps, styles.citationTexte, { color: couleurs.encreClair }]}>
            {t('debat.debriefCitation', { texte: moment.citation })}
          </Text>
        </View>
        <Text style={[typographie.corps, { color: theme.heroTexteSecondaire }]}>
          {moment.explication}
        </Text>
      </Carte>
    </Pressable>
  )
}

function Tour({
  tour,
  eclaire,
  onLayout,
}: {
  tour: TourDebat
  eclaire: boolean
  onLayout: (y: number) => void
}) {
  const theme = useTheme()
  const retor = tour.locuteur === 'retor'
  return (
    <View
      onLayout={(evenement) => onLayout(evenement.nativeEvent.layout.y)}
      style={[
        styles.tour,
        retor
          ? { borderColor: theme.heroBordure }
          : { borderColor: 'transparent', backgroundColor: 'rgba(255, 189, 89, 0.14)' },
        eclaire && { borderColor: couleurs.or, borderWidth: 2 },
      ]}
    >
      <Text style={[styles.locuteur, { color: retor ? couleurs.or : couleurs.encre3 }]}>
        {retor ? t('debat.retor') : t('debat.toi')}
      </Text>
      <Text style={[typographie.corps, { color: couleurs.blanc }]}>{tour.texte}</Text>
    </View>
  )
}

const VERT_PUCE = { fond: couleurs.vertSurNuitFond, texte: couleurs.vertSurNuit }
const ORANGE_PUCE = { fond: couleurs.orangeSurNuitFond, texte: couleurs.orangeSurNuit }

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.s },
  entete: { alignItems: 'center', gap: espaces.xs, marginBottom: espaces.s },
  centre: { textAlign: 'center' },
  majuscules: { textTransform: 'uppercase' },
  meta: {
    fontFamily: polices.semiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  section: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginTop: espaces.xs,
  },
  bloc: { gap: espaces.xxs },
  verdict: { gap: espaces.s, paddingTop: espaces.m },
  cotes: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: espaces.l },
  cote: { alignItems: 'center', gap: espaces.xxs, minWidth: 84 },
  couronne: { height: 22, justifyContent: 'flex-end' },
  siege: { borderRadius: rayons.pilule, borderWidth: 2, borderColor: 'transparent', padding: 2 },
  vs: {
    fontFamily: polices.extraBold,
    fontSize: 13,
    letterSpacing: 1.2,
    marginBottom: 34,
  },
  separateur: { height: StyleSheet.hairlineWidth, marginVertical: espaces.xxs },
  moment: { gap: espaces.xs },
  ligneMoment: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  puce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: rayons.pilule,
    paddingHorizontal: espaces.xs,
    paddingVertical: 3,
  },
  puceTexte: {
    fontFamily: polices.extraBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  citation: { borderLeftWidth: 3, paddingLeft: espaces.s, paddingVertical: 2 },
  citationTexte: { fontFamily: polices.semiBold },
  levier: { marginTop: espaces.xs, gap: espaces.xs },
  etiquetteLevier: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  rebecca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    borderWidth: 1,
    borderRadius: rayons.xl,
    padding: espaces.s,
    marginTop: espaces.s,
  },
  rebeccaTexte: { flex: 1 },
  relire: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: espaces.s,
  },
  transcription: { gap: espaces.s },
  tour: {
    borderWidth: 1,
    borderRadius: rayons.l,
    paddingHorizontal: espaces.m,
    paddingVertical: espaces.s,
    gap: 3,
  },
  locuteur: {
    fontFamily: polices.extraBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  actions: { marginTop: 'auto', paddingTop: espaces.l, gap: espaces.s },
})
