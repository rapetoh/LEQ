import type { DuelVue, LigneClassement } from '@leq/domaine'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import Animated from 'react-native-reanimated'
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'

import { Avatar, AvatarsDuel } from '@/components/Avatar'
import { PorteCompte } from '@/components/PorteCompte'
import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { ControleLecture } from '@/components/ControleLecture'
import { Couronne } from '@/components/Couronne'
import { EnteteEcran } from '@/components/EnteteEcran'
import { Appui } from '@/components/ui/Appui'
import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { CarteSquelette, Os, Squelette } from '@/components/ui/Squelette'
import { Degrade } from '@/components/ui/Degrade'
import { Icone } from '@/components/ui/Icone'
import { Fondu, PhotoVivante, type ArretFondu } from '@/components/ui/Photo'
import { useDefilement, VerreStatut } from '@/components/ui/VerreStatut'
import { Titre } from '@/components/ui/Titre'
import { useLectureDeLEcran } from '@/hooks/useLectureDeLEcran'
import { t } from '@/i18n/fr'
import {
  invaliderArene,
  jourDuSujet,
  messageRefus,
  retirerMaPrise,
  useClassement,
  useCorpsSansSujet,
  useDernierSujetClos,
  useMaPrise,
  useMesDuels,
  useSujet,
} from '@/services/arene'
import { useActualisation } from '@/services/actualisation'
import { useEstAnonyme, versCompte } from '@/services/compte'
import { useDebatAReprendre, useMesDebats, useQuotaDebats } from '@/services/debat'
import { useConfiguration, useDrapeaux } from '@/services/configuration'
import { dureeCourte, maintenant } from '@/services/delai'
import { badgeDuel, ligneEtat, nomAdversaire } from '@/services/duelVue'
import { minutesDe } from '@/services/rythme'
import { lecteur, urlSignee } from '@/services/lecture'
import { urlAvatar } from '@/services/photo'
import { useProfil } from '@/services/profil'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// C1 to C4 · L'Arène. Three toggles at the top: the subject of the moment, the duels, the
// face-à-face. The subject runs seven days: you speak, then you hear the others and you vote.
// The others stay veiled until you have spoken yourself. The duels are private and their
// verdict comes from the analysis.

type Onglet = 'sujet' | 'duels' | 'face'

const IMAGE_RETOR = require('../../../assets/arene/retor.jpg')
const RAYON_HEROS = 26
/** Rétor clear in the middle, night under the words. */
const FONDU_RETOR: readonly ArretFondu[] = [
  [0, 0.15],
  [0.25, 0],
  [0.6, 0.15],
  [0.85, 0.85],
  [1, 1],
]

