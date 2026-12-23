import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useSharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AnneauProgression } from '@/components/AnneauProgression'
import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bulle } from '@/components/Bulle'
import { OrbeVoix, type ModeOrbe } from '@/components/debat/OrbeVoix'
import { PortraitRetor } from '@/components/PortraitRetor'
import { Bouton } from '@/components/ui/Bouton'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { Titre } from '@/components/ui/Titre'
import { useMinuteries } from '@/hooks/useMinuteries'
import { usePorteMicro } from '@/hooks/usePorteMicro'
import { t } from '@/i18n/fr'
import type { RaisonFinTour } from '@leq/domaine'

import { ClientDebat, invaliderDebats, type MessageSortant } from '@/services/debat'
import { AudioDebat } from '@/services/debatAudio'
import { dureeEstimeeMs, motsDits, niveauNormalise, texteCoupe } from '@/services/debatDirect'
import { maintenant } from '@/services/delai'
import { lireEtatMicro } from '@/services/micro'
import { supabase } from '@/services/supabase'
import { compter } from '@/services/usage'
import { FondSombre } from '@/theme/FondSombre'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// E3 · Le face-à-face, and E3b when it is cut (rebuilt 2026-12-23, ADR-015).
//
// A debate is spoken, so the screen is a voice: one living shape in the middle that moves with
// whoever is talking, a line under it that says who has the floor, and the controls of a call.
// The written exchange is there for whoever wants it, behind « Texte », and Rétor's words appear
// in it as he says them, never ahead of his voice.
//
// Two rules hold it together. **The server decides who has the floor** (`a_toi`, `a_retor`), and
// the screen draws that and nothing else (2026-09-19). And **the person can always take it
// back**: by speaking over Rétor, by the button, or by pausing everything.

type Phase = 'connexion' | 'a_toi' | 'reflexion' | 'retor' | 'interrompu' | 'termine'

type Ligne = { numero: number; locuteur: 'utilisateur' | 'retor'; texte: string }

const SILENCE_PAR_DEFAUT_MS = 2200
/** How often the shape is fed the loudness of whoever speaks. */
const RYTHME_MS = 33

function formater(secondes: number): string {
  const s = Math.max(0, Math.round(secondes))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function vibrer() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined)
}

