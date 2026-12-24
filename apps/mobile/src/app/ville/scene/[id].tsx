// A scene of La Ville, from its situation to its result (docs/VILLE.md). The 3D decor plays behind;
// the steps play over it one after the other, each with its own brief; the last judged step
// decides, as the judge or the crowd showed it. The play is written to the ledger at once, which
// pays the first win at a difficulty and counts a spoken play for the streak; the written retour
// of a spoken scene follows a few seconds later and is kept on the same row.
import {
  gainsCompetences,
  RANGS,
  type Moment,
  type PointsCompetence,
  type Rang,
} from '@leq/domaine'
import type { Commande, Evenement } from '@leq/ville/protocole'
import { useQueryClient } from '@tanstack/react-query'
import { BlurView } from 'expo-blur'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bouton } from '@/components/ui/Bouton'
import { Eclats } from '@/components/ui/Eclats'
import { Halo } from '@/components/ui/Halo'
import { Icone } from '@/components/ui/Icone'
import { BarresNiveau } from '@/components/ville/BarresNiveau'
import { BlocRetour, LignesPartie } from '@/components/ville/BilanPartie'
import { useMinuteries } from '@/hooks/useMinuteries'
import { usePorteMicro } from '@/hooks/usePorteMicro'
import { CompetencesPartie } from '@/components/ville/CompetencesPartie'
import {
  Feuille,
  HauteurFeuille,
  HauteurHaut,
  Replique,
  Surtitre,
  Texte,
  TitreFeuille,
} from '@/components/ville/etapes/commun'
import {
  Etape,
  type ContexteScene,
  type EchecEtape,
  type ResultatEtape,
} from '@/components/ville/etapes'
import { PageVille, type PageVilleRef } from '@/components/ville/PageVille'
import { Patience } from '@/components/ville/Patience'
import { t } from '@/i18n/fr'
import { useFormuleAOffrir } from '@/services/achats'
import { fuseauDuTelephone } from '@/services/fuseau'
import { nombreEntier } from '@/services/nombres'
import { usePoints, useSerie } from '@/services/progres'
import { allerAOnglet } from '@/services/onglets'
import { useSession } from '@/services/supabase'
import { vibrerLeger, vibrerSucces } from '@/services/vibrations'
import {
  completerPartie,
  demanderRetour,
  enregistrerPartie,
  useMaVille,
  useMonPersonnage,
  usePersonnages,
  useScenario,
  useScenariosActivite,
  type ScenarioCharge,
} from '@/services/ville/donnees'
import {
  demandeRetour,
  lienRetour,
  lignesAffichees,
  MOMENTS_GARDES,
  resultatAStocker,
  resumer,
  type EtatRetour,
} from '@/services/ville/partie'
import {
  commandeDecor,
  dureeEstimeeS,
  niveauMax,
  nomNiveau,
  Plateau,
  scenarioParle,
} from '@/services/ville/scene'
import { scenesRestantes } from '@/services/ville/voixHaute'
import { FondSombre } from '@/theme/FondSombre'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

type Phase = 'intro' | 'etape' | 'echec' | 'resultat'

export default function EcranScene() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const scenario = useScenario(typeof id === 'string' ? id : null)
  const personnages = usePersonnages()
  const moi = useMonPersonnage()
  useBarreEtatClaire()
  usePorteMicro()

  if (typeof id !== 'string') return <VersLaVille />
  if (scenario.isError) return <Introuvable />
  if (!scenario.data || !personnages.data || moi.isPending) return <Chargement />
  return (
    <Scene
      scenario={scenario.data}
      personnages={personnages.data}
      moi={moi.data?.personnage ?? null}
    />
  )
}

/** A scene link without a scene: back to the city, the tabs that exist. */
function VersLaVille() {
  useEffect(() => allerAOnglet('ville'), [])
  return null
}

function Chargement() {
  return (
    <View style={[styles.ecran, styles.centre]}>
      <Text style={styles.chargement}>{t('ville.scene.chargement')}</Text>
    </View>
  )
}