export default function Arene() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const espaceBarre = useEspaceBarreOnglets()
  const { defilement, surDefilement } = useDefilement()
  const drapeaux = useDrapeaux()
  const sujetActif = drapeaux.data?.arene === true
  const duelsActifs = drapeaux.data?.duels === true
  const faceActif = drapeaux.data?.face_a_face === true
  const onglets: Onglet[] = [
    ...(sujetActif ? (['sujet'] as const) : []),
    ...(duelsActifs ? (['duels'] as const) : []),
    ...(faceActif ? (['face'] as const) : []),
  ]
  const [choisi, setOnglet] = useState<Onglet>('sujet')
  // A part switched off while it was open gives way to the first part still on.
  const onglet: Onglet = onglets.includes(choisi) ? choisi : (onglets[0] ?? 'sujet')
  const classement = useClassement()
  const duels = useMesDuels(duelsActifs)
  const orateurs = classement.data?.classement.length ?? 0
  const duelsEnCours = (duels.data ?? []).filter((d) => d.statut === 'ouvert').length
  const pastille =
    onglet === 'sujet' && orateurs > 0
      ? orateurs === 1
        ? t('arene.orateurUn')
        : t('arene.orateurs', { nombre: orateurs })
      : (onglet === 'duels' || !sujetActif) && duelsEnCours > 0
        ? duelsEnCours === 1
          ? t('duel.enCoursUn')
          : t('duel.enCours', { n: duelsEnCours })
        : null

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
        contentContainerStyle={[styles.contenu, { paddingBottom: espaceBarre }]}
      >
        <EnteteEcran
          titre={t('arene.titre')}
          droite={
            pastille ? (
              <View style={[styles.pastille, { backgroundColor: theme.accentDoux }]}>
                <View style={[styles.point, { backgroundColor: couleurs.orange }]} />
                <Text style={[styles.pastilleTexte, { color: couleurs.rouge }]}>{pastille}</Text>
              </View>
            ) : undefined
          }
        />
        <View style={styles.sections}>
          {sujetActif && onglets.length > 1 ? (
            <View
              style={[
                styles.bascule,
                { backgroundColor: theme.carte },
                !theme.sombre && styles.basculeOmbre,
              ]}
            >
              {onglets.map((cle) => {
                const actif = onglet === cle
                return (
                  <Pressable
                    key={cle}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: actif }}
                    onPress={() => setOnglet(cle)}
                    style={[
                      styles.onglet,
                      actif && {
                        backgroundColor: theme.sombre ? theme.carteDouce : couleurs.bleuNuit,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.libelleOnglet,
                        { color: actif ? couleurs.blanc : theme.texteSecondaire },
                      ]}
                    >
                      {cle === 'sujet'
                        ? t('arene.ongletSujet')
                        : cle === 'duels'
                          ? t('arene.ongletDuels')
                          : t('arene.ongletFace')}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          ) : null}
          {sujetActif ? (
            onglet === 'sujet' ? (
              <Sujet />
            ) : onglet === 'duels' ? (
              <Duels />
            ) : (
              <PorteFaceAFace />
            )
          ) : (
            // Without the week's subject the Arena is two doors, both in view: Rétor, who is always
            // there to answer, then the duel with a friend.
            <>
              {faceActif ? <PorteFaceAFace /> : null}
              {duelsActifs ? <Duels /> : null}
            </>
          )}
        </View>
      </Animated.ScrollView>
      <VerreStatut defilement={defilement} />
    </View>
  )
}

type Ecoute = { prise: string; etat: 'chargement' | 'lecture'; depuis?: number } | null

/** C1, C2, C3: the subject, then what you can do with it depending on whether you have spoken. */
function Sujet() {
  const theme = useTheme()
  const router = useRouter()
  const clientRequetes = useQueryClient()
  const configuration = useConfiguration()
  const sujet = useSujet()
  const corpsSansSujet = useCorpsSansSujet()
  const maPrise = useMaPrise(sujet.data?.id ?? null)
  const anonyme = useEstAnonyme()
  const classement = useClassement()
  // One player for the whole tab: a tap plays or stops, and a take still decoding takes no
  // second tap. The same control sits on the hero and on every line the person may hear.
  const [ecoute, setEcoute] = useState<Ecoute>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [retrait, setRetrait] = useState(false)
  useLectureDeLEcran()
  const ecouter = async (priseId: string, chemin: string) => {
    if (ecoute?.prise === priseId) {
      if (ecoute.etat === 'chargement') return
      lecteur.arreter()
      setEcoute(null)
      return
    }
    setMessage(null)
    setEcoute({ prise: priseId, etat: 'chargement' })
    try {
      if (await lecteur.jouer(urlSignee(chemin), () => setEcoute(null)))
        setEcoute({ prise: priseId, etat: 'lecture', depuis: maintenant() })
    } catch (erreur) {
      console.warn('arène: lecture impossible', erreur)
      setEcoute(null)
      setMessage(t('arene.lectureEchouee'))
    }
  }
  const retirer = (priseId: string) => {
    Alert.alert(t('arene.retirerTitre'), t('arene.retirerCorps'), [
      { text: t('arene.retirerGarder'), style: 'cancel' },
      {
        text: t('arene.retirerConfirmer'),
        style: 'destructive',
        onPress: () => {
          setRetrait(true)
          lecteur.arreter()
          setEcoute(null)
          void retirerMaPrise(priseId)
            .then(() => invaliderArene(clientRequetes))
            .catch((erreur: unknown) => setMessage(messageRefus(erreur)))
            .finally(() => setRetrait(false))
        },
      },
    ])
  }
  const jours = configuration.data?.duree_sujet_arene_jours ?? 7
  const reglement = (configuration.data?.reglement_concours ?? '').trim()
  const points = configuration.data?.points_par_vote ?? 5

  if (sujet.isPending) {
    return (
      <Squelette style={styles.squelette}>
        <Os hauteur={236} rayon={rayons.hero} />
        <Os largeur={140} hauteur={14} />
        <CarteSquelette lignes={2} />
        <CarteSquelette lignes={2} />
      </Squelette>
    )
  }
  if (!sujet.data) {
    // Between two subjects, the week that just ended is still worth opening.
    return (
      <View style={styles.squelette}>
        <Carte teinte="douce" style={styles.bloc}>
          <Text style={[typographie.titreCarte, { color: theme.texte }]}>
            {t('arene.aucunSujetTitre')}
          </Text>
          {corpsSansSujet ? (
            <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
              {corpsSansSujet}
            </Text>
          ) : null}
        </Carte>
        <PodiumPasse />
      </View>
    )
  }

  const prise = maPrise.data ?? null
  const parle = prise !== null
  const lignes = classement.data?.classement ?? []
  const mienne = lignes.find((ligne) => ligne.moi) ?? null
  const autres = lignes.filter((ligne) => !ligne.moi).length
  const audible = Boolean(prise?.chemin_audio) && !prise?.audio_supprime_le
  // A place is a place once a vote exists; before that the first line is only the first person
  // who spoke, and a crown on it would be a ranking nobody made.
  const votes = lignes.some((ligne) => ligne.votes > 0)
  const votesOuverts = parle && prise.statut === 'publiee' && autres >= 2
  const dureeMienne = dureeCourte(mienne?.duree_s)

  return (
    <>
      <View style={styles.heroOmbre}>
        <View style={styles.hero}>
          <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={26} id="arene" />
          <View style={styles.ligne}>
            <Text style={[styles.heroEtiquette, { flex: 1 }]}>
              {votesOuverts ? t('arene.votesOuverts') : t('arene.sujetSemaine')}
            </Text>
            <Text style={styles.heroEtiquette}>
              {t('arene.jour', { jour: jourDuSujet(sujet.data, jours), total: jours })}
            </Text>
          </View>
          <Text style={styles.heroTitre}>{sujet.data.texte}</Text>
          {/* A week worth a prize says so, with its rules one tap away; never one without the
              other, a contest without rules is not one. A prize is Rebecca's own words, up to 80
              characters: it gets a block of its own, where a long one wraps cleanly. */}
          {sujet.data.prix && reglement !== '' ? (
            <Pressable
              style={styles.prix}
              accessibilityRole="link"
              accessibilityLabel={`${t('arene.aGagnerEtiquette')}, ${sujet.data.prix}. ${t('arene.reglement')}`}
              onPress={() => router.push('/arene/reglement')}
            >
              <View style={styles.prixIcone}>
                <Icone
                  sf="trophy.fill"
                  material="emoji-events"
                  taille={16}
                  couleur={couleurs.bleuNuit}
                />
              </View>
              <View style={styles.prixTextes}>
                <Text style={styles.heroEtiquette}>{t('arene.aGagnerEtiquette')}</Text>
                <Text style={styles.prixTexte}>{sujet.data.prix}</Text>
                <Text style={styles.prixLien}>{t('arene.reglement')}</Text>
              </View>
            </Pressable>
          ) : null}
          {sujet.data.consigne && !parle ? (
            <Text style={[styles.heroCorps, { color: couleurs.encre3 }]}>
              {sujet.data.consigne}
            </Text>
          ) : null}
          {!parle ? (
            <>
              <Bouton
                variante="or"
                libelle={t('arene.enregistrer', { minutes: minutesDe(sujet.data.duree_max_s) })}
                onPress={() => router.push(anonyme ? versCompte('arene') : '/arene/prise')}
              />
              {anonyme ? <PorteCompte raison="arene" surFondSombre /> : null}
            </>
          ) : (
            <>
              <View style={styles.heroEtat}>
                <View style={styles.ligne}>
                  {prise.statut === 'publiee' ? (
                    <View style={styles.coche}>
                      <Icone
                        sf="checkmark"
                        material="check"
                        taille={12}
                        couleur={couleurs.bleuNuit}
                      />
                    </View>
                  ) : null}
                  <Text style={[styles.libelleEtat, { color: couleurs.or, flex: 1 }]}>
                    {prise.statut === 'publiee'
                      ? t('arene.passageDedans')
                      : prise.statut === 'retiree'
                        ? t('arene.passageRetire')
                        : t('arene.signalee')}
                  </Text>
                  {dureeMienne ? <Text style={styles.heroDuree}>{dureeMienne}</Text> : null}
                </View>
                {prise.statut !== 'publiee' ? (
                  <Text style={[styles.heroCorps, { color: couleurs.encre3 }]}>
                    {prise.statut === 'retiree'
                      ? t('arene.passageRetireDetail')
                      : t('arene.signaleeDetail')}
                  </Text>
                ) : null}
              </View>
              {prise.statut !== 'retiree' ? (
                <View style={styles.rangee}>
                  {audible ? (
                    <Bouton
                      variante="secondaire"
                      surFondSombre
                      style={{ flex: 1 }}
                      libelle={
                        ecoute?.prise === prise.id ? t('arene.arreter') : t('arene.reecouter')
                      }
                      onPress={() => void ecouter(prise.id, prise.chemin_audio!)}
                    />
                  ) : null}
                  <Bouton
                    variante="secondaire"
                    surFondSombre
                    style={{ flex: 1 }}
                    libelle={t('arene.retirer')}
                    chargement={retrait}
                    onPress={() => retirer(prise.id)}
                  />
                </View>
              ) : null}
              {prise.statut === 'publiee' ? (
                votesOuverts ? (
                  <Bouton
                    variante="or"
                    libelle={t('arene.ecouterEtVoter', { points })}
                    onPress={() => router.push('/arene/voter')}
                  />
                ) : (
                  <Text style={styles.heroNote}>
                    {autres === 0 ? t('arene.seulPassage') : t('arene.encoreUnPassage')}
                  </Text>
                )
              ) : null}
            </>
          )}
        </View>
      </View>

      {message ? (
        <Text style={[typographie.petit, { color: theme.texteSecondaire, textAlign: 'center' }]}>
          {message}
        </Text>
      ) : null}

      {lignes.length > 0 ? (
        <View style={styles.section}>
          {/* Nobody has been voted for yet: the order is the order of arrival, so the list is
              what it is, the passages of the week. Crowns and places come with the votes. */}
          <Titre niveau="section">
            {votes ? t('arene.classement') : t('arene.passagesSemaine')}
          </Titre>
          <Carte style={styles.liste}>
            {lignes.map((ligne, index) => (
              <LigneClassementVue
                key={ligne.prise_id}
                ligne={ligne}
                premiere={index === 0}
                classe={votes}
                ecoute={ecoute}
                onEcouter={
                  ligne.chemin_audio
                    ? () => void ecouter(ligne.prise_id, ligne.chemin_audio!)
                    : null
                }
              />
            ))}
          </Carte>
        </View>
      ) : null}

      <PodiumPasse />
    </>
  )
}

/** One line of the ranking: the rank, the person, the votes, and the passage to hear. */
function LigneClassementVue({
  ligne,
  premiere,
  classe,
  ecoute,
  onEcouter,
}: {
  ligne: LigneClassement
  premiere: boolean
  /** True once a vote exists: the line then carries its place and its count. */
  classe: boolean
  ecoute: Ecoute
  onEcouter: (() => void) | null
}) {
  const theme = useTheme()
  const etat = ecoute?.prise === ligne.prise_id ? ecoute.etat : 'inactif'
  const duree = dureeCourte(ligne.duree_s)
  return (
    <View
      style={[
        styles.ligne,
        styles.lignePadding,
        !premiere && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.bordure },
      ]}
    >
      {classe ? <Rang rang={ligne.rang} /> : null}
      <Avatar
        prenom={ligne.pseudonyme ? null : ligne.nom}
        uri={urlAvatar(ligne.avatar)}
        taille={36}
      />
      <View style={styles.ligneTexte}>
        <Text style={[styles.nomLigne, { color: theme.texte }]} numberOfLines={1}>
          {ligne.moi ? t('arene.ligneToi', { nom: ligne.nom }) : ligne.nom}
        </Text>
        {duree ? (
          <Text style={[typographie.petit, { color: theme.texteSecondaire }]}>{duree}</Text>
        ) : null}
      </View>
      {classe ? (
        <View style={styles.compteur}>
          <Text style={[styles.compteurNombre, { color: theme.lien }]}>{ligne.votes}</Text>
          <Text style={[styles.compteurLibelle, { color: theme.texteTertiaire }]}>
            {ligne.votes <= 1 ? t('arene.voteLibelle') : t('arene.votesLibelle')}
          </Text>
        </View>
      ) : null}
      {onEcouter ? (
        <ControleLecture
          etat={etat}
          depuis={ecoute?.prise === ligne.prise_id ? (ecoute.depuis ?? null) : null}
          dureeS={ligne.duree_s}
          onPress={onEcouter}
          diametre={42}
          libelle={ligne.moi ? t('arene.ecouterMonPassage') : t('arene.ecouterPassage')}
        />
      ) : null}
    </View>
  )
}