export default function FaceAFace() {
  const theme = useTheme()
  useBarreEtatClaire()
  usePorteMicro()
  const minuteries = useMinuteries()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const clientRequetes = useQueryClient()
  const { debatId = '' } = useLocalSearchParams<{ debatId: string }>()
  const serre = height < 760

  const [phase, setPhase] = useState<Phase>('connexion')
  const [these, setThese] = useState('')
  const [lignes, setLignes] = useState<Ligne[]>([])
  const [partiel, setPartiel] = useState('')
  /** The number of the answer Rétor is saying, and the words of it already heard. */
  const [repliqueNumero, setRepliqueNumero] = useState<number | null>(null)
  const [repliqueDite, setRepliqueDite] = useState('')
  const [restantes, setRestantes] = useState<number | null>(null)
  const [dureeMax, setDureeMax] = useState(0)
  const [erreur, setErreur] = useState<string | null>(null)
  /** A call or an alarm took the microphone. */
  const [microCoupe, setMicroCoupe] = useState(false)
  /** The person muted it. */
  const [muet, setMuet] = useState(false)
  const [enPause, setEnPause] = useState(false)
  const [texteVisible, setTexteVisible] = useState(false)
  const [silenceMs, setSilenceMs] = useState(SILENCE_PAR_DEFAUT_MS)
  /** When the server stopped hearing a voice. The countdown is drawn from it. */
  const [silenceDepuis, setSilenceDepuis] = useState<number | null>(null)
  /** What the server said was left of that silence when it announced it. */
  const [silenceRestant, setSilenceRestant] = useState<number | null>(null)
  /** Why the last turn ended, so the line says what happened instead of « Rétor réfléchit ». */
  const [raisonFin, setRaisonFin] = useState<RaisonFinTour | null>(null)
  /** Off by default: the floor stays the person's until they say they have finished. */
  const [mainsLibres, setMainsLibres] = useState(false)
  /** The server gave the floor. False between a cut on the phone and the server's `a_toi`. */
  const [paroleConfirmee, setParoleConfirmee] = useState(false)
  /** The server speaks version 3: Rétor live, cut off by voice, the microphone closable. */
  const [direct, setDirect] = useState(false)
  /** How many answers of his have started: the hint about cutting in is said on the first. */
  const [repliquesEntendues, setRepliquesEntendues] = useState(0)
  // The server runs on stubs until the providers are wired. A stubbed transcript reads exactly
  // like a broken one, so the screen says which it is.
  const [provisoire, setProvisoire] = useState(false)

  const audio = useRef(new AudioDebat())
  const client = useRef<ClientDebat | null>(null)
  /** Counts down the voice still to be heard, when the server hands the floor back early. */
  const minuteurVoix = useRef<(() => void) | null>(null)
  /** The server gave the floor while the phone was paused: taken when the pause ends. */
  const aToiEnAttente = useRef(false)
  // Messages arrive faster than the screen renders: what they decide on is kept here, written
  // by the same hand that sets the state.
  const phaseRef = useRef<Phase>('connexion')
  const etatRef = useRef({ muet: false, enPause: false, direct: false, mainsLibres: false })
  const niveauMicro = useRef(-100)
  /** His answer as it stands, `vif` when it comes from the live voice. */
  const repliqueRef = useRef<{ numero: number; texte: string; vif: boolean } | null>(null)
  /** The answer whose voice is arriving, and whether any of it was heard. */
  const numeroEnCours = useRef<number | null>(null)
  const voixArrivee = useRef(false)
  /** The answer the person cut: whatever is still in flight for it is dropped. */
  const numeroCoupe = useRef<number | null>(null)

  const niveau = useSharedValue(0)
  const compte = useSharedValue(0)

  const allerA = useCallback((suivante: Phase) => {
    phaseRef.current = suivante
    setPhase(suivante)
  }, [])

  const ecrireLigne = useCallback((numero: number, locuteur: Ligne['locuteur'], texte: string) => {
    setLignes((courantes) =>
      courantes.some((l) => l.locuteur === locuteur && l.numero === numero)
        ? courantes.map((l) =>
            l.locuteur === locuteur && l.numero === numero ? { ...l, texte } : l,
          )
        : [...courantes, { numero, locuteur, texte }],
    )
  }, [])

  /**
   * His answer goes into the exchange. Whole when he finished it; cut, as far as it was heard,
   * the way the server keeps it.
   */
  const fermerLaReplique = useCallback(
    (entenduMs?: number) => {
      const replique = repliqueRef.current
      repliqueRef.current = null
      setRepliqueNumero(null)
      setRepliqueDite('')
      if (!replique) return
      const texte =
        entenduMs !== undefined && replique.vif
          ? texteCoupe(replique.texte, entenduMs, audio.current.recuMs())
          : replique.texte
      if (texte.trim() !== '') ecrireLigne(replique.numero, 'retor', texte)
    },
    [ecrireLigne],
  )

  const prendreLaParole = useCallback(() => {
    minuteurVoix.current?.()
    minuteurVoix.current = null
    aToiEnAttente.current = false
    fermerLaReplique()
    allerA('a_toi')
    setParoleConfirmee(true)
    setSilenceDepuis(null)
    setRaisonFin(null)
    setPartiel('')
    audio.current.veiller(null)
    audio.current.ecouter(true)
  }, [allerA, fermerLaReplique])

  /** The floor is the person's once Rétor's voice has finished playing, and not before. */
  const attendreLaFinDeSaVoix = useCallback(() => {
    if (etatRef.current.enPause) {
      aToiEnAttente.current = true
      return
    }
    const reste = audio.current.resteAJouerMs()
    if (reste <= 0) {
      prendreLaParole()
      return
    }
    minuteurVoix.current?.()
    minuteurVoix.current = minuteries.apres(reste, prendreLaParole)
  }, [minuteries, prendreLaParole])

  /**
   * The person cuts Rétor off, by voice or by the button. His voice stops at once on the phone;
   * what they say from here is kept and sent as soon as the server confirms the floor.
   */
  const couperRetor = useCallback(
    (parLaVoix: boolean) => {
      if (phaseRef.current !== 'retor') return
      const entendu = audio.current.entenduMs()
      audio.current.veiller(null)
      audio.current.taire()
      vibrer()
      // The server already gave the floor back and the phone was playing the tail of his
      // answer: it is the person's, and asking for it again would be refused.
      if (minuteurVoix.current) {
        prendreLaParole()
        return
      }
      numeroCoupe.current = numeroEnCours.current
      fermerLaReplique(entendu)
      audio.current.retenir(parLaVoix)
      allerA('a_toi')
      setParoleConfirmee(false)
      setSilenceDepuis(null)
      client.current?.envoyer({ type: 'reprendre_parole', entendu_ms: entendu })
    },
    [allerA, fermerLaReplique, prendreLaParole],
  )

  const surMessage = useCallback(
    (message: MessageSortant) => {
      switch (message.type) {
        case 'pret':
          setProvisoire(message.provisoire)
          setThese(message.these)
          setLignes(message.tours)
          setDureeMax(message.duree_max_s)
          setRestantes(Math.max(0, message.duree_max_s - message.secondes_parlees))
          setSilenceMs(message.silence_fin_tour_ms || SILENCE_PAR_DEFAUT_MS)
          etatRef.current.direct = message.direct === true
          setDirect(message.direct === true)
          return
        case 'a_toi':
          // The server has finished sending Rétor's voice; the phone has not finished saying it.
          // Taking the floor here would cut him off mid-sentence (2026-09-19).
          attendreLaFinDeSaVoix()
          return
        case 'parole':
          // A word cancels the countdown, a silence starts it. The floor itself moves on
          // `a_retor` and never here, so the person can always keep it by speaking.
          setSilenceRestant(message.restant_ms ?? null)
          setSilenceDepuis(message.actif ? null : maintenant())
          return
        case 'a_retor':
          audio.current.ecouter(false)
          audio.current.nouvelleReplique()
          setSilenceDepuis(null)
          setRaisonFin(message.raison)
          setParoleConfirmee(false)
          allerA('reflexion')
          vibrer()
          return
        case 'transcription':
          setPartiel(message.texte)
          return
        case 'mon_tour':
          ecrireLigne(message.numero, 'utilisateur', message.texte)
          setPartiel('')
          return
        case 'temps':
          setRestantes(message.secondes_restantes)
          return
        case 'reponse_partielle': {
          if (message.numero === numeroCoupe.current) return
          const replique = repliqueRef.current
          if (replique && replique.numero === message.numero) replique.texte = message.texte
          else {
            repliqueRef.current = { numero: message.numero, texte: message.texte, vif: true }
            setRepliqueNumero(message.numero)
          }
          return
        }
        case 'reponse_texte': {
          // What the debate keeps of his answer. Cut, it replaces the line on screen; written,
          // it arrives before his voice and is shown as he says it.
          if (message.numero === numeroCoupe.current) {
            if (message.texte.trim() !== '') ecrireLigne(message.numero, 'retor', message.texte)
            return
          }
          const replique = repliqueRef.current
          if (replique && replique.numero === message.numero) replique.texte = message.texte
          else {
            repliqueRef.current = { numero: message.numero, texte: message.texte, vif: false }
            setRepliqueNumero(message.numero)
          }
          return
        }
        case 'reponse_audio': {
          if (message.numero === numeroCoupe.current) return
          if (message.numero !== numeroEnCours.current) {
            numeroEnCours.current = message.numero
            voixArrivee.current = false
          }
          if (message.fin) {
            // His voice never came: his answer is read instead, so it is never lost.
            const replique = repliqueRef.current
            if (!voixArrivee.current && replique?.numero === message.numero) {
              fermerLaReplique()
              setTexteVisible(true)
            }
            return
          }
          if (message.donnees === '') return
          voixArrivee.current = true
          audio.current.jouer(message.donnees)
          if (phaseRef.current === 'reflexion') {
            allerA('retor')
            setRepliquesEntendues((n) => n + 1)
          }
          if (phaseRef.current === 'retor') {
            const { muet: coupe, enPause: pause, direct: vif } = etatRef.current
            if (vif && !coupe && !pause) audio.current.veiller(() => couperRetor(true))
          }
          return
        }
        case 'termine':
          allerA('termine')
          return
        case 'interrompu':
          allerA('interrompu')
          return
        case 'erreur':
          setErreur(message.message)
          allerA('interrompu')
          return
      }
    },
    [allerA, attendreLaFinDeSaVoix, couperRetor, ecrireLigne, fermerLaReplique],
  )

  // Over or cut, the debate stops listening at once: the end screens never hold the microphone.
  useEffect(() => {
    if (phase === 'termine' || phase === 'interrompu') void audio.current.fermerMicro()
  }, [phase])

  useEffect(() => {
    const sonore = audio.current
    let vivant = true
    const connecter = async () => {
      const { data } = await supabase.auth.getSession()
      const jeton = data.session?.access_token
      if (!jeton || !vivant) return
      const clientDebat = new ClientDebat(surMessage, (etat) => {
        if (etat === 'fermee' && vivant && phaseRef.current !== 'termine') allerA('interrompu')
      })
      client.current = clientDebat
      try {
        await sonore.demarrer(
          (donnees) => clientDebat.envoyer({ type: 'audio', donnees }),
          (etat) => {
            if (!vivant) return
            if (etat === 'coupe') {
              // A call or an alarm took the microphone. The turn ends with what was captured,
              // and the screen says it was the microphone and not the person.
              setMicroCoupe(true)
              clientDebat.envoyer({ type: 'fin_tour', raison: 'micro' })
            } else {
              setMicroCoupe(false)
            }
          },
          (db) => {
            niveauMicro.current = db
          },
        )
      } catch (erreurAudio) {
        // The microphone sentence only when the microphone is the cause. Anything else (the
        // audio session, the recorder, the context) is said as what it is.
        const etatMicro = await lireEtatMicro().catch(() => 'indetermine' as const)
        if (vivant) {
          setErreur(etatMicro === 'refuse' ? t('debat.microRefuse') : t('debat.audioIndisponible'))
          allerA('interrompu')
        }
        console.warn('debat: audio indisponible', erreurAudio)
        return
      }
      // The screen may have been left while the microphone was opening: hand it all back.
      if (!vivant) {
        clientDebat.fermer()
        void sonore.arreter()
        return
      }
      sonore.ecouter(false)
      clientDebat.ouvrir(jeton, debatId, 0)
    }
    void connecter()
    return () => {
      vivant = false
      minuteurVoix.current?.()
      minuteurVoix.current = null
      client.current?.fermer()
      client.current = null
      void sonore.arreter()
    }
  }, [debatId, surMessage, allerA])

  useEffect(() => {
    if (phase !== 'termine') return
    invaliderDebats(clientRequetes)
    compter('debat_termine')
  }, [phase, clientRequetes])

  // The shape follows whoever speaks, and the ring the silence about to pass the floor. Rétor's
  // words in the exchange follow his voice, a word at a time.
  const enDirect = phase === 'a_toi' || phase === 'retor' || phase === 'reflexion'
  useEffect(() => {
    if (!enDirect) {
      niveau.set(0)
      return
    }
    return minuteries.chaque(RYTHME_MS, () => {
      const courante = phaseRef.current
      const { muet: coupe, enPause: pause } = etatRef.current
      if (pause) niveau.set(0)
      else if (courante === 'retor') niveau.set(niveauNormalise(audio.current.niveauVoix()))
      else if (courante === 'a_toi' && !coupe) niveau.set(niveauNormalise(niveauMicro.current))
      else niveau.set(0)
    })
  }, [enDirect, minuteries, niveau])

  useEffect(() => {
    const decompte = phase === 'a_toi' && mainsLibres && silenceDepuis !== null && !enPause
    if (!decompte) {
      compte.set(0)
      return
    }
    const total = silenceRestant ?? silenceMs
    return minuteries.chaque(RYTHME_MS, () => {
      compte.set(Math.min(1, (maintenant() - silenceDepuis) / Math.max(1, total)))
    })
  }, [phase, mainsLibres, silenceDepuis, silenceRestant, silenceMs, enPause, minuteries, compte])

  useEffect(() => {
    if (repliqueNumero === null || !texteVisible) return
    return minuteries.chaque(120, () => {
      const replique = repliqueRef.current
      if (!replique) return
      const entendu = audio.current.entenduMs()
      const recu = audio.current.recuMs()
      const dit = replique.vif
        ? motsDits(replique.texte, entendu, recu)
        : motsDits(replique.texte, entendu, Math.max(recu, dureeEstimeeMs(replique.texte)))
      setRepliqueDite((avant) => (avant === dit ? avant : dit))
    })
  }, [repliqueNumero, texteVisible, minuteries])

  const mettreEnPause = useCallback(() => {
    const etat = etatRef.current
    if (etat.enPause) return
    if (minuteurVoix.current) aToiEnAttente.current = true
    minuteurVoix.current?.()
    minuteurVoix.current = null
    audio.current.pauser()
    audio.current.couperMicro(true)
    audio.current.veiller(null)
    etat.enPause = true
    setEnPause(true)
    setSilenceDepuis(null)
    if (etat.direct) client.current?.envoyer({ type: 'micro', ouvert: false })
    // An older server knows no closed microphone: hands free is suspended instead, so the
    // silence of the pause never passes the floor.
    else if (etat.mainsLibres) client.current?.envoyer({ type: 'mains_libres', actif: false })
  }, [])

  const reprendre = useCallback(() => {
    const etat = etatRef.current
    if (!etat.enPause) return
    etat.enPause = false
    setEnPause(false)
    audio.current.relancer()
    audio.current.couperMicro(etat.muet)
    if (etat.direct) client.current?.envoyer({ type: 'micro', ouvert: !etat.muet })
    else if (etat.mainsLibres) client.current?.envoyer({ type: 'mains_libres', actif: true })
    if (aToiEnAttente.current) {
      aToiEnAttente.current = false
      const reste = audio.current.resteAJouerMs()
      if (reste <= 0) prendreLaParole()
      else minuteurVoix.current = minuteries.apres(reste, prendreLaParole)
    } else if (phaseRef.current === 'retor' && etat.direct && !etat.muet) {
      audio.current.veiller(() => couperRetor(true))
    }
  }, [couperRetor, minuteries, prendreLaParole])

  // Leaving the app pauses the debate: Rétor stops where he is, nothing is sent, and the person
  // finds it paused when they come back.
  useEffect(() => {
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'background' && enDirect) mettreEnPause()
    })
    return () => abonnement.remove()
  }, [enDirect, mettreEnPause])

  const basculerMicro = () => {
    const etat = etatRef.current
    const coupe = !etat.muet
    etat.muet = coupe
    setMuet(coupe)
    if (etat.enPause) return
    audio.current.couperMicro(coupe)
    setSilenceDepuis(null)
    if (etat.direct) client.current?.envoyer({ type: 'micro', ouvert: !coupe })
    if (coupe) audio.current.veiller(null)
    else if (phaseRef.current === 'retor' && etat.direct) {
      audio.current.veiller(() => couperRetor(true))
    }
  }

  const finirMonTour = () => {
    if (phaseRef.current !== 'a_toi' || !paroleConfirmee) return
    audio.current.ecouter(false)
    setSilenceDepuis(null)
    allerA('reflexion')
    setParoleConfirmee(false)
    client.current?.envoyer({ type: 'fin_tour', raison: 'bouton' })
  }

  const basculerMainsLibres = () => {
    const etat = etatRef.current
    const actif = !etat.mainsLibres
    etat.mainsLibres = actif
    setMainsLibres(actif)
    setSilenceDepuis(null)
    // Paused on an older server, it is sent when the pause ends.
    if (!etat.enPause || etat.direct) client.current?.envoyer({ type: 'mains_libres', actif })
  }

  const terminer = () => {
    Alert.alert(t('debat.terminerTitre'), t('debat.terminerCorps'), [
      { text: t('debat.terminerContinuer'), style: 'cancel' },
      {
        text: t('debat.terminerOui'),
        style: 'destructive',
        onPress: () => {
          audio.current.ecouter(false)
          audio.current.taire()
          client.current?.envoyer({ type: 'terminer' })
        },
      },
    ])
  }

  if (phase === 'interrompu') {
    return (
      <FondSombre>
        <View
          style={[
            styles.centre,
            { backgroundColor: theme.hero, paddingTop: insets.top, paddingBottom: insets.bottom },
          ]}
        >
          <Bulle taille="moyenne" visage="attend" calme />
          <Titre niveau="ecran" centre>
            {t('debat.interrompuTitre')}
          </Titre>
          <Text
            style={[typographie.corps, styles.texteCentre, { color: theme.heroTexteSecondaire }]}
          >
            {erreur ?? t('debat.interrompuCorps')}
          </Text>
          <View style={styles.actionsCentre}>
            <Bouton
              libelle={t('debat.reprendre')}
              onPress={() => router.replace(`/face-a-face/${debatId}`)}
            />
            <Bouton
              libelle={t('debat.reprendreAutre')}
              variante="secondaire"
              onPress={() => router.replace('/face-a-face')}
            />
          </View>
        </View>
      </FondSombre>
    )
  }

  if (phase === 'termine') {
    return (
      <FondSombre>
        <View
          style={[
            styles.centre,
            { backgroundColor: theme.hero, paddingTop: insets.top, paddingBottom: insets.bottom },
          ]}
        >
          <Bulle taille="moyenne" visage="sourit" calme />
          <Titre niveau="ecran" centre>
            {t('debat.debriefEnCours')}
          </Titre>
          <Text
            style={[typographie.corps, styles.texteCentre, { color: theme.heroTexteSecondaire }]}
          >
            {t('debat.debriefEnCoursDetail')}
          </Text>
          <View style={styles.actionsCentre}>
            <Bouton
              libelle={t('debat.voirDebrief')}
              onPress={() => router.replace(`/face-a-face/${debatId}/debrief`)}
            />
          </View>
        </View>
      </FondSombre>
    )
  }

  const partDuTemps = dureeMax > 0 && restantes !== null ? restantes / dureeMax : 1
  const presqueFini = restantes !== null && restantes <= 30
  const compteEnCours = phase === 'a_toi' && mainsLibres && silenceDepuis !== null && !enPause
  const premierTour = lignes.length === 0

  // A switched-off microphone is not listening: the shape dims instead of glowing as if it were.
  const mode: ModeOrbe =
    phase === 'connexion' || enPause || (phase === 'a_toi' && (muet || microCoupe))
      ? 'repos'
      : phase === 'retor'
        ? 'retor'
        : phase === 'reflexion'
          ? 'reflexion'
          : 'toi'

  const etat = enPause
    ? t('debat.enPause')
    : phase === 'connexion'
      ? t('debat.connexion')
      : phase === 'retor'
        ? t('debat.retorParle')
        : phase === 'reflexion'
          ? t('debat.retorReflechit')
          : compteEnCours
            ? t('debat.retorVaRepondre')
            : t('debat.aToi')

  // One line under the state, only when there is something the person needs to know now.
  const precision = enPause
    ? null
    : phase === 'reflexion'
      ? raisonFin === 'micro'
        ? t('debat.microCoupeTour')
        : raisonFin === 'plafond'
          ? t('debat.tempsEpuise')
          : null
      : phase === 'retor'
        ? muet
          ? t('debat.microEteint')
          : direct && repliquesEntendues <= 1
            ? t('debat.couperEnParlant')
            : null
        : phase === 'a_toi'
          ? microCoupe
            ? t('debat.microCoupe')
            : muet
              ? t('debat.microEteint')
              : premierTour && partiel === ''
                ? t('debat.premierMot')
                : null
          : null

  const tailleOrbe = texteVisible ? (serre ? 92 : 112) : serre ? 188 : 232

  return (
    <FondSombre>
      <View style={[styles.ecran, { backgroundColor: theme.hero, paddingTop: insets.top + 6 }]}>
        <View style={styles.entete}>
          <View
            accessible
            accessibilityLabel={
              restantes === null
                ? undefined
                : t('debat.tempsRestant', { temps: formater(restantes) })
            }
            style={[
              styles.chrono,
              {
                borderColor: presqueFini ? couleurs.orange : theme.heroBordure,
                backgroundColor: presqueFini ? couleurs.orangeSurNuitFond : 'transparent',
              },
            ]}
          >
            <AnneauProgression
              progression={partDuTemps}
              diametre={14}
              epaisseur={2.5}
              couleur={presqueFini ? couleurs.orange : couleurs.or}
            />
            <Text
              style={[
                styles.chronoTexte,
                { color: presqueFini ? couleurs.orange : theme.heroTexte },
              ]}
            >
              {restantes === null ? '--:--' : formater(restantes)}
            </Text>
          </View>
          <View style={styles.identite}>
            <PortraitRetor taille={26} />
            <Text style={[styles.identiteNom, { color: theme.heroTexte }]}>{t('debat.retor')}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={texteVisible ? t('debat.masquerTexte') : t('debat.afficherTexte')}
            accessibilityState={{ selected: texteVisible }}
            onPress={() => setTexteVisible((v) => !v)}
            hitSlop={10}
            style={({ pressed }) => [
              styles.pastille,
              {
                borderColor: texteVisible ? couleurs.encre3 : theme.heroBordure,
                backgroundColor: texteVisible ? couleurs.voileClair : 'transparent',
              },
              pressed && styles.presse,
            ]}
          >
            <Icone
              sf="text.bubble"
              material="subtitles"
              taille={14}
              couleur={texteVisible ? couleurs.blanc : theme.heroTexteSecondaire}
            />
            <Text
              style={[
                styles.pastilleTexte,
                { color: texteVisible ? couleurs.blanc : theme.heroTexteSecondaire },
              ]}
            >
              {t('debat.texte')}
            </Text>
          </Pressable>
        </View>

        <Animated.View layout={LinearTransition.duration(320)} style={styles.these}>
          <Text style={[styles.theseEtiquette, { color: theme.heroTexteSecondaire }]}>
            {t('debat.theseDeRetor')}
          </Text>
          <Text
            style={[styles.theseTexte, { color: theme.heroTexte }]}
            numberOfLines={texteVisible || serre ? 2 : 3}
          >
            {these === '' ? ' ' : `« ${these} »`}
          </Text>
          {provisoire ? (
            <Text style={[styles.provisoire, { color: couleurs.or }]}>{t('debat.provisoire')}</Text>
          ) : null}
        </Animated.View>

        <Animated.View
          layout={LinearTransition.duration(320)}
          style={[styles.scene, texteVisible ? styles.sceneRangee : styles.sceneColonne]}
        >
          <OrbeVoix mode={mode} niveau={niveau} compte={compte} taille={tailleOrbe} />
          <View style={[styles.etat, texteVisible && styles.etatRangee]}>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={[
                texteVisible ? styles.etatTexteCompact : styles.etatTexte,
                { color: theme.heroTexte },
                texteVisible && styles.texteGauche,
              ]}
            >
              {etat}
            </Text>
            {precision ? (
              <Animated.Text
                key={precision}
                entering={FadeIn.duration(220)}
                exiting={FadeOut.duration(160)}
                style={[
                  styles.precision,
                  { color: theme.heroTexteSecondaire },
                  texteVisible && styles.texteGauche,
                ]}
              >
                {precision}
              </Animated.Text>
            ) : null}
          </View>
        </Animated.View>

        {texteVisible ? (
          <Animated.View
            entering={FadeIn.duration(260)}
            exiting={FadeOut.duration(180)}
            style={[styles.fil, { borderColor: theme.heroBordure }]}
          >
            <Transcription
              lignes={lignes}
              repliqueNumero={repliqueNumero}
              repliqueDite={repliqueDite}
              partiel={phase === 'a_toi' ? partiel : ''}
            />
          </Animated.View>
        ) : (
          <View style={styles.vide} />
        )}

        <View style={[styles.commandes, { paddingBottom: insets.bottom + espaces.s }]}>
          <ActionPrincipale
            phase={phase}
            enPause={enPause}
            paroleConfirmee={paroleConfirmee}
            regle={premierTour && !mainsLibres}
            onFini={finirMonTour}
            onCouper={() => couperRetor(false)}
            onReprendre={reprendre}
          />
          <View style={styles.rangee}>
            <BoutonRond
              sf={muet ? 'mic.slash.fill' : 'mic.fill'}
              material={muet ? 'mic-off' : 'mic'}
              libelle={t('debat.micro')}
              accessibilite={muet ? t('debat.rallumerMicro') : t('debat.couperMicro')}
              actif={muet}
              onPress={basculerMicro}
              desactive={phase === 'connexion'}
            />
            <BoutonRond
              sf="waveform"
              material="graphic-eq"
              libelle={t('debat.mainsLibres')}
              accessibilite={t('debat.mainsLibres')}
              interrupteur
              actif={mainsLibres}
              onPress={basculerMainsLibres}
              desactive={phase === 'connexion'}
            />
            <BoutonRond
              sf="pause.fill"
              material="pause"
              libelle={t('debat.pause')}
              accessibilite={enPause ? t('debat.reprendrePause') : t('debat.pause')}
              actif={enPause}
              onPress={enPause ? reprendre : mettreEnPause}
              desactive={phase === 'connexion'}
            />
            <BoutonRond
              sf="xmark"
              material="close"
              libelle={t('debat.terminerOui')}
              accessibilite={t('debat.terminer')}
              danger
              onPress={terminer}
            />
          </View>
        </View>
      </View>
    </FondSombre>
  )
}