function Introuvable() {
  const router = useRouter()
  return (
    <FondSombre>
      <View
        style={[styles.ecran, styles.centre, { paddingHorizontal: espaces.xl, gap: espaces.m }]}
      >
        <Texte>{t('ville.scene.introuvable')}</Texte>
        <Bouton libelle={t('ville.scene.retourVille')} onPress={() => router.back()} />
      </View>
    </FondSombre>
  )
}

function Scene({
  scenario,
  personnages,
  moi,
}: {
  scenario: ScenarioCharge
  personnages: ContexteScene['personnages']
  moi: ContexteScene['moi']
}) {
  const router = useRouter()
  const minuteries = useMinuteries()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const client = useQueryClient()
  const { session } = useSession()
  const ville = useMaVille()
  const liste = useScenariosActivite(scenario.activiteId)
  const serie = useSerie()

  const page = useRef<PageVilleRef>(null)
  const envoyer = useCallback((c: Commande) => page.current?.envoyer(c), [])
  // The stage sleeps while another screen covers the scene, as the city's map does.
  useFocusEffect(
    useCallback(() => {
      envoyer({ type: 'reprise' })
      return () => envoyer({ type: 'pause' })
    }, [envoyer]),
  )
  const [plateau] = useState(() => new Plateau())
  useEffect(() => plateau.brancher(envoyer), [plateau, envoyer])
  const contenu = scenario.contenu

  const meilleur = liste.data?.find((s) => s.id === scenario.id)?.meilleur_rang ?? null
  const plafond = niveauMax(meilleur)
  const [rang, setRang] = useState<Rang>(1)
  const [phase, setPhase] = useState<Phase>('intro')
  const [index, setIndex] = useState(0)
  const [manche, setManche] = useState(0)
  const [echec, setEchec] = useState<EchecEtape | null>(null)
  const [resultats, setResultats] = useState<ResultatEtape[]>([])
  const resultatsRef = useRef<ResultatEtape[]>([])
  const [decor, setDecor] = useState({ foule: 0, vues: [] as string[] })
  const [enregistrement, setEnregistrement] = useState<
    { etat: 'en_cours' } | { etat: 'fait'; points: number } | { etat: 'echec' }
  >({ etat: 'en_cours' })
  const [serieValidee, setSerieValidee] = useState(false)
  const [bruitDemande, setBruitDemande] = useState<((continuer: boolean) => void) | null>(null)
  const [retour, setRetour] = useState<EtatRetour>({ etat: 'aucun' })
  /** Each play joins its row and its retour; a replay starts a new one. */
  const lien = useRef<ReturnType<typeof lienRetour> | null>(null)
  const partie = useRef(0)
  const debut = useRef(0)
  /** The best difficulty won and the skills' points when the play started: what it adds to. */
  const [avant, setAvant] = useState<{ meilleur: number | null; points: PointsCompetence[] }>({
    meilleur: null,
    points: [],
  })

  // The best difficulty is known once the list arrives: start the person where they left off.
  const rangInitial = useRef(false)
  useEffect(() => {
    if (rangInitial.current || !liste.data) return
    rangInitial.current = true
    setRang(plafond)
  }, [liste.data, plafond])

  const activite = ville.data?.activites.find((a) => a.id === scenario.activiteId)
  const lieu = ville.data?.lieux.find((l) => l.cle === activite?.lieu)

  // The spoken scenes the tier gives today. The play on the result sheet counts from the moment
  // it ends, while it is still being written.
  const parle = scenarioParle(contenu)
  const parJour = ville.data?.voix_haute?.par_jour ?? 0
  const enEcriture =
    phase === 'resultat' && enregistrement.etat === 'en_cours' && resultats.some((r) => r.parlee)
  const restantes = scenesRestantes(ville.data?.voix_haute)
  const reste = restantes === null ? null : Math.max(0, restantes - (enEcriture ? 1 : 0))
  const voixHauteFinie = parle && reste === 0

  const monterDecor = useCallback(() => {
    page.current?.envoyer(commandeDecor(contenu.decor, personnages, moi))
  }, [contenu.decor, moi, personnages])

  useEffect(() => {
    monterDecor()
    return () => {
      void plateau.fermer()
    }
  }, [monterDecor, plateau])

  const toucher = useRef<((cle: string, place: string) => void) | null>(null)
  const [touchable, setTouchable] = useState(false)
  // The sheet's height, so the camera keeps the stage's subject above it. Small changes (a
  // caption's second line) are not worth moving the camera for.
  // What a step lays over the top (the live readings, a character's line) counts the same way:
  // the camera keeps the faces between the two.
  const [hauteurFeuille, setHauteurFeuille] = useState(0)
  const [hauteurHaut, setHauteurHaut] = useState(0)
  const surHauteurFeuille = useCallback(
    (h: number) => setHauteurFeuille((avant) => (Math.abs(h - avant) < 24 ? avant : h)),
    [],
  )
  const surHauteurHaut = useCallback(
    (h: number) => setHauteurHaut((avant) => (h !== 0 && Math.abs(h - avant) < 24 ? avant : h)),
    [],
  )
  useEffect(() => {
    if (hauteurFeuille === 0 && hauteurHaut === 0) return
    const haut = insets.top + 56 + (hauteurHaut > 0 ? hauteurHaut + espaces.s : 0)
    envoyer({ type: 'marges', haut: haut / height, bas: hauteurFeuille / height })
  }, [envoyer, hauteurFeuille, hauteurHaut, height, insets.top])
  const surToucher = useCallback(
    (f: ((cle: string, place: string) => void) | null) => {
      toucher.current = f
      setTouchable(f !== null)
      envoyer({ type: 'touchable', actif: f !== null })
    },
    [envoyer],
  )
  // The décor fades in once it is drawn, instead of appearing over an empty band.
  const [decorVu, setDecorVu] = useState(false)
  const surEvenement = useCallback(
    (e: Evenement) => {
      if (e.type === 'visible') setDecorVu(true)
      if (e.type === 'decorPret' && e.decor === contenu.decor.cle)
        setDecor({ foule: e.foule, vues: e.vues })
      if (e.type === 'acteurTouche') toucher.current?.(e.cle, e.place)
    },
    [contenu.decor.cle],
  )

  const nom = useCallback(
    (cle: string) => (cle === 'toi' ? t('ville.scene.toi') : (personnages.get(cle)?.nom ?? cle)),
    [personnages],
  )

  const ctx: ContexteScene = {
    scenarioId: scenario.id,
    rang,
    plateau,
    envoyer,
    nom,
    decor: contenu.decor,
    personnages,
    moi,
    tailleFoule: decor.foule,
    vues: decor.vues,
    haut: insets.top + 56,
    bas: insets.bottom,
    bruit: () => new Promise<boolean>((resoudre) => setBruitDemande(() => resoudre)),
    surToucher,
  }

  const repondreBruit = (continuer: boolean) => {
    bruitDemande?.(continuer)
    setBruitDemande(null)
    if (!continuer) quitter()
  }

  const enregistrer = useCallback(
    async (liste: ResultatEtape[], lienPartie: ReturnType<typeof lienRetour> | null) => {
      const uid = session?.user.id
      if (!uid) return
      setEnregistrement({ etat: 'en_cours' })
      const resume = resumer(liste, nom)
      const gagnee = resume.gagnee
      const parlees = liste.filter((r) => r.mesures)
      const moments: Moment[] = liste.flatMap((r) => r.moments).slice(0, MOMENTS_GARDES)
      try {
        const { id, points } = await enregistrerPartie(
          uid,
          {
            scenarioId: scenario.id,
            activiteId: scenario.activiteId,
            rang,
            issue: gagnee ? 'gagnee' : 'perdue',
            dureeS: (Date.now() - debut.current) / 1000,
            mesures: {
              duree_parole_s:
                Math.round(parlees.reduce((s, r) => s + (r.mesures?.paroleS ?? 0), 0) * 10) / 10,
              blancs: parlees.reduce((s, r) => s + (r.mesures?.blancs ?? 0), 0),
              mots_par_minute:
                parlees.map((r) => r.mesures?.motsParMinute ?? null).find((x) => x !== null) ??
                null,
              bequilles: parlees.reduce((s, r) => s + (r.mesures?.bequilles ?? 0), 0),
            },
            moments,
            resultat: resultatAStocker(liste, resume),
            parlee: liste.some((r) => r.parlee),
            fuseau: fuseauDuTelephone() ?? 'Europe/Paris',
          },
          client,
        )
        lienPartie?.ligne(id)
        setEnregistrement({ etat: 'fait', points })
      } catch {
        setEnregistrement({ etat: 'echec' })
      }
    },
    [client, nom, rang, scenario.activiteId, scenario.id, session?.user.id],
  )

  /**
   * The written retour of a spoken scene, asked the moment it ends, beside the ledger's row. It
   * is saved on the row whatever the screen does meanwhile; the sheet shows it only if this play
   * is still the one on screen.
   */
  const ecrireRetour = useCallback(
    (liste: ResultatEtape[]) => {
      const jeton = partie.current
      const lienPartie = lienRetour((id, r) => completerPartie(id, r, client))
      lien.current = lienPartie
      const resume = resumer(liste, nom)
      const corps = demandeRetour(
        scenario.id,
        rang,
        liste,
        resume.gagnee,
        lignesAffichees(
          resume.lignes,
          liste.flatMap((r) => r.moments),
          rang,
        ),
      )
      if (!corps) {
        setRetour({ etat: 'aucun' })
        return lienPartie
      }
      setRetour({ etat: 'attente' })
      void demanderRetour(corps)
        .then((r) => {
          lienPartie.retour(r)
          if (jeton === partie.current) setRetour({ etat: 'pret', retour: r })
        })
        .catch(() => {
          if (jeton === partie.current) setRetour({ etat: 'echec' })
        })
      return lienPartie
    },
    [client, nom, rang, scenario.id],
  )

  const surFin = useCallback(
    (r: ResultatEtape) => {
      const liste = [...resultatsRef.current, r]
      resultatsRef.current = liste
      setResultats(liste)
      if (index + 1 < contenu.etapes.length) {
        // « Lis la salle » seats its own audience: the next step gets the scene's cast back.
        if (contenu.etapes[index]?.mecanique === 'lire_salle') monterDecor()
        minuteries.apres(r.gagnee === null ? 0 : 450, () => setIndex(index + 1))
        return
      }
      setSerieValidee(liste.some((x) => x.parlee) && serie.data?.validee_aujourdhui === false)
      setPhase('resultat')
      void enregistrer(liste, ecrireRetour(liste))
    },
    [
      contenu.etapes,
      ecrireRetour,
      enregistrer,
      index,
      minuteries,
      monterDecor,
      serie.data?.validee_aujourdhui,
    ],
  )

  const surEchec = useCallback((e: EchecEtape) => {
    // A step that fails while the noise question is up takes the question with it.
    setBruitDemande(null)
    setEchec(e)
    setPhase('echec')
  }, [])

  const jouer = (r: Rang) => {
    if (voixHauteFinie) return
    setRang(r)
    partie.current += 1
    lien.current = null
    setRetour({ etat: 'aucun' })
    resultatsRef.current = []
    setResultats([])
    setIndex(0)
    setManche((m) => m + 1)
    setEchec(null)
    debut.current = Date.now()
    setAvant({ meilleur, points: ville.data?.competences ?? [] })
    monterDecor()
    setPhase('etape')
  }

  const reprendre = () => {
    setEchec(null)
    setManche((m) => m + 1)
    setPhase('etape')
  }

  const quitter = () => {
    plateau.arreter()
    router.back()
  }

  const etape = contenu.etapes[index]

  return (
    <HauteurFeuille.Provider value={surHauteurFeuille}>
      <HauteurHaut.Provider value={surHauteurHaut}>
        <FondSombre>
          <View style={styles.ecran}>
            <PageVille
              ref={page}
              onEvenement={surEvenement}
              interactif={touchable}
              fond={couleurs.bleuNuit}
              style={StyleSheet.absoluteFill}
            />
            {!decorVu ? (
              <Animated.View
                exiting={FadeOut.duration(450)}
                style={[StyleSheet.absoluteFill, styles.voile, { paddingBottom: hauteurFeuille }]}
                pointerEvents="none"
              >
                <Patience clair />
              </Animated.View>
            ) : null}

            <View style={[styles.barre, { top: insets.top + espaces.xs }]}>
              <Pressable
                onPress={quitter}
                hitSlop={12}
                style={styles.fermer}
                accessibilityRole="button"
                accessibilityLabel={t('commun.fermer')}
              >
                <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
                <Icone sf="xmark" material="close" taille={16} couleur={couleurs.blanc} />
              </Pressable>
              {phase === 'etape' && contenu.etapes.length > 1 ? (
                <View style={styles.pastille}>
                  <Text style={styles.pastilleTexte}>
                    {t('ville.scene.etape', { i: index + 1, n: contenu.etapes.length })}
                  </Text>
                </View>
              ) : null}
            </View>

            {phase === 'intro' ? (
              <Feuille bas={insets.bottom} style={{ maxHeight: Math.round(height * 0.8) }}>
                <ScrollView
                  contentContainerStyle={styles.defile}
                  showsVerticalScrollIndicator={false}
                >
                  {activite && lieu ? (
                    <Surtitre>{`${lieu.nom} · ${activite.titre}`}</Surtitre>
                  ) : null}
                  <TitreFeuille>{scenario.titre}</TitreFeuille>
                  <Texte>{contenu.situation}</Texte>
                  {/* No difficulty to pick on a scene that cannot start today. */}
                  {voixHauteFinie ? null : (
                    <View style={styles.niveaux}>
                      <Text style={styles.etiquette}>
                        {t('ville.scene.difficulte').toUpperCase()}
                      </Text>
                      <View style={styles.echelle}>
                        {RANGS.map((r) => (
                          <Niveau
                            key={r}
                            rang={r}
                            ouvert={r <= plafond}
                            choisi={r === rang}
                            onChoisir={() => {
                              if (r !== rang) vibrerLeger()
                              setRang(r)
                            }}
                          />
                        ))}
                      </View>
                      {plafond < 4 ? (
                        <Texte faible>
                          {t('ville.scene.niveauFerme', { niveau: nomNiveau(plafond) })}
                        </Texte>
                      ) : null}
                    </View>
                  )}
                  <Meta parle={parle} secondes={dureeEstimeeS(contenu, rang)} />
                  {parle && reste !== null && reste > 0 ? (
                    <Texte faible>
                      {reste === 1
                        ? t('ville.voixHaute.restanteUne')
                        : t('ville.voixHaute.restantes', { n: reste })}
                    </Texte>
                  ) : null}
                </ScrollView>
                {voixHauteFinie ? (
                  <>
                    <VoixHauteFinie parJour={parJour} />
                    <Bouton libelle={t('ville.scene.retourVille')} onPress={quitter} relief />
                  </>
                ) : (
                  <Bouton libelle={t('ville.scene.jeMeLance')} onPress={() => jouer(rang)} relief />
                )}
              </Feuille>
            ) : null}

            {phase === 'etape' && etape ? (
              <Etape
                key={`${manche}-${index}`}
                etape={etape}
                index={index}
                ctx={ctx}
                surFin={surFin}
                surEchec={surEchec}
              />
            ) : null}

            {bruitDemande ? (
              <Feuille bas={insets.bottom}>
                <Texte>{t('ville.scene.bruit')}</Texte>
                <Bouton
                  libelle={t('ville.scene.continuerQuandMeme')}
                  onPress={() => repondreBruit(true)}
                  relief
                />
                <Bouton
                  libelle={t('ville.scene.retourVille')}
                  onPress={() => repondreBruit(false)}
                  variante="texte"
                />
              </Feuille>
            ) : null}

            {phase === 'echec' && echec ? (
              <Echec
                echec={echec}
                bas={insets.bottom}
                onReprendre={reprendre}
                onReconnecter={() => router.replace('/accueil/compte?mode=connexion')}
                onQuitter={quitter}
              />
            ) : null}

            {phase === 'resultat' ? (
              <Resultat
                resultats={resultats}
                rang={rang}
                enregistrement={enregistrement}
                serieValidee={serieValidee}
                voixHauteFinie={voixHauteFinie ? parJour : null}
                retour={retour}
                nom={nom}
                competences={activite?.competences ?? []}
                avant={avant}
                hauteur={Math.round(height * 0.84)}
                bas={insets.bottom}
                onRejouer={() => jouer(rang)}
                onSuivant={rang < 4 ? () => jouer((rang + 1) as Rang) : null}
                onQuitter={quitter}
                onReessayer={() => void enregistrer(resultats, lien.current)}
              />
            ) : null}
          </View>
        </FondSombre>
      </HauteurHaut.Provider>
    </HauteurFeuille.Provider>
  )
}