/**
 * The rank. The first three wear a crown, gold, silver and bronze, with their number beside it,
 * the way a podium is read at a glance; from the fourth on, the number alone.
 */
const COURONNES: Readonly<Record<number, { fond: string; encre: string }>> = {
  1: { fond: couleurs.or, encre: couleurs.bleuNuit },
  2: { fond: '#C9D1DC', encre: couleurs.bleuNuit },
  3: { fond: '#D9A074', encre: couleurs.bleuNuit },
}

function Rang({ rang }: { rang: number }) {
  const theme = useTheme()
  const couronne = COURONNES[rang]
  return (
    <View style={styles.rangBloc} accessibilityLabel={t('arene.rang', { rang })}>
      {couronne ? (
        <View style={[styles.couronne, { backgroundColor: couronne.fond }]}>
          <Icone sf="crown.fill" material="emoji-events" taille={13} couleur={couronne.encre} />
        </View>
      ) : null}
      <Text style={[styles.rangTexte, { color: couronne ? theme.texte : theme.texteTertiaire }]}>
        {rang}
      </Text>
    </View>
  )
}

/**
 * C8 entry: the week that just closed, one tap away, as long as one has closed. A row, not a
 * card with a button in it: the whole thing is the gesture, the crown says what it opens, and
 * the subject says which week. The outlined button it replaces drew bleu nuit on bleu nuit.
 */