/** The one action that fits the moment, always in the same place. */
function ActionPrincipale({
  phase,
  enPause,
  paroleConfirmee,
  regle,
  onFini,
  onCouper,
  onReprendre,
}: {
  phase: Phase
  enPause: boolean
  paroleConfirmee: boolean
  regle: boolean
  onFini: () => void
  onCouper: () => void
  onReprendre: () => void
}) {
  if (enPause) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onReprendre}
        style={({ pressed }) => [styles.principal, styles.principalPlein, pressed && styles.presse]}
      >
        <Icone sf="play.fill" material="play-arrow" taille={16} couleur={couleurs.bleuNuit} />
        <Text style={[styles.principalTexte, { color: couleurs.bleuNuit }]}>
          {t('debat.reprendrePause')}
        </Text>
      </Pressable>
    )
  }
  if (phase === 'a_toi') {
    return (
      <View style={styles.principalBloc}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !paroleConfirmee }}
          disabled={!paroleConfirmee}
          onPress={onFini}
          style={({ pressed }) => [
            styles.principal,
            styles.principalPlein,
            !paroleConfirmee && styles.principalAttente,
            pressed && styles.presse,
          ]}
        >
          <Text style={[styles.principalTexte, { color: couleurs.bleuNuit }]}>
            {t('debat.jaiFini')}
          </Text>
        </Pressable>
        {regle ? (
          <Text style={[styles.regle, { color: couleurs.encre2 }]}>{t('debat.regleParole')}</Text>
        ) : null}
      </View>
    )
  }
  if (phase === 'retor') {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onCouper}
        style={({ pressed }) => [
          styles.principal,
          styles.principalContour,
          { borderColor: couleurs.or },
          pressed && styles.presse,
        ]}
      >
        <Icone sf="hand.raised.fill" material="pan-tool" taille={16} couleur={couleurs.or} />
        <Text style={[styles.principalTexte, { color: couleurs.or }]}>
          {t('debat.reprendreParole')}
        </Text>
      </Pressable>
    )
  }
  // Connecting, or Rétor thinking: nothing to press, and the place stays where it is.
  return <View style={styles.principal} />
}