/** One difficulty on the ladder: its bars rise with it; a closed one shows its lock. */
function Niveau({
  rang,
  ouvert,
  choisi,
  onChoisir,
}: {
  rang: Rang
  ouvert: boolean
  choisi: boolean
  onChoisir: () => void
}) {
  const encre = choisi ? couleurs.bleuNuit : couleurs.blanc
  return (
    <Pressable
      disabled={!ouvert}
      onPress={onChoisir}
      accessibilityRole="button"
      accessibilityLabel={nomNiveau(rang)}
      accessibilityState={{ selected: choisi, disabled: !ouvert }}
      style={({ pressed }) => [
        styles.niveau,
        choisi && styles.niveauChoisi,
        pressed && !choisi && styles.niveauAppuye,
      ]}
    >
      <View style={styles.marque}>
        {ouvert ? (
          <BarresNiveau rang={rang} couleur={encre} />
        ) : (
          <Icone sf="lock.fill" material="lock" taille={12} couleur={couleurs.encre2} />
        )}
      </View>
      <Text
        numberOfLines={1}
        style={[styles.niveauTexte, { color: ouvert ? encre : couleurs.encre2 }]}
      >
        {nomNiveau(rang)}
      </Text>
    </Pressable>
  )
}

/** The day's spoken scenes are played: when they come back, and what stays open meanwhile. */
function VoixHauteFinie({ parJour }: { parJour: number }) {
  const router = useRouter()
  const points = usePoints()
  const aOffrir = useFormuleAOffrir(points.data?.formule)
  return (
    <View style={styles.voixHaute}>
      <Texte>
        {parJour === 1
          ? t('ville.voixHaute.epuiseeUne')
          : t('ville.voixHaute.epuisees', { n: parJour })}
      </Texte>
      <Texte faible>{t('ville.voixHaute.enAttendant')}</Texte>
      {aOffrir ? (
        <Bouton
          libelle={t('abonnement.passer', { nom: aOffrir.nom })}
          variante="secondaire"
          surFondSombre
          onPress={() => router.push('/abonnement')}
          style={styles.voixHauteOffre}
        />
      ) : null}
    </View>
  )
}

