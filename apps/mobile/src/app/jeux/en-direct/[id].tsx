import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { useMinuteries } from '@/hooks/useMinuteries'
import { usePorteMicro } from '@/hooks/usePorteMicro'
import {
  AlerteBlanc,
  ChatDirect,
  Chrono,
  Coeurs,
  Compteur,
  nouveauxCoeurs,
  PiluleDirect,
  Prompteur,
  VoileBlanc,
  Vumetre,
  type CoeurVolant,
} from '@/components/enDirect/Hud'
import { Plateau } from '@/components/enDirect/Plateau'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { fr, t } from '@/i18n/fr'
import { Chat, type MessageChat } from '@/services/enDirect/chat'
import { Direct, type EtatDirect } from '@/services/enDirect/direct'
import { useEnregistrerResultat } from '@/services/enDirect/progres'
import type { Cause, Moment } from '@/services/enDirect/public'
import { resultat as calculerResultat, type Resultat } from '@/services/enDirect/resultat'
import {
  CHAPITRE_1,
  segment as trouverSegment,
  type Objectif,
  type Segment,
} from '@/services/enDirect/segments'
import { Sons } from '@/services/enDirect/sons'
import { demanderMicro } from '@/services/micro'
import { vibrerErreur, vibrerLeger } from '@/services/vibrations'
import { FondSombre } from '@/theme/FondSombre'
import { nombreDecimal, nombreEntier } from '@/services/nombres'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

import { LeqEcoute } from '../../../../modules/leq-ecoute'

// One segment of « En direct », from the run sheet to the result (docs/JEUX.md). The person reads
// the segment, takes the air, a countdown runs on the open microphone, the light goes red, and the
// audience follows the voice until the jingle. The result names the moment that cost the most and
// one thing to change; « Rejouer » is one tap.

type Phase = 'brief' | 'compte' | 'direct' | 'fin' | 'interrompu' | 'microRefuse'