/** A control of the call: a round button, its name under it. */
function BoutonRond({
  sf,
  material,
  libelle,
  accessibilite,
  actif = false,
  interrupteur = false,
  danger = false,
  desactive = false,
  onPress,
}: {
  sf: NomSF
  material: NomMaterial
  libelle: string
  accessibilite: string
  actif?: boolean
  interrupteur?: boolean
  danger?: boolean
  desactive?: boolean
  onPress: () => void
}) {
  const fond = danger ? couleurs.rouge : actif ? couleurs.blanc : couleurs.voile
  const encre = danger ? couleurs.blanc : actif ? couleurs.bleuNuit : couleurs.blanc
  return (
    <Pressable
      accessibilityRole={interrupteur ? 'switch' : 'button'}
      accessibilityLabel={accessibilite}
      accessibilityState={
        interrupteur ? { checked: actif, disabled: desactive } : { disabled: desactive }
      }
      disabled={desactive}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.rond,
        desactive && styles.rondEteint,
        pressed && styles.presse,
      ]}
    >
      <View style={[styles.rondDisque, { backgroundColor: fond }]}>
        <Icone sf={sf} material={material} taille={22} couleur={encre} />
      </View>
      <Text style={[styles.rondLibelle, { color: couleurs.encre3 }]} numberOfLines={1}>
        {libelle}
      </Text>
    </Pressable>
  )
}