function PodiumPasse() {
  const theme = useTheme()
  const router = useRouter()
  const dernier = useDernierSujetClos()
  const sujet = dernier.data
  if (!sujet) return null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('arene.podiumSemaineDerniere')} : ${sujet.texte}`}
      onPress={() => router.push(`/arene/podium/${sujet.id}`)}
      style={({ pressed }) => [pressed && { opacity: 0.85 }]}
    >
      <Carte teinte="sombre" style={styles.podium}>
        <Couronne taille={38} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.podiumSurtitre, { color: theme.voix }]}>
            {t('arene.podiumSemaineDerniere')}
          </Text>
          <Text style={styles.podiumSujet} numberOfLines={2}>
            {`«\u202f${sujet.texte}\u202f»`}
          </Text>
        </View>
        <Icone sf="chevron.right" material="chevron-right" taille={16} couleur={couleurs.encre3} />
      </Carte>
    </Pressable>
  )
}

/**
 * The door to the face-à-face, inside the Arena, where people look for it. The screen behind the
 * button prepares a session; this one answers « what is this, and what have I done with it ».
 *
 * It used to be a pale card, a sentence and a button, with two thirds of the screen empty under
 * them. Everything on it now is the person's own: the sessions their month has left, a session
 * still open, and the debates they have held, each opening its own debrief. Someone who has
 * never held one reads instead what happens in three lines, and that is the only text that goes
 * away as soon as it is no longer true for them.
 */
export function PorteFaceAFace() {
  const theme = useTheme()
  const router = useRouter()
  const anonyme = useEstAnonyme()
  const quota = useQuotaDebats()
  const reprise = useDebatAReprendre()
  const mesDebats = useMesDebats()
  const restantes = quota.data?.restants ?? null
  const aReprendre = reprise.data ?? null
  // A session still open is the one on the resume card, not a past debate.
  const passes = (mesDebats.data ?? []).filter((debat) => debat.statut !== 'ouverte')

  return (
    <>
      <View style={[styles.heros, { backgroundColor: theme.hero }]}>
        <View style={styles.retorImage}>
          <PhotoVivante source={IMAGE_RETOR} amplitude={0.04} />
          <Fondu couleur={couleurs.bleuNuit} arrets={FONDU_RETOR} />
        </View>
        <View style={styles.herosContenu}>
          <Text style={[styles.etiquetteOr, { color: couleurs.or }]}>
            {t('debat.contradicteur')}
          </Text>
          <Text style={[styles.herosTitre, { color: couleurs.blanc }]}>{t('debat.retor')}</Text>
          <Text style={[typographie.corps, { color: theme.heroTexteSecondaire }]}>
            {t('debat.porteDetail')}
          </Text>
          <Bouton
            libelle={aReprendre ? t('debat.reprendre') : t('debat.commencer')}
            relief
            onPress={() =>
              router.push(
                anonyme
                  ? versCompte('debat')
                  : aReprendre
                    ? `/face-a-face/${aReprendre.id}`
                    : '/face-a-face',
              )
            }
            desactive={!anonyme && restantes === 0 && aReprendre === null}
            style={styles.herosBouton}
          />
          {anonyme ? (
            <PorteCompte raison="debat" surFondSombre />
          ) : restantes !== null ? (
            <Text
              style={[typographie.petit, styles.texteCentre, { color: theme.heroTexteSecondaire }]}
            >
              {restantes === 0
                ? t('debat.aucuneSession')
                : restantes === 1
                  ? t('debat.sessionRestante')
                  : t('debat.sessionsRestantes', { restantes: String(restantes) })}
            </Text>
          ) : null}
        </View>
      </View>

      {passes.length > 0 ? (
        <>
          <Text style={[styles.etiquetteListe, { color: theme.texteSecondaire }]}>
            {t('debat.mesDebats')}
          </Text>
          {passes.map((debat) => (
            <Pressable
              key={debat.id}
              accessibilityRole="button"
              onPress={() => router.push(`/face-a-face/${debat.id}/debrief`)}
              style={({ pressed }) => [pressed && { opacity: 0.85 }]}
            >
              <Carte style={styles.debatPasse}>
                <View style={styles.debatTexte}>
                  <Text style={[typographie.corpsFort, { color: theme.texte }]} numberOfLines={2}>
                    {`«\u202f${debat.these_texte}\u202f»`}
                  </Text>
                  <Text style={[typographie.petit, { color: theme.texteTertiaire }]}>
                    {t('debat.debatLigne', {
                      date: dateCourte(debat.commence_le),
                      minutes: String(Math.max(1, Math.round(debat.secondes_parlees / 60))),
                    })}
                  </Text>
                </View>
                <Icone
                  sf="chevron.right"
                  material="chevron-right"
                  taille={16}
                  couleur={couleurs.encre2}
                />
              </Carte>
            </Pressable>
          ))}
        </>
      ) : !anonyme ? (
        <>
          <Text style={[styles.etiquetteListe, { color: theme.texteSecondaire }]}>
            {t('debat.commentCaMarche')}
          </Text>
          {(['etape1', 'etape2', 'etape3'] as const).map((cle, index) => (
            <View key={cle} style={styles.etape}>
              <View style={[styles.etapeNumero, { borderColor: theme.bordure }]}>
                <Text style={[styles.etapeChiffre, { color: theme.lien }]}>{index + 1}</Text>
              </View>
              <Text
                style={[typographie.corps, styles.etapeTexte, { color: theme.texteSecondaire }]}
              >
                {t(`debat.${cle}`)}
              </Text>
            </View>
          ))}
        </>
      ) : null}
    </>
  )
}

/** « 19 septembre », as a person writes a date they are scanning. */
function dateCourte(iso: string): string {
  const quand = new Date(iso)
  if (Number.isNaN(quand.getTime())) return ''
  return quand.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

/** C4: the duels in progress and the finished ones, each with the person on the other side. */
function Duels() {
  const anonyme = useEstAnonyme()
  const router = useRouter()
  const duels = useMesDuels()

  if (duels.isPending) {
    return (
      <Squelette style={styles.squelette}>
        <Os hauteur={56} rayon={rayons.pilule} />
        <CarteSquelette lignes={2} />
        <CarteSquelette lignes={2} />
      </Squelette>
    )
  }
  const liste = duels.data ?? []
  const enCours = liste.filter((d) => d.statut === 'ouvert')
  const passes = liste.filter((d) => d.statut !== 'ouvert')

  return (
    <>
      <CarteDefi
        anonyme={anonyme}
        onPress={() => router.push(anonyme ? versCompte('duel') : '/duel/nouveau')}
      />
      {enCours.length > 0 ? <ListeDuels titre={t('duel.enCoursSection')} duels={enCours} /> : null}
      {passes.length > 0 ? <ListeDuels titre={t('duel.passesSection')} duels={passes} /> : null}
    </>
  )
}

/**
 * The duel's door, drawn as a versus: the person on the left, the friend still to invite on the
 * right, the orange « VS » between them. The whole card opens the challenge.
 */
function CarteDefi({ anonyme, onPress }: { anonyme: boolean; onPress: () => void }) {
  const theme = useTheme()
  const profil = useProfil()
  return (
    <Appui
      vibre
      echelle={0.98}
      accessibilityRole="button"
      accessibilityLabel={t('duel.nouveauTitre')}
      onPress={onPress}
      style={[styles.heros, styles.defi, { backgroundColor: theme.hero }]}
    >
      <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={RAYON_HEROS} id="defi" />
      <View style={styles.versus}>
        <View style={[styles.cadreAvatar, { borderColor: couleurs.or }]}>
          <Avatar
            prenom={profil.data?.prenom ?? null}
            uri={urlAvatar(profil.data?.avatar_chemin)}
            taille={76}
          />
        </View>
        <View style={styles.vs}>
          <Text style={styles.vsTexte}>{t('duel.vsSigle')}</Text>
        </View>
        <View style={[styles.cadreAvatar, styles.place, { borderColor: theme.heroBordure }]}>
          <Icone
            sf="person.fill.badge.plus"
            material="person-add"
            taille={30}
            couleur={couleurs.encre3}
          />
        </View>
      </View>
      <View style={styles.defiBas}>
        <View style={styles.defiTextes}>
          <Text style={[styles.herosTitre, styles.defiTitre, { color: couleurs.blanc }]}>
            {t('duel.nouveauTitre')}
          </Text>
          <Text style={[typographie.corps, { color: theme.heroTexteSecondaire }]}>
            {t('duel.sujetAide')}
          </Text>
        </View>
        <View style={[styles.fleche, { backgroundColor: theme.accent }]}>
          <Icone sf="arrow.right" material="arrow-forward" taille={20} couleur={couleurs.blanc} />
        </View>
      </View>
      {anonyme ? <PorteCompte raison="duel" surFondSombre /> : null}
    </Appui>
  )
}

function ListeDuels({ titre, duels }: { titre: string; duels: DuelVue[] }) {
  const theme = useTheme()
  return (
    <Carte style={styles.liste}>
      <Text style={[styles.etiquetteListe, { color: theme.texteTertiaire }]}>{titre}</Text>
      {duels.map((duel, index) => (
        <LigneDuel key={duel.id} duel={duel} premiere={index === 0} />
      ))}
    </Carte>
  )
}

function LigneDuel({ duel, premiere }: { duel: DuelVue; premiere: boolean }) {
  const theme = useTheme()
  const router = useRouter()
  const profil = useProfil()
  const aToi = duel.statut === 'ouvert' && duel.adversaire !== null && !duel.moi.a_parle
  const badge = badgeDuel(duel)
  const nom = nomAdversaire(duel)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={duel.adversaire ? t('duel.vs', { nom }) : t('duel.sansAdversaire')}
      onPress={() => router.push(`/duel/${duel.id}`)}
      style={({ pressed }) => [pressed && { opacity: 0.8 }]}
    >
      <View
        style={[
          styles.ligne,
          styles.ligneDuel,
          !premiere && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.bordure },
        ]}
      >
        <AvatarsDuel
          moi={{ prenom: profil.data?.prenom ?? null, uri: urlAvatar(profil.data?.avatar_chemin) }}
          lui={
            duel.adversaire
              ? { prenom: duel.adversaire.prenom, uri: urlAvatar(duel.adversaire.avatar) }
              : null
          }
          taille={32}
        />
        <View style={styles.ligneTexte}>
          <Text style={[styles.nomLigne, { color: theme.texte }]} numberOfLines={1}>
            {duel.adversaire ? (
              <>
                <Text style={{ color: couleurs.orange }}>{t('duel.vsSigle')}</Text>
                {` ${nom}`}
              </>
            ) : (
              t('duel.sansAdversaire')
            )}
          </Text>
          <Text style={[typographie.petit, { color: theme.texteSecondaire }]} numberOfLines={2}>
            {duel.sujet}
          </Text>
          <View style={styles.etatLigne}>
            {badge ? (
              <View
                style={[
                  styles.badge,
                  { borderColor: badge === 'termine' ? theme.succes : theme.texteTertiaire },
                ]}
              >
                <Icone
                  sf={badge === 'termine' ? 'checkmark.circle.fill' : 'clock.badge.xmark'}
                  material={badge === 'termine' ? 'check-circle' : 'schedule'}
                  taille={12}
                  couleur={badge === 'termine' ? theme.succes : theme.texteTertiaire}
                />
                <Text
                  style={[
                    styles.badgeTexte,
                    { color: badge === 'termine' ? theme.succes : theme.texteTertiaire },
                  ]}
                >
                  {badge === 'termine' ? t('duel.termine') : t('duel.ligne.expire')}
                </Text>
              </View>
            ) : null}
            <Text
              style={[
                styles.etatDuel,
                { color: aToi ? couleurs.rouge : theme.texteTertiaire, flex: 1 },
              ]}
              numberOfLines={1}
            >
              {ligneEtat(duel)}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.piluleVoir,
            { backgroundColor: aToi ? theme.accentDoux : theme.carteDouce },
          ]}
        >
          <Text
            style={[
              styles.piluleVoirTexte,
              { color: aToi ? couleurs.rouge : theme.texteSecondaire },
            ]}
          >
            {t('duel.voir')}
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  racine: { flex: 1 },
  prix: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: espaces.s,
    padding: espaces.s,
    borderRadius: rayons.l,
    backgroundColor: couleurs.voileClair,
    borderWidth: 1,
    borderColor: couleurs.voile,
  },
  prixIcone: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.or,
  },
  prixTextes: { flex: 1, gap: 3 },
  prixTexte: {
    color: couleurs.blanc,
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 21,
  },
  prixLien: {
    color: couleurs.or,
    fontFamily: polices.bold,
    fontSize: 12.5,
    lineHeight: 17,
    textDecorationLine: 'underline',
    marginTop: 2,
  },
  squelette: { gap: espaces.m },
  contenu: {},
  sections: { paddingHorizontal: espaces.xl, gap: espaces.m },
  section: { gap: espaces.s },
  bloc: { gap: espaces.s },
  liste: { paddingVertical: 0 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  lignePadding: { paddingVertical: espaces.m },
  ligneDuel: { paddingVertical: espaces.m },
  rangee: { flexDirection: 'row', gap: espaces.s },
  rangBloc: { width: 48, flexDirection: 'row', alignItems: 'center', gap: 4 },
  couronne: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangTexte: { fontFamily: polices.extraBold, fontSize: 14, lineHeight: 18 },
  ligneTexte: { flex: 1, gap: 1 },
  nomLigne: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  compteur: { alignItems: 'flex-end', minWidth: 42 },
  compteurNombre: { fontFamily: polices.extraBold, fontSize: 19, lineHeight: 23 },
  compteurLibelle: {
    fontFamily: polices.bold,
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  majuscules: { textTransform: 'uppercase', letterSpacing: 1 },
  pastille: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: rayons.pilule,
    marginBottom: 6,
  },
  point: { width: 7, height: 7, borderRadius: 4 },
  pastilleTexte: {
    fontFamily: polices.extraBold,
    fontSize: 11.5,
    lineHeight: 14,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  bascule: { flexDirection: 'row', padding: 5, borderRadius: rayons.pilule },
  basculeOmbre: {
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.07,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  onglet: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: espaces.xs,
    borderRadius: rayons.pilule,
  },
  libelleOnglet: {
    textAlign: 'center',
    fontFamily: polices.extraBold,
    fontSize: 13.5,
    lineHeight: 18,
  },
  // The subject's hero card, as the mockup paints it: a gradient, the gesture inside it.
  heroOmbre: {
    borderRadius: 26,
    shadowColor: couleurs.bleu,
    shadowOpacity: 0.3,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 16 },
    elevation: 8,
  },
  hero: { gap: 14, padding: espaces.xl, borderRadius: 26, overflow: 'hidden' },
  heroEtiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: couleurs.or,
  },
  heroTitre: {
    fontFamily: polices.extraBold,
    fontSize: 25,
    lineHeight: 28.5,
    letterSpacing: -0.65,
    color: couleurs.blanc,
  },
  heroCorps: { fontFamily: polices.medium, fontSize: 14, lineHeight: 21 },
  heroDuree: { fontFamily: polices.bold, fontSize: 13, lineHeight: 18, color: couleurs.encre3 },
  heroVotes: { alignItems: 'flex-end' },
  heroVotesNombre: {
    fontFamily: polices.extraBold,
    fontSize: 24,
    lineHeight: 27,
    color: couleurs.or,
  },
  heroVotesLibelle: {
    fontFamily: polices.bold,
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: couleurs.encre3,
  },
  heroNote: {
    fontFamily: polices.semiBold,
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: 'center',
    color: couleurs.encre2,
  },
  heroEtat: { gap: 4 },
  coche: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: couleurs.or,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libelleEtat: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  heros: { borderRadius: RAYON_HEROS, overflow: 'hidden' },
  retorImage: { width: '100%', height: 220, overflow: 'hidden' },
  herosContenu: {
    paddingHorizontal: espaces.xl,
    paddingBottom: espaces.xl,
    gap: espaces.xs,
    marginTop: -36,
  },
  herosTitre: { fontFamily: polices.extraBold, fontSize: 30, lineHeight: 34, letterSpacing: -0.8 },
  herosBouton: { marginTop: espaces.s },
  texteCentre: { textAlign: 'center' },
  defi: { padding: espaces.xl, gap: espaces.l },
  versus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaces.m,
    paddingTop: espaces.xs,
  },
  cadreAvatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  place: { borderStyle: 'dashed' },
  vs: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.orange,
    shadowColor: couleurs.orange,
    shadowOpacity: 0.6,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  vsTexte: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 20,
    color: couleurs.blanc,
    letterSpacing: 0.5,
  },
  defiBas: { flexDirection: 'row', alignItems: 'center', gap: espaces.m },
  defiTextes: { flex: 1, gap: espaces.xxs },
  defiTitre: { fontSize: 24, lineHeight: 28 },
  fleche: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etiquetteOr: {
    fontFamily: polices.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  debatPasse: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  debatTexte: { flex: 1, gap: 2 },
  etape: { flexDirection: 'row', alignItems: 'flex-start', gap: espaces.s },
  etapeNumero: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etapeChiffre: { fontFamily: polices.extraBold, fontSize: 12, lineHeight: 16 },
  etapeTexte: { flex: 1 },
  podium: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: 14,
    paddingHorizontal: espaces.m,
  },
  podiumSurtitre: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  podiumSujet: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    lineHeight: 20,
    color: couleurs.blanc,
  },
  etiquetteListe: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1,
    textTransform: 'uppercase',
    paddingTop: espaces.m,
  },
  etatLigne: { flexDirection: 'row', alignItems: 'center', gap: espaces.xs, marginTop: 3 },
  etatDuel: { fontFamily: polices.semiBold, fontSize: 12.5, lineHeight: 16 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: rayons.pilule,
    borderWidth: 1.5,
  },
  badgeTexte: {
    fontFamily: polices.extraBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  piluleVoir: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: rayons.pilule },
  piluleVoirTexte: { fontFamily: polices.extraBold, fontSize: 12, lineHeight: 16 },
})