function Meta({ parle, secondes }: { parle: boolean; secondes: number }) {
  const minutes = Math.round(secondes / 60)
  return (
    <View style={styles.meta}>
      <Icone
        sf={parle ? 'mic.fill' : 'hand.tap.fill'}
        material={parle ? 'mic' : 'touch-app'}
        taille={14}
        couleur={couleurs.or}
      />
      <Text style={styles.metaTexte}>
        {`${parle ? t('ville.scene.aVoixHaute') : t('ville.scene.sansParler')} · ${
          minutes < 1 ? t('ville.scene.dureeCourte') : t('ville.scene.duree', { n: minutes })
        }`}
      </Text>
    </View>
  )
}

function Echec({
  echec,
  bas,
  onReprendre,
  onReconnecter,
  onQuitter,
}: {
  echec: EchecEtape
  bas: number
  onReprendre: () => void
  onReconnecter: () => void
  onQuitter: () => void
}) {
  const reglages = echec === 'micro' || echec === 'mots'
  return (
    <Feuille bas={bas}>
      <Texte>
        {echec === 'micro'
          ? t('ville.scene.microRefuse')
          : echec === 'mots'
            ? t('ville.scene.motsRefuses')
            : echec === 'interrompu'
              ? t('ville.scene.interrompu')
              : echec === 'session'
                ? t('ville.scene.deconnecte')
                : t('ville.scene.rienEntendu')}
      </Texte>
      {reglages ? (
        <Bouton
          libelle={t('ville.scene.ouvrirReglages')}
          onPress={() => void Linking.openSettings()}
        />
      ) : echec === 'session' ? (
        <Bouton libelle={t('ville.scene.meReconnecter')} onPress={onReconnecter} relief />
      ) : (
        <Bouton
          libelle={echec === 'interrompu' ? t('ville.scene.reprendre') : t('ville.scene.rejouer')}
          onPress={onReprendre}
          relief
        />
      )}
      <Bouton libelle={t('ville.scene.retourVille')} onPress={onQuitter} variante="texte" />
    </Feuille>
  )
}