/**
 * The exchange as text, the way a script reads: who speaks, then what they said. Rétor's line
 * grows with his voice; the person's grows as they are heard.
 */
function Transcription({
  lignes,
  repliqueNumero,
  repliqueDite,
  partiel,
}: {
  lignes: Ligne[]
  repliqueNumero: number | null
  repliqueDite: string
  partiel: string
}) {
  const defilement = useRef<ScrollView | null>(null)
  const enCours =
    repliqueNumero !== null &&
    repliqueDite !== '' &&
    !lignes.some((l) => l.numero === repliqueNumero)
  return (
    <ScrollView
      ref={defilement}
      style={styles.filDefilement}
      contentContainerStyle={styles.filContenu}
      showsVerticalScrollIndicator={false}
      onContentSizeChange={() => defilement.current?.scrollToEnd({ animated: true })}
    >
      {[...lignes].sort(parTour).map((ligne) => (
        <Replique
          key={`${ligne.locuteur}-${ligne.numero}`}
          deRetor={ligne.locuteur === 'retor'}
          texte={ligne.texte}
        />
      ))}
      {enCours ? <Replique deRetor texte={repliqueDite} /> : null}
      {partiel !== '' ? <Replique deRetor={false} texte={partiel} provisoire /> : null}
    </ScrollView>
  )
}