function horodatage(s: number): string {
  const total = Math.max(0, Math.floor(s))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** The words of a segment, with the subject drawn for the boss. */
function textesSegment(seg: Segment, tirage: number) {
  const textes = fr.jeux.enDirect.segments[seg.id]
  const sujet =
    'sujets' in textes
      ? Object.values(textes.sujets)[tirage % Object.values(textes.sujets).length]
      : 'sujet' in textes
        ? textes.sujet
        : null
  return {
    titre: textes.titre,
    consigne: textes.consigne,
    sujet: sujet ?? null,
    texte: 'texte' in textes ? textes.texte : null,
  }
}

function libelleObjectif(o: Objectif): string {
  switch (o.type) {
    case 'aucunBlanc':
      return t('jeux.enDirect.objectifs.aucunBlanc')
    case 'aucuneBequille':
      return t('jeux.enDirect.objectifs.aucuneBequille')
    case 'spectateurs':
      return t('jeux.enDirect.objectifs.spectateurs', { n: nombreEntier(o.min) })
    case 'texteLu':
      return t('jeux.enDirect.objectifs.texteLu')
    case 'pauses':
      return t('jeux.enDirect.objectifs.pauses', { n: o.min })
    case 'volumeVert':
      return t('jeux.enDirect.objectifs.volumeVert')
  }
}

function phraseMoment(m: Moment): string {
  const commun = { temps: horodatage(m.t), n: nombreEntier(Math.round(m.perte)) }
  switch (m.cause) {
    case 'blanc':
      return t('jeux.enDirect.resultat.moments.blanc', {
        ...commun,
        duree: nombreDecimal(typeof m.detail === 'number' ? m.detail : 0),
      })
    case 'bequille':
      return t('jeux.enDirect.resultat.moments.bequille', {
        ...commun,
        mot: String(m.detail ?? ''),
      })
    case 'volume':
      return t('jeux.enDirect.resultat.moments.volume', commun)
    case 'tirade':
      return t('jeux.enDirect.resultat.moments.tirade', commun)
    case 'prompteur':
      return t('jeux.enDirect.resultat.moments.prompteur', commun)
  }
}

function conseil(cause: Cause, detail: Moment['detail']): string {
  if (cause === 'volume') {
    return detail === 'fort'
      ? t('jeux.enDirect.resultat.conseils.volumeFort')
      : t('jeux.enDirect.resultat.conseils.volumeBas')
  }
  return t(`jeux.enDirect.resultat.conseils.${cause}`)
}

export default function EcranSegment() {
  const params = useLocalSearchParams<{ id?: string }>()
  const seg = typeof params.id === 'string' ? trouverSegment(params.id) : undefined
  if (!seg) return <Redirect href="/jeux/en-direct" />
  return <SegmentEnDirect key={seg.id} seg={seg} />
}

function SegmentEnDirect({ seg }: { seg: Segment }) {
  useBarreEtatClaire()
  usePorteMicro()
  const minuteries = useMinuteries()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const enregistrer = useEnregistrerResultat()
  const [tirage] = useState(() => Math.floor(Math.random() * 5))
  const textes = useMemo(() => textesSegment(seg, tirage), [seg, tirage])
  const index = CHAPITRE_1.findIndex((s) => s.id === seg.id)
  const suivant = CHAPITRE_1[index + 1]

  const [phase, setPhase] = useState<Phase>('brief')
  const [compte, setCompte] = useState(3)
  const [etat, setEtat] = useState<EtatDirect | null>(null)
  const [messages, setMessages] = useState<MessageChat[]>([])
  const [coeurs, setCoeurs] = useState<CoeurVolant[]>([])
  const [resultat, setResultat] = useState<Resultat | null>(null)
  const [motsAbsents, setMotsAbsents] = useState(false)
  const [manche, setManche] = useState(0)

  const direct = useRef<Direct | null>(null)
  const sons = useRef(new Sons())
  const chat = useRef(new Chat())
  const boucle = useRef<(() => void) | null>(null)
  const idCoeurs = useRef(0)
  const fini = useRef(false)

  const bouche = useSharedValue(0)
  const niveau = useSharedValue(0)
  const rebond = useSharedValue(0)

  const besoinDeMots = seg.regles.includes('bequilles') || seg.regles.includes('prompteur')
  useEffect(() => {
    if (!besoinDeMots) return
    let actif = true
    void (async () => {
      const disponible = LeqEcoute ? await LeqEcoute.disponible().catch(() => false) : false
      if (actif) setMotsAbsents(!disponible)
    })()
    return () => {
      actif = false
    }
  }, [besoinDeMots])

  const arreterBoucle = () => {
    boucle.current?.()
    boucle.current = null
  }

  // Leaving the screen, whatever the phase: the microphone and the sounds are given back.
  useEffect(() => {
    const sonsCourants = sons.current
    return () => {
      arreterBoucle()
      void direct.current?.abandonner()
      void sonsCourants.fermer()
    }
  }, [])

  const lancerCoeurs = useCallback((n: number) => {
    const debut = idCoeurs.current
    idCoeurs.current += n
    setCoeurs((c) => [...c.slice(-14), ...nouveauxCoeurs(debut, n)])
  }, [])

  const finir = useCallback(async () => {
    const d = direct.current
    if (!d || fini.current) return
    fini.current = true
    arreterBoucle()
    const bilan = await d.rendreLAntenne()
    const r = calculerResultat(seg, bilan)
    setResultat(r)
    setPhase('fin')
    niveau.set(withTiming(0, { duration: 300 }))
    void enregistrer(seg.id, r)
    // Left while the segment was closing: no jingle on another screen (the cleanup freed the rest).
    if (!minuteries.vivant()) return
    const dureeJingle = sons.current.jouer(r.gagne ? 'gagne' : 'perdu')
    for (let i = 0; i < r.etoiles; i += 1) {
      minuteries.apres(dureeJingle + 250 + i * 320, () => {
        sons.current.jouer('etoile', 0.8)
        vibrerLeger()
      })
    }
    const sonsDuTour = sons.current
    minuteries.apres(dureeJingle + 400 + r.etoiles * 320 + 600, () => {
      // « Rejouer » may have started a new round meanwhile: it owns the sounds and the session now.
      if (direct.current !== d) return
      void d.liberer()
      void sonsDuTour.fermer()
    })
  }, [seg, enregistrer, niveau, minuteries])

  const lancer = useCallback(async () => {
    if ((await demanderMicro()) !== 'accorde') {
      setPhase('microRefuse')
      return
    }
    // Left while the permission was being asked: nothing opens.
    if (!minuteries.vivant()) return
    fini.current = false
    setMessages([])
    setCoeurs([])
    setResultat(null)
    const d = new Direct(seg, textes.texte)
    direct.current = d
    d.micro.ecoute.surEvenement((e) => {
      if (e.type !== 'syllabe') return
      bouche.set(
        withSequence(
          withTiming(1, { duration: 35 }),
          withDelay(80, withTiming(0, { duration: 70 })),
        ),
      )
      rebond.set(withSequence(withTiming(1, { duration: 60 }), withSpring(0, { damping: 12 })))
    })
    setPhase('compte')
    setCompte(3)
    try {
      await d.ouvrir(() => {
        arreterBoucle()
        void d.abandonner()
        // The round is over: a countdown still running stops at its next beat.
        if (direct.current === d) direct.current = null
        setPhase('interrompu')
      })
      if (!minuteries.vivant() || direct.current !== d) {
        void d.abandonner()
        return
      }
      await sons.current.charger()
    } catch {
      setPhase('interrompu')
      return
    }
    if (!minuteries.vivant() || direct.current !== d) return
    // 0.3 s learn the room, then 3, 2, 1, each tick heard by nobody but the person.
    for (const n of [3, 2, 1]) {
      await minuteries.attendre(n === 3 ? 450 : 750)
      if (direct.current !== d) return
      setCompte(n)
      d.micro.assourdir(sons.current.jouer('tic', 0.7) + 60)
      vibrerLeger()
    }
    await minuteries.attendre(750)
    if (direct.current !== d) return
    d.micro.assourdir(sons.current.jouer('antenne', 0.9) + 80)
    d.prendreLAntenne()
    setCompte(0)
    setPhase('direct')
    boucle.current = minuteries.chaque(100, () => {
      const reactions = d.avancer(0.1)
      const courant = d.etat()
      setEtat(courant)
      niveau.set(Math.max(0, Math.min(1, (courant.voix.niveauDb + 55) / 40)))
      if (reactions.length > 0) {
        setMessages((m) => [...m.slice(-11), ...chat.current.reagir(reactions)])
        for (const r of reactions) {
          if (r.type === 'bien') lancerCoeurs(3)
          if (r.type === 'bellePause') lancerCoeurs(5)
          if (r.type === 'retour') lancerCoeurs(2)
          if (r.type === 'bequille' || r.type === 'blanc') {
            d.micro.assourdir(120)
            vibrerErreur()
          }
        }
      }
      // A text read to its last word ends the segment, as a bulletin ends on its last line.
      const texteFini =
        courant.lecture !== null && courant.lecture.position >= courant.lecture.lus.length
      if (courant.t >= seg.dureeS || texteFini) void finir()
    })
  }, [seg, textes.texte, bouche, rebond, niveau, finir, lancerCoeurs, minuteries])

  // A segment lasts under a minute and replays in one tap: leaving asks nothing. A dialog
  // would let the dead air run on behind it, which is how it was (2026-10-24, the simulator).
  const quitter = useCallback(() => {
    arreterBoucle()
    void direct.current?.abandonner()
    direct.current = null
    router.back()
  }, [router])

  const rejouer = () => {
    // The last round gives its session back now; the new one claims it after.
    const ancien = direct.current
    direct.current = null
    void ancien?.liberer()
    setEtat(null)
    setPhase('brief')
    setManche((m) => m + 1)
  }

  const silenceS =
    etat && !etat.voix.parle ? (etat.voix.paroleS === 0 ? etat.t : etat.voix.silenceS) : 0
  const blancEnCours =
    phase === 'direct' && seg.regles.includes('blanc') && silenceS > seg.blancMaxS

  return (
    <FondSombre>
      <View style={styles.ecran}>
        <Plateau
          bouche={bouche}
          niveau={niveau}
          rebond={rebond}
          position={
            phase === 'compte' || phase === 'direct'
              ? 'scene'
              : phase === 'fin'
                ? 'resultat'
                : 'haut'
          }
        />
        <VoileBlanc actif={blancEnCours} />

        <View style={[styles.tete, { paddingTop: insets.top + espaces.xs }]}>
          <View style={styles.ligneTete}>
            <Pressable
              onPress={quitter}
              hitSlop={12}
              style={styles.fermer}
              accessibilityRole="button"
              accessibilityLabel={t('commun.fermer')}
            >
              <Icone sf="xmark" material="close" taille={18} couleur={couleurs.blanc} />
            </Pressable>
            {phase === 'direct' ? <PiluleDirect /> : null}
            <View style={styles.espace} />
            {phase === 'direct' && etat ? <Compteur spectateurs={etat.spectateurs} /> : null}
          </View>
          {phase === 'direct' && etat ? <Chrono t={etat.t} duree={seg.dureeS} /> : null}
          {phase === 'direct' && seg.prompteur && textes.texte ? (
            <Animated.View entering={FadeInDown.duration(250)}>
              <Prompteur texte={textes.texte} lecture={etat?.lecture ?? null} />
            </Animated.View>
          ) : null}
          {phase === 'direct' && seg.regles.includes('blanc') ? (
            <AlerteBlanc silenceS={silenceS} limiteS={seg.blancMaxS} />
          ) : null}
        </View>

        {phase === 'compte' ? (
          <View style={styles.centre} pointerEvents="none">
            <Animated.Text
              key={compte}
              entering={ZoomIn.springify(400).dampingRatio(0.6)}
              style={styles.compte}
            >
              {compte > 0 ? String(compte) : ''}
            </Animated.Text>
          </View>
        ) : null}

        {phase === 'direct' ? (
          <>
            <Coeurs
              coeurs={coeurs}
              retirer={(id) => setCoeurs((c) => c.filter((x) => x.id !== id))}
            />
            <View
              style={[styles.bas, { paddingBottom: insets.bottom + espaces.m }]}
              pointerEvents="none"
            >
              <ChatDirect messages={messages} />
              {seg.regles.includes('volume') ? (
                <Vumetre volumeDb={etat?.voix.volumeParoleDb ?? null} />
              ) : null}
              {textes.sujet ? (
                <View style={styles.sujetDirect}>
                  <Text style={styles.sujetDirectEtiquette}>
                    {t('jeux.enDirect.sujet').toUpperCase()}
                  </Text>
                  <Text style={styles.sujetDirectTexte} numberOfLines={2}>
                    {textes.sujet}
                  </Text>
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        {phase === 'brief' ? (
          <Animated.View
            key={manche}
            entering={FadeInUp.duration(320)}
            style={[styles.feuille, { paddingBottom: insets.bottom + espaces.m }]}
          >
            <Text style={styles.surtitre}>
              {`${t('jeux.enDirect.conducteur').toUpperCase()} · ${t('jeux.enDirect.segment', { n: index + 1 }).toUpperCase()}`}
            </Text>
            <Text style={styles.titre}>{textes.titre}</Text>
            <Text style={styles.consigne}>{textes.consigne}</Text>
            {textes.sujet ? (
              <View style={styles.sujet}>
                <Text style={styles.sujetEtiquette}>{t('jeux.enDirect.sujet').toUpperCase()}</Text>
                <Text style={styles.sujetTexte}>{textes.sujet}</Text>
              </View>
            ) : null}
            {textes.texte ? (
              <View style={styles.sujet}>
                <Text style={styles.sujetEtiquette}>{t('jeux.enDirect.aLire').toUpperCase()}</Text>
                <Text style={styles.sujetTexte} numberOfLines={4}>
                  {textes.texte}
                </Text>
              </View>
            ) : null}
            <View style={styles.objectifs}>
              <Ligne
                icone="trophy"
                texte={t('jeux.enDirect.gagner', { n: nombreEntier(seg.depart) })}
              />
              {seg.objectifs.map((o) => (
                <Ligne key={o.type} icone="etoile" texte={libelleObjectif(o)} />
              ))}
            </View>
            {motsAbsents ? (
              <Text style={styles.note}>{t('jeux.enDirect.motsIndisponibles')}</Text>
            ) : null}
            <View style={styles.pied}>
              <View style={styles.duree}>
                <Icone sf="clock.fill" material="schedule" taille={14} couleur={couleurs.or} />
                <Text style={styles.dureeTexte}>
                  {t('jeux.enDirect.surLAntenne', { n: seg.dureeS })}
                </Text>
              </View>
              <Bouton
                libelle={t('jeux.enDirect.prendreLAntenne')}
                onPress={() => void lancer()}
                relief
                style={styles.cta}
              />
            </View>
          </Animated.View>
        ) : null}

        {phase === 'fin' && resultat ? (
          <Fin
            resultat={resultat}
            insetBas={insets.bottom}
            suivant={resultat.gagne && suivant ? suivant.id : null}
            onRejouer={rejouer}
            onSuivant={(id) => router.replace({ pathname: '/jeux/en-direct/[id]', params: { id } })}
            onConducteur={() => router.back()}
          />
        ) : null}

        {phase === 'interrompu' || phase === 'microRefuse' ? (
          <Animated.View
            entering={FadeInUp.duration(280)}
            style={[styles.feuille, { paddingBottom: insets.bottom + espaces.m }]}
          >
            <Text style={styles.consigne}>
              {phase === 'interrompu'
                ? t('jeux.enDirect.interrompu')
                : t('jeux.enDirect.microRefuse')}
            </Text>
            {phase === 'microRefuse' ? (
              <Bouton
                libelle={t('jeux.enDirect.ouvrirReglages')}
                onPress={() => void Linking.openSettings()}
              />
            ) : (
              <Bouton libelle={t('jeux.enDirect.resultat.rejouer')} onPress={rejouer} relief />
            )}
          </Animated.View>
        ) : null}
      </View>
    </FondSombre>
  )
}

function Ligne({ icone, texte }: { icone: 'trophy' | 'etoile'; texte: string }) {
  return (
    <View style={styles.ligne}>
      {icone === 'trophy' ? (
        <Icone sf="trophy.fill" material="emoji-events" taille={16} couleur={couleurs.or} />
      ) : (
        <Icone sf="star.fill" material="star" taille={16} couleur={couleurs.or} />
      )}
      <Text style={styles.ligneTexte}>{texte}</Text>
    </View>
  )
}

function Fin({
  resultat,
  insetBas,
  suivant,
  onRejouer,
  onSuivant,
  onConducteur,
}: {
  resultat: Resultat
  insetBas: number
  suivant: string | null
  onRejouer: () => void
  onSuivant: (id: string) => void
  onConducteur: () => void
}) {
  const ecart = resultat.spectateurs - resultat.depart
  return (
    <Animated.View
      entering={FadeInUp.duration(380)}
      style={[styles.feuille, styles.fin, { paddingBottom: insetBas + espaces.m }]}
    >
      <Animated.Text
        entering={ZoomIn.delay(120).springify(500).dampingRatio(0.55)}
        style={[styles.verdict, !resultat.gagne && styles.verdictPerdu]}
      >
        {resultat.gagne ? t('jeux.enDirect.resultat.gagne') : t('jeux.enDirect.resultat.perdu')}
      </Animated.Text>
      <View
        style={styles.etoiles}
        accessibilityLabel={t('jeux.enDirect.progression', { n: resultat.etoiles, total: 3 })}
      >
        {[0, 1, 2].map((i) => (
          <Animated.View
            key={i}
            entering={
              i < resultat.etoiles
                ? ZoomIn.delay(700 + i * 320)
                    .springify(500)
                    .dampingRatio(0.55)
                : FadeIn.delay(300)
            }
          >
            <Icone
              sf="star.fill"
              material="star"
              taille={i === 1 ? 54 : 42}
              couleur={i < resultat.etoiles ? couleurs.or : 'rgba(255, 255, 255, 0.16)'}
            />
          </Animated.View>
        ))}
      </View>
      <Text style={styles.finSpectateurs}>
        {t('jeux.enDirect.resultat.finis', { n: nombreEntier(resultat.spectateurs) })}
      </Text>
      <Text style={[styles.ecart, ecart < 0 && styles.ecartNegatif]}>
        {ecart >= 0
          ? t('jeux.enDirect.resultat.gain', { n: nombreEntier(ecart) })
          : t('jeux.enDirect.resultat.perte', { n: nombreEntier(-ecart) })}
      </Text>
      {resultat.motsManquants ? (
        <Text style={styles.note}>{t('jeux.enDirect.resultat.motsManquants')}</Text>
      ) : null}
      {resultat.pire ? (
        <View style={styles.moment}>
          <Text style={styles.momentTexte}>{phraseMoment(resultat.pire)}</Text>
          <Text style={styles.conseil}>{conseil(resultat.pire.cause, resultat.pire.detail)}</Text>
        </View>
      ) : (
        <Text style={styles.consigne}>{t('jeux.enDirect.resultat.personne')}</Text>
      )}
      <View style={styles.objectifs}>
        {resultat.objectifs.map(({ objectif, atteint }) => (
          <View key={objectif.type} style={styles.ligne}>
            <Icone
              sf={atteint ? 'checkmark.circle.fill' : 'circle'}
              material={atteint ? 'check-circle' : 'radio-button-unchecked'}
              taille={18}
              couleur={atteint ? couleurs.vertSurNuit : couleurs.encre2}
            />
            <Text style={[styles.ligneTexte, !atteint && styles.ligneTexteEteinte]}>
              {libelleObjectif(objectif)}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.boutons}>
        {suivant ? (
          <>
            <Bouton
              libelle={t('jeux.enDirect.resultat.suivant')}
              onPress={() => onSuivant(suivant)}
              relief
            />
            <Bouton
              libelle={t('jeux.enDirect.resultat.rejouer')}
              onPress={onRejouer}
              variante="texte"
            />
          </>
        ) : (
          <>
            <Bouton libelle={t('jeux.enDirect.resultat.rejouer')} onPress={onRejouer} relief />
            <Bouton
              libelle={t('jeux.enDirect.resultat.retourConducteur')}
              onPress={onConducteur}
              variante="texte"
            />
          </>
        )}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.bleuNuit },
  tete: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: espaces.m,
    gap: espaces.s,
  },
  ligneTete: { flexDirection: 'row', alignItems: 'center', gap: espaces.s, minHeight: 36 },
  fermer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 8, 23, 0.5)',
  },
  espace: { flex: 1 },
  centre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  compte: {
    fontFamily: polices.extraBold,
    fontSize: 140,
    lineHeight: 150,
    color: couleurs.blanc,
    textShadowColor: 'rgba(255, 189, 89, 0.8)',
    textShadowRadius: 30,
  },
  bas: { position: 'absolute', left: espaces.m, right: espaces.m, bottom: 0, gap: espaces.s },
  sujetDirect: {
    backgroundColor: 'rgba(2, 8, 23, 0.72)',
    borderRadius: rayons.l,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.45)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  sujetDirectEtiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  sujetDirectTexte: {
    fontFamily: polices.bold,
    fontSize: 15,
    lineHeight: 20,
    color: couleurs.blanc,
  },
  feuille: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#071A3D',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.25)',
    paddingHorizontal: espaces.xl,
    paddingTop: espaces.xl,
    gap: espaces.s,
  },
  surtitre: { fontFamily: polices.extraBold, fontSize: 11, letterSpacing: 1.4, color: couleurs.or },
  titre: { ...typographie.titreEcran, color: couleurs.blanc },
  consigne: { ...typographie.corps, color: couleurs.encre3 },
  sujet: {
    borderRadius: rayons.l,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.4)',
    backgroundColor: 'rgba(255, 189, 89, 0.08)',
    padding: 14,
    gap: 4,
  },
  sujetEtiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  sujetTexte: { fontFamily: polices.bold, fontSize: 17, lineHeight: 24, color: couleurs.blanc },
  objectifs: { gap: 8, paddingVertical: espaces.xxs },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ligneTexte: { ...typographie.corpsFort, color: couleurs.blanc, flex: 1 },
  ligneTexteEteinte: { color: couleurs.encre2 },
  note: { ...typographie.petit, color: couleurs.orangeSurNuit },
  pied: { gap: espaces.s, paddingTop: espaces.xs },
  duree: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center' },
  dureeTexte: { fontFamily: polices.bold, fontSize: 13, color: couleurs.encre3 },
  cta: { alignSelf: 'stretch' },
  fin: { alignItems: 'stretch' },
  verdict: {
    fontFamily: polices.extraBold,
    fontSize: 44,
    lineHeight: 50,
    textAlign: 'center',
    color: couleurs.or,
    letterSpacing: -0.8,
  },
  verdictPerdu: { color: '#FF8A9E' },
  etoiles: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: espaces.s,
  },
  finSpectateurs: { ...typographie.titreSection, color: couleurs.blanc, textAlign: 'center' },
  ecart: {
    fontFamily: polices.bold,
    fontSize: 14,
    color: couleurs.vertSurNuit,
    textAlign: 'center',
  },
  ecartNegatif: { color: '#FF8A9E' },
  moment: {
    borderRadius: rayons.l,
    backgroundColor: 'rgba(255, 45, 85, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.35)',
    padding: 14,
    gap: 6,
  },
  momentTexte: { ...typographie.corpsFort, color: couleurs.blanc },
  conseil: { ...typographie.corps, color: couleurs.encre3 },
  boutons: { gap: espaces.xs, paddingTop: espaces.xs },
})