function Resultat({
  resultats,
  rang,
  enregistrement,
  serieValidee,
  voixHauteFinie,
  retour,
  nom,
  competences,
  avant,
  hauteur,
  bas,
  onRejouer,
  onSuivant,
  onQuitter,
  onReessayer,
}: {
  resultats: ResultatEtape[]
  rang: Rang
  enregistrement: { etat: 'en_cours' } | { etat: 'fait'; points: number } | { etat: 'echec' }
  serieValidee: boolean
  /** The tier's spoken scenes a day, once today's are all played; null while some are left. */
  voixHauteFinie: number | null
  retour: EtatRetour
  nom: (cle: string) => string
  /** The skills of the scene's activity, and where they stood when the play started. */
  competences: readonly string[]
  avant: { meilleur: number | null; points: PointsCompetence[] }
  hauteur: number
  bas: number
  onRejouer: () => void
  onSuivant: (() => void) | null
  onQuitter: () => void
  onReessayer: () => void
}) {
  const { gagnee, decision, conseil, lignes } = resumer(resultats, nom)
  const affichees = lignesAffichees(
    lignes,
    resultats.flatMap((r) => r.moments),
    rang,
  )
  const gains = gainsCompetences({
    competences,
    gagnee,
    rang,
    meilleurAvant: avant.meilleur,
    points: avant.points,
  })
  // A win at a difficulty already won: the next one up is what makes the skills grow.
  const niveauAGagner = Math.max(rang, avant.meilleur ?? 0) + 1
  useEffect(() => {
    if (gagnee) vibrerSucces()
  }, [gagnee])

  return (
    <Feuille bas={bas} style={{ maxHeight: hauteur }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        <View style={styles.tete}>
          {gagnee ? <Halo couleur={couleurs.or} intensite={0.3} style={styles.halo} /> : null}
          <Animated.Text
            entering={ZoomIn.delay(100).springify(500).dampingRatio(0.55)}
            style={[styles.verdict, !gagnee && styles.verdictPerdu]}
          >
            {gagnee ? t('ville.resultat.gagne') : t('ville.resultat.perdu')}
          </Animated.Text>
          <Animated.View entering={FadeIn.delay(350)} style={styles.niveauJoue}>
            <BarresNiveau rang={rang} couleur={gagnee ? couleurs.or : couleurs.encre2} />
            <Text style={[styles.niveauJoueTexte, !gagnee && styles.niveauJoueTextePerdu]}>
              {nomNiveau(rang).toUpperCase()}
            </Text>
          </Animated.View>
        </View>
        <View style={styles.recompenses}>
          {enregistrement.etat === 'fait' && enregistrement.points > 0 ? (
            <Animated.View
              entering={ZoomIn.delay(500).springify()}
              style={[styles.pilule, styles.piluleOr]}
            >
              <Icone sf="bolt.fill" material="bolt" taille={13} couleur={couleurs.bleuNuit} />
              <Text style={styles.piluleTexteSombre}>
                {t('ville.resultat.points', { n: nombreEntier(enregistrement.points) })}
              </Text>
            </Animated.View>
          ) : null}
          {enregistrement.etat === 'fait' && gagnee && enregistrement.points === 0 ? (
            <View style={styles.pilule}>
              <Text style={styles.piluleTexte}>
                {t('ville.resultat.dejaGagnee', { niveau: nomNiveau(rang) })}
              </Text>
            </View>
          ) : null}
          {enregistrement.etat === 'fait' && serieValidee ? (
            <Animated.View entering={ZoomIn.delay(650).springify()} style={styles.pilule}>
              <Icone
                sf="flame.fill"
                material="local-fire-department"
                taille={13}
                couleur={couleurs.orangeSurNuit}
              />
              <Text style={styles.piluleTexte}>{t('ville.resultat.serie')}</Text>
            </Animated.View>
          ) : null}
        </View>
        {enregistrement.etat === 'echec' ? (
          <Animated.View entering={FadeIn} style={styles.erreur}>
            <Texte>{t('ville.resultat.enregistrementEchec')}</Texte>
            <Bouton libelle={t('ville.scene.reessayer')} onPress={onReessayer} variante="nuit" />
          </Animated.View>
        ) : null}
        {decision ? <Replique nom={decision.nom} texte={decision.texte} /> : null}
        <LignesPartie lignes={affichees} />
        {enregistrement.etat === 'fait' ? (
          <CompetencesPartie
            gains={gains}
            gagnee={gagnee}
            niveauSuivant={niveauAGagner <= 4 ? nomNiveau(niveauAGagner as Rang) : null}
          />
        ) : null}
        <BlocRetour etat={retour} conseil={conseil} />
      </ScrollView>
      {gagnee ? (
        <View pointerEvents="none" style={styles.eclats}>
          <Eclats />
        </View>
      ) : null}
      {voixHauteFinie !== null ? (
        <>
          <VoixHauteFinie parJour={voixHauteFinie} />
          <Bouton libelle={t('ville.resultat.retourVille')} onPress={onQuitter} relief />
        </>
      ) : gagnee && onSuivant ? (
        <>
          <Bouton
            libelle={t('ville.resultat.niveauSuivant', { niveau: nomNiveau((rang + 1) as Rang) })}
            onPress={onSuivant}
            relief
          />
          <Bouton libelle={t('ville.resultat.rejouer')} onPress={onRejouer} variante="texte" />
        </>
      ) : (
        <>
          <Bouton libelle={t('ville.resultat.rejouer')} onPress={onRejouer} relief />
          <Bouton libelle={t('ville.resultat.retourVille')} onPress={onQuitter} variante="texte" />
        </>
      )}
    </Feuille>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.bleuNuit },
  centre: { alignItems: 'center', justifyContent: 'center' },
  voixHaute: { gap: espaces.xs },
  voixHauteOffre: { marginTop: espaces.s },
  chargement: { fontFamily: polices.bold, fontSize: 15, color: couleurs.encre3 },
  barre: {
    position: 'absolute',
    left: espaces.m,
    right: espaces.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    zIndex: 2,
  },
  fermer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 8, 23, 0.3)',
  },
  pastille: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(2, 8, 23, 0.55)',
  },
  pastilleTexte: { fontFamily: polices.extraBold, fontSize: 12, color: couleurs.blanc },
  defile: { gap: espaces.s, paddingBottom: espaces.xs },
  niveaux: { gap: 8, paddingTop: espaces.xs },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  echelle: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  niveau: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingTop: 10,
    paddingBottom: 9,
    borderRadius: 14,
  },
  niveauChoisi: { backgroundColor: couleurs.or },
  niveauAppuye: { backgroundColor: 'rgba(255, 255, 255, 0.06)' },
  marque: { height: 16, justifyContent: 'flex-end' },
  voile: {
    backgroundColor: couleurs.bleuNuit,
    alignItems: 'center',
    justifyContent: 'center',
  },
  niveauTexte: { fontFamily: polices.bold, fontSize: 13 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  metaTexte: { fontFamily: polices.bold, fontSize: 13, color: couleurs.encre3 },
  tete: { alignItems: 'center', gap: 6, paddingTop: espaces.xs, paddingBottom: espaces.xs },
  halo: { top: 0, bottom: -espaces.xs, left: espaces.xl, right: espaces.xl },
  verdict: {
    fontFamily: polices.extraBold,
    fontSize: 48,
    lineHeight: 54,
    textAlign: 'center',
    color: couleurs.or,
    letterSpacing: -1,
  },
  niveauJoue: { flexDirection: 'row', alignItems: 'flex-end', gap: 7 },
  niveauJoueTexte: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    lineHeight: 14,
    letterSpacing: 1.4,
    color: couleurs.or,
  },
  niveauJoueTextePerdu: { color: couleurs.encre2 },
  eclats: { position: 'absolute', top: espaces.xl + 30, left: 0, right: 0, alignItems: 'center' },
  verdictPerdu: { color: couleurs.roseSurNuit },
  recompenses: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  pilule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  piluleOr: { backgroundColor: couleurs.or },
  piluleTexte: { fontFamily: polices.bold, fontSize: 13, color: couleurs.blanc },
  piluleTexteSombre: { fontFamily: polices.extraBold, fontSize: 13, color: couleurs.bleuNuit },
  erreur: { gap: espaces.s },
})