/** In the order they were said: a turn number is the debate's own order. */
function parTour(a: Ligne, b: Ligne): number {
  return a.numero - b.numero
}

function Replique({
  deRetor,
  texte,
  provisoire = false,
}: {
  deRetor: boolean
  texte: string
  provisoire?: boolean
}) {
  return (
    <View style={styles.replique}>
      <Text style={[styles.locuteur, { color: deRetor ? couleurs.voixRetorClair : couleurs.or }]}>
        {deRetor ? t('debat.retor') : t('debat.toi')}
      </Text>
      <Text
        style={[styles.repliqueTexte, { color: provisoire ? couleurs.encre2 : couleurs.blanc }]}
      >
        {texte}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: espaces.l,
    minHeight: 40,
  },
  chrono: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    borderWidth: 1,
    minWidth: 76,
  },
  chronoTexte: {
    fontFamily: polices.bold,
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
  identite: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  identiteNom: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  pastille: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    borderWidth: 1,
    minWidth: 76,
    justifyContent: 'center',
  },
  pastilleTexte: { fontFamily: polices.bold, fontSize: 13, lineHeight: 17 },
  these: {
    alignItems: 'center',
    paddingHorizontal: espaces.xl,
    paddingTop: espaces.m,
    gap: 4,
  },
  theseEtiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  theseTexte: {
    fontFamily: polices.bold,
    fontSize: 18,
    lineHeight: 25,
    textAlign: 'center',
  },
  provisoire: {
    fontFamily: polices.medium,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  scene: { alignItems: 'center' },
  sceneColonne: { flex: 1, justifyContent: 'center', gap: espaces.xs },
  sceneRangee: {
    flexDirection: 'row',
    paddingHorizontal: espaces.m,
    paddingTop: espaces.xs,
    gap: espaces.xs,
  },
  etat: { alignItems: 'center', gap: 6, paddingHorizontal: espaces.xl, minHeight: 64 },
  etatRangee: { flex: 1, alignItems: 'flex-start', paddingHorizontal: 0, minHeight: 0 },
  etatTexte: {
    fontFamily: polices.extraBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  etatTexteCompact: { fontFamily: polices.extraBold, fontSize: 20, lineHeight: 26 },
  precision: {
    fontFamily: polices.medium,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  texteGauche: { textAlign: 'left' },
  fil: {
    flex: 1,
    marginHorizontal: espaces.l,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  filDefilement: { flex: 1 },
  filContenu: { paddingVertical: espaces.m, gap: espaces.m },
  vide: { height: 0 },
  replique: { gap: 3 },
  locuteur: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  repliqueTexte: { fontFamily: polices.medium, fontSize: 16, lineHeight: 23 },
  commandes: { paddingHorizontal: espaces.l, paddingTop: espaces.s, gap: espaces.m },
  principalBloc: { gap: espaces.xs },
  principal: {
    minHeight: 54,
    borderRadius: rayons.pilule,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: espaces.xs,
  },
  principalPlein: { backgroundColor: couleurs.or },
  principalAttente: { opacity: 0.5 },
  principalContour: { borderWidth: 1.5 },
  principalTexte: { fontFamily: polices.extraBold, fontSize: 17, lineHeight: 21 },
  regle: { ...typographie.petit, textAlign: 'center' },
  rangee: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: espaces.xs },
  rond: { alignItems: 'center', gap: 6, width: 72 },
  rondDisque: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rondEteint: { opacity: 0.4 },
  rondLibelle: { fontFamily: polices.semiBold, fontSize: 12, lineHeight: 16 },
  presse: { opacity: 0.8 },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaces.m,
    padding: espaces.xl,
  },
  texteCentre: { textAlign: 'center' },
  actionsCentre: { alignSelf: 'stretch', gap: espaces.xs, marginTop: espaces.m },
})
