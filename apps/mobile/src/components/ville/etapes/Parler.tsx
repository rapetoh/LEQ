// The steps where the person speaks alone: deliver a written text with its pauses (dire),
// improvise on a drawn subject with a plan (improviser), tell a story that uses drawn cards
// (raconter), and warm the voice up in front of the mirror (echauffer).
import {
  cibleDire,
  CONNECTEURS,
  REGLAGES_RANG,
  reglagesEchauffer,
  secondesSouffle,
  verdictDire,
  verdictEchauffer,
  verdictImproviser,
  verdictRaconter,
  virelangueDit,
  type Blanc,
  type EtapeDe,
  type Rang,
} from '@leq/domaine'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'

import { AlerteBlanc } from '@/components/enDirect/Hud'
import { Bouton } from '@/components/ui/Bouton'
import { t } from '@/i18n/fr'
import { fusionnerLectures, motsALire, suivreLecture, type Lecture } from '@/services/mots'
import { nombreEntier } from '@/services/nombres'
import { jugerPhrase } from '@/services/ville/donnees'
import type { BilanSeance, Seance } from '@/services/ville/seance'
import { vibrerErreur, vibrerLeger, vibrerSucces } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'
import { autoriserEcoute } from '@/services/micro'

import {
  AttenteReseau,
  BoutonFini,
  cadrer,
  cadrerParole,
  CompteARebours,
  Feuille,
  horloge,
  Jauge,
  type LigneBilan,
  mesuresDe,
  momentsBequilles,
  momentsBlancs,
  niveauVoix,
  Objectif,
  Objectifs,
  paroleDe,
  type PropsEtape,
  Puce,
  RetourVoix,
  Surtitre,
  TitreFeuille,
  useSeanceEtape,
  Vitre,
  useMesureHaut,
  useMesureBas,
} from './commun'

const VUES_SCENE = ['micro', 'scene', 'orateur', 'miroir', 'large']

function Encart({ titre, children }: { titre: string; children: string }) {
  return (
    <View style={styles.encart}>
      <Surtitre>{titre}</Surtitre>
      <Text style={styles.encartTexte}>{children}</Text>
    </View>
  )
}

// ── Dire ──────────────────────────────────────────────────────────────────────────────────

interface MotAffiche {
  texte: string
  /** Index of the word in the text as the reading is followed (normalised words). */
  index: number
  /** A pause is due after this word. */
  marque: boolean
}

/** The text as shown, word by word, with its pause marks, and the plain text to follow. */
export function decouperTexte(texte: string) {
  const mots: MotAffiche[] = []
  let compte = 0
  for (const jeton of texte.split(/\s+/).filter(Boolean)) {
    const marque = jeton.includes('/')
    const propre = jeton.replace(/\//g, '')
    const parts = motsALire(propre).length
    if (parts === 0) {
      const precedent = mots[mots.length - 1]
      if (precedent) {
        if (propre) precedent.texte += ` ${propre}`
        if (marque) precedent.marque = true
      }
      continue
    }
    mots.push({ texte: propre, index: compte, marque })
    compte += parts
  }
  const marques = mots.filter((m) => m.marque).map((m) => m.index + 1)
  return { mots, total: compte, marques, propre: texte.replace(/\//g, ' ') }
}

function lignesDe(mots: readonly MotAffiche[]): MotAffiche[][] {
  const lignes: MotAffiche[][] = []
  let courante: MotAffiche[] = []
  mots.forEach((m, i) => {
    courante.push(m)
    if (m.marque || /[,.;:?!]$/.test(m.texte) || courante.length >= 6 || i === mots.length - 1) {
      lignes.push(courante)
      courante = []
    }
  })
  return lignes
}

function Prompteur({ mots, lecture }: { mots: readonly MotAffiche[]; lecture: Lecture | null }) {
  const lignes = useMemo(() => lignesDe(mots), [mots])
  const position = lecture?.position ?? 0
  const i = Math.max(
    0,
    lignes.findIndex((l) => position <= l[l.length - 1]!.index),
  )
  const ligne = lignes[i]
  const suivante = lignes[i + 1]
  return (
    <View style={styles.prompteur}>
      {ligne ? (
        <Animated.Text key={i} entering={FadeInDown.duration(200)} style={styles.prompteurTexte}>
          {ligne.map((m, k) => (
            <Text
              key={m.index}
              style={
                m.index < position
                  ? lecture?.lus[m.index]
                    ? styles.motLu
                    : styles.motSaute
                  : styles.motAVenir
              }
            >
              {m.texte}
              {m.marque ? <Text style={styles.marque}>{'  |'}</Text> : null}
              {k < ligne.length - 1 ? ' ' : ''}
            </Text>
          ))}
        </Animated.Text>
      ) : null}
      {suivante ? (
        <Text style={styles.prompteurSuite} numberOfLines={2}>
          {suivante.map((m) => m.texte + (m.marque ? '  |' : '')).join(' ')}
        </Text>
      ) : null}
    </View>
  )
}

export function EtapeDire({ etape, ctx, surFin, surEchec }: PropsEtape<'dire'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const decoupe = useMemo(() => decouperTexte(etape.texte), [etape.texte])
  const cible = Math.round(cibleDire(etape, ctx.rang))
  const { compte, lancer, arreter, liberer, jouer, minuteries } = useSeanceEtape()
  const [phase, setPhase] = useState<'brief' | 'direct' | 'fin'>('brief')
  const [lecture, setLecture] = useState<Lecture | null>(null)
  const [temps, setTemps] = useState(0)
  const [voix, setVoix] = useState({ niveau: 0, parle: false, texte: '' })

  const pauses = useRef(new Set<number>())
  const finLecture = useRef<number | null>(null)
  const lectureRef = useRef<Lecture | null>(null)
  const fini = useRef(false)

  useEffect(() => {
    cadrerParole(ctx, ...VUES_SCENE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finir = useCallback(async () => {
    if (fini.current) return
    fini.current = true
    setPhase('fin')
    const b = await arreter()
    if (!b) return
    if (b.paroleS < 2) {
      await liberer()
      surEchec('rien')
      return
    }
    if (b.motsAbsents) {
      await liberer()
      surEchec('mots')
      return
    }
    const lu = Math.min(1, (lectureRef.current?.position ?? 0) / Math.max(1, decoupe.total))
    const dureeS = finLecture.current ?? b.dureeS
    const v = verdictDire(etape, ctx.rang, { dureeS, lu, pauses: pauses.current.size })
    const ms = jouer(v.gagnee ? 'gagne' : 'perdu')
    minuteries.apres(ms + 600, () => void liberer())
    const lignes: LigneBilan[] = [
      {
        texte: v.fini ? t('ville.dire.lu') : t('ville.dire.luPartiel', { n: Math.round(lu * 100) }),
        ok: v.fini,
      },
      {
        texte: t('ville.dire.duree', {
          n: nombreEntier(Math.round(dureeS)),
          cible: nombreEntier(Math.round(v.cible)),
        }),
        ok: v.rythme,
      },
    ]
    if (decoupe.marques.length > 0) {
      lignes.push({
        texte: t('ville.dire.pausesFaites', {
          n: pauses.current.size,
          total: decoupe.marques.length,
        }),
        ok: v.respire,
      })
    }
    surFin({
      mecanique: 'dire',
      gagnee: v.gagnee,
      parlee: true,
      moments: [
        ...momentsBlancs(b, 2.5),
        ...momentsBequilles(b),
        { t: dureeS, genre: 'texte', detail: String(Math.round(lu * 100)), effet: 0 },
      ],
      lignes,
      conseil: v.gagnee ? null : etape.conseil,
      mesures: mesuresDe(b, 2.5),
      parole: paroleDe(b, 2.5),
      resultat: { lu, dureeS, pauses: pauses.current.size },
    })
  }, [arreter, ctx.rang, decoupe, etape, jouer, liberer, minuteries, surEchec, surFin])

  const tic = (s: Seance) => {
    const maintenant = s.temps()
    setTemps(maintenant)
    setVoix({
      niveau: niveauVoix(s.voix().niveauDb),
      parle: s.voix().parle,
      texte: s.texteRecent(),
    })
    // Never behind what was already read: the recogniser revises and sometimes drops words.
    const l = fusionnerLectures(lectureRef.current, suivreLecture(decoupe.propre, s.mots()))
    lectureRef.current = l
    setLecture(l)
    if (l.position >= decoupe.total && finLecture.current === null) {
      finLecture.current = maintenant
      minuteries.apres(900, () => void finir())
    }
    if (maintenant >= cible * 2.2) void finir()
  }
  const ticRef = useRef(tic)
  useLayoutEffect(() => {
    ticRef.current = tic
  })

  const commencer = async () => {
    setPhase('direct')
    const s = await lancer({
      plateau: ctx.plateau,
      bruit: ctx.bruit,
      surEchec,
      surTic: (x) => ticRef.current(x),
      options: {
        motsCles: decoupe.mots
          .map((m) => m.texte.replace(/[^\p{L}'-]/gu, ''))
          .filter((m) => m.length > 3),
      },
    })
    if (!s) {
      setPhase('brief')
      return
    }
    // A pause counts where a mark is: speech resuming after half a second, at the mark.
    s.micro.ecoute.surEvenement((e) => {
      if (e.type !== 'parole' || e.apresSilenceS < 0.45) return
      const p = lectureRef.current?.position ?? 0
      const marque = decoupe.marques.find((m) => Math.abs(m - p) <= 1 && !pauses.current.has(m))
      if (marque !== undefined) {
        pauses.current.add(marque)
        vibrerLeger()
      }
    })
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <View style={styles.encart}>
          <Surtitre>{t('ville.dire.aLire')}</Surtitre>
          <Text style={styles.apercu} numberOfLines={6}>
            {decoupe.mots.map((m) => m.texte + (m.marque ? '  |' : '')).join(' ')}
          </Text>
        </View>
        <Objectifs>
          <Objectif genre="temps">{t('ville.dire.cible', { n: nombreEntier(cible) })}</Objectif>
          {decoupe.marques.length > 0 ? (
            <Objectif genre="voix">{t('ville.dire.pauses')}</Objectif>
          ) : null}
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {compte === 0 ? (
          <>
            <Vitre style={styles.ligneVitre}>
              <Text style={styles.chrono}>{horloge(temps)}</Text>
              <Text style={styles.cible}>{t('ville.dire.cible', { n: nombreEntier(cible) })}</Text>
            </Vitre>
            <Prompteur mots={decoupe.mots} lecture={lecture} />
          </>
        ) : null}
      </View>
      <CompteARebours n={compte} />
      {phase === 'direct' && compte === 0 && temps > 5 ? (
        <View style={[styles.bas, { paddingBottom: ctx.bas + espaces.s }]} onLayout={mesurerBas}>
          <RetourVoix
            niveau={voix.niveau}
            parle={voix.parle}
            texte={voix.texte}
            invite={t('ville.scene.aToi')}
          />
          <BoutonFini onPress={() => void finir()} />
        </View>
      ) : null}
    </>
  )
}

// ── Improviser ────────────────────────────────────────────────────────────────────────────

const GROUPES_CONNECTEURS: readonly (readonly string[])[] = [
  ["d'abord", 'premièrement', 'pour commencer'],
  ['ensuite', 'deuxièmement', 'puis'],
  ['enfin', 'pour finir', 'pour conclure', 'en conclusion', 'finalement'],
]

export function EtapeImproviser({ etape, index, ctx, surFin, surEchec }: PropsEtape<'improviser'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const reglage = REGLAGES_RANG[ctx.rang]
  const duree = Math.round(etape.duree_s * reglage.duree)
  const [sujet] = useState(() => etape.sujets[Math.floor(Math.random() * etape.sujets.length)]!)
  const { compte, lancer, arreter, rejuger, liberer, jouer, minuteries } = useSeanceEtape()
  const [phase, setPhase] = useState<'brief' | 'prepa' | 'direct' | 'fin' | 'reseau'>('brief')
  const [prepa, setPrepa] = useState(etape.preparation_s)
  const [voix, setVoix] = useState({ niveau: 0, parle: false, texte: '' })
  const [temps, setTemps] = useState(0)
  const [silence, setSilence] = useState(0)
  const [connecteurs, setConnecteurs] = useState<string[]>([])
  const [interdits, setInterdits] = useState<string[]>([])
  const [alerte, setAlerte] = useState<string | null>(null)
  const connecteursRef = useRef<string[]>([])
  const interditsRef = useRef<string[]>([])
  const fini = useRef(false)

  useEffect(() => {
    cadrerParole(ctx, ...VUES_SCENE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const conclure = useCallback(
    async (b: BilanSeance) => {
      const elements = [...new Set(b.jugees.flatMap((j) => j.cites))]
      const v = verdictImproviser(etape, ctx.rang, {
        dureeS: b.dureeS,
        paroleS: b.paroleS,
        blancs: b.blancs,
        connecteurs: connecteursRef.current,
        interdits: interditsRef.current,
        elements,
      })
      const ms = jouer(v.gagnee ? 'gagne' : 'perdu')
      minuteries.apres(ms + 600, () => void liberer())
      const lignes: LigneBilan[] = [
        { texte: v.tenu ? t('ville.improviser.tenu') : t('ville.improviser.pasTenu'), ok: v.tenu },
      ]
      if (etape.structure)
        lignes.push({
          texte: v.structure ? t('ville.improviser.plan') : t('ville.improviser.sansPlan'),
          ok: v.structure,
        })
      if (etape.interdits.length > 0) {
        if (interditsRef.current.length === 0)
          lignes.push({ texte: t('ville.improviser.sansInterdit'), ok: true })
        for (const mot of [...new Set(interditsRef.current)])
          lignes.push({ texte: t('ville.improviser.interditDit', { mot }), ok: false })
      }
      if (v.longs > 0) {
        lignes.push({
          texte:
            v.longs === 1
              ? t('ville.improviser.unBlanc')
              : t('ville.improviser.blancs', { n: v.longs }),
          ok: false,
        })
      }
      if (etape.attendu.length > 0)
        lignes.push({
          texte: v.fond ? t('ville.improviser.fond') : t('ville.improviser.fondManque'),
          ok: v.fond,
        })
      surFin({
        mecanique: 'improviser',
        gagnee: v.gagnee,
        parlee: true,
        moments: [...momentsBlancs(b, reglage.blancMaxS), ...momentsBequilles(b)],
        lignes,
        conseil: v.gagnee ? null : etape.conseil,
        mesures: mesuresDe(b, reglage.blancMaxS),
        parole: paroleDe(b, reglage.blancMaxS, { cites: elements, tirage: [sujet] }),
        resultat: {
          sujet,
          ...v,
          connecteurs: connecteursRef.current,
          interdits: interditsRef.current,
          elements,
        },
      })
    },
    [ctx.rang, etape, jouer, liberer, minuteries, reglage.blancMaxS, sujet, surFin],
  )

  const finir = useCallback(async () => {
    if (fini.current) return
    fini.current = true
    setPhase('fin')
    const b = await arreter()
    if (!b) return
    if (b.paroleS < 2) {
      await liberer()
      surEchec('rien')
      return
    }
    if (b.motsAbsents) {
      await liberer()
      surEchec('mots')
      return
    }
    if (b.nonJugees > 0) {
      setPhase('reseau')
      return
    }
    await conclure(b)
  }, [arreter, conclure, liberer, surEchec])

  const tic = (s: Seance) => {
    const maintenant = s.temps()
    setTemps(maintenant)
    setSilence(s.silenceS())
    setVoix({
      niveau: niveauVoix(s.voix().niveauDb),
      parle: s.voix().parle,
      texte: s.texteRecent(),
    })
    if (maintenant >= duree) void finir()
  }
  const ticRef = useRef(tic)
  useLayoutEffect(() => {
    ticRef.current = tic
  })

  /** A tap on « Je commence » is taken once, until the step is back on its brief. */
  const demarre = useRef(false)
  const parler = async () => {
    setPhase('direct')
    const s = await lancer({
      plateau: ctx.plateau,
      bruit: ctx.bruit,
      surEchec,
      surTic: (x) => ticRef.current(x),
      options: {
        guetter: [...CONNECTEURS, ...etape.interdits],
        surGuette: (mot) => {
          if (etape.interdits.includes(mot)) {
            interditsRef.current = [...interditsRef.current, mot]
            setInterdits(interditsRef.current)
            setAlerte(mot)
            minuteries.apres(1400, () => setAlerte((a) => (a === mot ? null : a)))
            vibrerErreur()
          } else {
            connecteursRef.current = [...connecteursRef.current, mot]
            setConnecteurs(connecteursRef.current)
            vibrerLeger()
          }
        },
        ...(etape.attendu.length > 0
          ? {
              juger: (contexte: string[], phrase: { texte: string }) =>
                jugerPhrase({
                  scenarioId: ctx.scenarioId,
                  etape: index,
                  contexte,
                  phrase: phrase.texte,
                }),
            }
          : {}),
      },
    })
    if (!s) {
      demarre.current = false
      setPhase('brief')
    }
  }

  const commencer = async () => {
    if (demarre.current) return
    demarre.current = true
    // The permissions first: their sheets come now, not when the preparation is over.
    const manque = await autoriserEcoute()
    if (!minuteries.vivant()) return
    if (manque) {
      demarre.current = false
      surEchec(manque)
      return
    }
    if (etape.preparation_s <= 3) {
      void parler()
      return
    }
    setPhase('prepa')
    const debut = Date.now()
    // Dies with the step: leaving during the preparation never reaches the microphone.
    const annuler = minuteries.chaque(200, () => {
      const reste = Math.max(0, etape.preparation_s - (Date.now() - debut) / 1000)
      setPrepa(Math.ceil(reste))
      if (reste <= 0) {
        annuler()
        void parler()
      }
    })
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Encart titre={t('ville.improviser.sujet')}>{sujet}</Encart>
        <Objectifs>
          {etape.preparation_s > 3 ? (
            <Objectif genre="temps">
              {t('ville.improviser.preparation', { n: etape.preparation_s })}
            </Objectif>
          ) : null}
          <Objectif genre="voix">
            {t('ville.improviser.parle', { n: nombreEntier(duree) })}
          </Objectif>
          {etape.structure ? (
            <Objectif genre="cible">{t('ville.improviser.structure')}</Objectif>
          ) : null}
        </Objectifs>
        {etape.interdits.length > 0 ? (
          <View style={styles.mots}>
            <Text style={styles.etiquette}>{t('ville.improviser.interdits').toUpperCase()}</Text>
            <View style={styles.puces}>
              {etape.interdits.map((m) => (
                <Puce key={m} texte={m} etat="attente" />
              ))}
            </View>
          </View>
        ) : null}
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  if (phase === 'reseau') {
    return (
      <AttenteReseau
        bas={ctx.bas}
        onReessayer={async () => {
          const b = await rejuger()
          if (b && b.nonJugees === 0) await conclure(b)
        }}
      />
    )
  }

  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {phase === 'prepa' ? (
          <Vitre>
            <Text style={styles.etiquette}>{t('ville.improviser.prepareToi').toUpperCase()}</Text>
            <Text style={styles.grandChrono}>{String(prepa)}</Text>
          </Vitre>
        ) : compte === 0 ? (
          <Vitre>
            <View style={styles.ligneVitreSimple}>
              <Text style={styles.chrono}>{horloge(duree - temps)}</Text>
            </View>
            <Jauge valeur={temps / duree} />
            {etape.structure ? (
              <View style={styles.puces}>
                {GROUPES_CONNECTEURS.map((g) => (
                  <Puce
                    key={g[0]}
                    texte={g[0]!}
                    etat={g.some((c) => connecteurs.includes(c)) ? 'fait' : 'attente'}
                  />
                ))}
              </View>
            ) : null}
            {etape.interdits.length > 0 ? (
              <View style={styles.puces}>
                {etape.interdits.map((m) => (
                  <Puce key={m} texte={m} etat={interdits.includes(m) ? 'alerte' : 'attente'} />
                ))}
              </View>
            ) : null}
          </Vitre>
        ) : null}
        {alerte ? (
          <Animated.View entering={ZoomIn.duration(160)} style={styles.centrer}>
            <Puce texte={`« ${alerte} »`} etat="alerte" />
          </Animated.View>
        ) : null}
        {phase === 'direct' && compte === 0 ? (
          <AlerteBlanc silenceS={silence} limiteS={reglage.blancMaxS} />
        ) : null}
      </View>
      <CompteARebours n={compte} />
      <View
        style={[styles.bas, { paddingBottom: ctx.bas + espaces.m }]}
        onLayout={mesurerBas}
        pointerEvents="none"
      >
        {phase === 'direct' && compte === 0 ? (
          <RetourVoix
            niveau={voix.niveau}
            parle={voix.parle}
            texte={voix.texte}
            invite={t('ville.scene.aToi')}
          />
        ) : null}
        <Encart titre={t('ville.improviser.sujet')}>{sujet}</Encart>
      </View>
    </>
  )
}

// ── Raconter ──────────────────────────────────────────────────────────────────────────────

/** Whether the last sentence came after a pause of 0.8 to 2.5 s, the way a story lands. */
export function pauseAvantLaFin(blancs: readonly Blanc[], dernierMot: number): boolean {
  const avant = blancs.filter((b) => b.t + b.duree <= dernierMot + 0.1)
  const derniere = avant[avant.length - 1]
  if (!derniere) return false
  return (
    derniere.duree >= 0.8 &&
    derniere.duree <= 2.5 &&
    dernierMot - (derniere.t + derniere.duree) <= 10
  )
}

export function EtapeRaconter({ etape, index, ctx, surFin, surEchec }: PropsEtape<'raconter'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const reglage = REGLAGES_RANG[ctx.rang]
  const duree = Math.round(etape.duree_s * reglage.duree)
  const [cartes] = useState(() =>
    etape.cartes.map((c, i) => ({
      cle: `carte_${i}`,
      genre: c.genre,
      option: c.options[Math.floor(Math.random() * c.options.length)]!,
    })),
  )
  const { compte, lancer, arreter, rejuger, liberer, jouer, minuteries } = useSeanceEtape()
  const [phase, setPhase] = useState<'brief' | 'direct' | 'fin' | 'reseau'>('brief')
  const [temps, setTemps] = useState(0)
  const [silence, setSilence] = useState(0)
  const [placees, setPlacees] = useState<string[]>([])
  const [voix, setVoix] = useState({ niveau: 0, parle: false, texte: '' })
  const fini = useRef(false)

  useEffect(() => {
    cadrerParole(ctx, ...VUES_SCENE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const conclure = useCallback(
    async (b: BilanSeance) => {
      const utilisees = [...new Set(b.jugees.flatMap((j) => j.cites))].filter((c) =>
        cartes.some((x) => x.cle === c),
      )
      const dernier = b.phrases[b.phrases.length - 1]?.t ?? b.dureeS
      const pauseFinale = pauseAvantLaFin(b.blancs, dernier)
      const v = verdictRaconter(etape, ctx.rang, cartes.length, {
        dureeS: b.dureeS,
        blancs: b.blancs,
        cartes: utilisees,
        pauseFinale,
      })
      const ms = jouer(v.gagnee ? 'gagne' : 'perdu')
      minuteries.apres(ms + 600, () => void liberer())
      const lignes: LigneBilan[] = cartes.map((c) => ({
        texte: utilisees.includes(c.cle)
          ? t('ville.raconter.carteUtilisee', { carte: c.option })
          : t('ville.raconter.carteOubliee', { carte: c.option }),
        ok: utilisees.includes(c.cle),
      }))
      if (etape.pause_finale) {
        lignes.push({
          texte: v.chute ? t('ville.raconter.chuteReussie') : t('ville.raconter.chuteManquee'),
          ok: v.chute,
        })
      }
      if (!v.tenu) lignes.push({ texte: t('ville.improviser.pasTenu'), ok: false })
      surFin({
        mecanique: 'raconter',
        gagnee: v.gagnee,
        parlee: true,
        moments: [
          ...momentsBlancs(b, reglage.blancMaxS),
          ...momentsBequilles(b),
          ...cartes
            .filter((c) => !utilisees.includes(c.cle))
            .map((c) => ({ t: b.dureeS, genre: 'carte' as const, detail: c.option, effet: -1 })),
        ],
        lignes,
        conseil: v.gagnee ? null : etape.conseil,
        mesures: mesuresDe(b, reglage.blancMaxS),
        parole: paroleDe(b, reglage.blancMaxS, {
          cites: utilisees,
          tirage: cartes.map((c) => c.option),
        }),
        resultat: { cartes: cartes.map((c) => c.option), utilisees, pauseFinale },
      })
    },
    [cartes, ctx.rang, etape, jouer, liberer, minuteries, reglage.blancMaxS, surFin],
  )

  const finir = useCallback(async () => {
    if (fini.current) return
    fini.current = true
    setPhase('fin')
    const b = await arreter()
    if (!b) return
    if (b.paroleS < 2) {
      await liberer()
      surEchec('rien')
      return
    }
    if (b.motsAbsents) {
      await liberer()
      surEchec('mots')
      return
    }
    if (b.nonJugees > 0) {
      setPhase('reseau')
      return
    }
    await conclure(b)
  }, [arreter, conclure, liberer, surEchec])

  const tic = (s: Seance) => {
    const maintenant = s.temps()
    setTemps(maintenant)
    setSilence(s.silenceS())
    setVoix({
      niveau: niveauVoix(s.voix().niveauDb),
      parle: s.voix().parle,
      texte: s.texteRecent(),
    })
    if (maintenant >= duree + 20) void finir()
  }
  const ticRef = useRef(tic)
  useLayoutEffect(() => {
    ticRef.current = tic
  })

  const commencer = async () => {
    setPhase('direct')
    const cibles = cartes.map((c) => ({ cle: c.cle, description: `${c.genre} : ${c.option}` }))
    const s = await lancer({
      plateau: ctx.plateau,
      bruit: ctx.bruit,
      surEchec,
      surTic: (x) => ticRef.current(x),
      options: {
        motsCles: cartes.flatMap((c) => c.option.split(' ')).filter((m) => m.length > 3),
        juger: (contexte, phrase) =>
          jugerPhrase({
            scenarioId: ctx.scenarioId,
            etape: index,
            cartes: cibles,
            contexte,
            phrase: phrase.texte,
          }),
        surJugee: (j) => {
          const nouvelles = j.cites.filter((c) => cartes.some((x) => x.cle === c))
          if (nouvelles.length === 0) return
          setPlacees((p) => {
            const plus = nouvelles.filter((c) => !p.includes(c))
            if (plus.length > 0) vibrerSucces()
            return [...p, ...plus]
          })
        },
      },
    })
    if (!s) setPhase('brief')
  }

  const grilleCartes = (
    <View style={styles.cartes}>
      {cartes.map((c) => {
        const faite = placees.includes(c.cle)
        return (
          <Animated.View
            key={c.cle}
            style={[styles.carte, faite && styles.carteFaite]}
            entering={FadeInDown.duration(220)}
          >
            <Text style={[styles.carteGenre, faite && styles.carteGenreFaite]}>
              {c.genre.toUpperCase()}
            </Text>
            <Text style={[styles.carteOption, faite && styles.carteOptionFaite]}>{c.option}</Text>
          </Animated.View>
        )
      })}
    </View>
  )

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Text style={styles.etiquette}>{t('ville.raconter.cartes').toUpperCase()}</Text>
        {grilleCartes}
        <Objectifs>
          <Objectif genre="cible">{t('ville.raconter.placer')}</Objectif>
          {etape.pause_finale ? (
            <Objectif genre="voix">{t('ville.raconter.chute')}</Objectif>
          ) : null}
          <Objectif genre="temps">{t('ville.raconter.temps', { n: nombreEntier(duree) })}</Objectif>
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  if (phase === 'reseau') {
    return (
      <AttenteReseau
        bas={ctx.bas}
        onReessayer={async () => {
          const b = await rejuger()
          if (b && b.nonJugees === 0) await conclure(b)
        }}
      />
    )
  }

  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {compte === 0 ? (
          <Vitre>
            <Text style={styles.chrono}>{horloge(Math.max(0, duree - temps))}</Text>
            <Jauge
              valeur={temps / duree}
              couleur={temps >= duree * 0.8 ? couleurs.vertSurNuit : couleurs.or}
            />
          </Vitre>
        ) : null}
        {phase === 'direct' && compte === 0 ? (
          <AlerteBlanc silenceS={silence} limiteS={reglage.blancMaxS} />
        ) : null}
      </View>
      <CompteARebours n={compte} />
      <View style={[styles.bas, { paddingBottom: ctx.bas + espaces.s }]} onLayout={mesurerBas}>
        {phase === 'direct' && compte === 0 ? (
          <RetourVoix
            niveau={voix.niveau}
            parle={voix.parle}
            texte={voix.texte}
            invite={t('ville.scene.aToi')}
          />
        ) : null}
        {grilleCartes}
        {phase === 'direct' && temps >= duree * 0.8 ? (
          <BoutonFini onPress={() => void finir()} />
        ) : null}
      </View>
    </>
  )
}

// ── Échauffer ─────────────────────────────────────────────────────────────────────────────

type Exercice = EtapeDe<'echauffer'>['exercices'][number]

/** A drill's instruction, with the seconds of a held sound the difficulty asks. */
function consigneExercice(e: Exercice, rang: Rang): string {
  switch (e.genre) {
    case 'virelangue':
      return t('ville.echauffer.virelangue')
    case 'souffle':
      return t('ville.echauffer.souffle', { n: secondesSouffle(e.duree_s, rang) })
    case 'volume':
      return t('ville.echauffer.volume')
    case 'sirene':
      return t('ville.echauffer.sirene')
  }
}

export function EtapeEchauffer({ etape, ctx, surFin, surEchec }: PropsEtape<'echauffer'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const reglage = reglagesEchauffer(ctx.rang)
  const { compte, lancer, arreter, liberer, jouer, minuteries } = useSeanceEtape()
  const [phase, setPhase] = useState<'brief' | 'direct' | 'fin'>('brief')
  const [indice, setIndice] = useState(0)
  const [progres, setProgres] = useState(0)
  const [issue, setIssue] = useState<'reussi' | 'manque' | null>(null)
  const [lecture, setLecture] = useState<Lecture | null>(null)
  const [nbPaliers, setNbPaliers] = useState(0)
  const [voix, setVoix] = useState({ niveau: 0, parle: false, texte: '' })

  const courant = useRef(0)
  const debut = useRef(0)
  const motsAvant = useRef(0)
  const tenue = useRef(0)
  const paliers = useRef<number[]>([])
  const segment = useRef({ en: false, duree: 0, pic: -Infinity })
  const lectureVirelangue = useRef<Lecture | null>(null)
  const hauteurs = useRef({ min: Infinity, max: 0 })
  const reussis = useRef<boolean[]>([])
  const entre = useRef(false)
  const fini = useRef(false)

  useEffect(() => {
    cadrer(ctx, 'miroir', 'face', 'large')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finir = useCallback(async () => {
    if (fini.current) return
    fini.current = true
    setPhase('fin')
    const b = await arreter()
    if (!b) return
    const { gagnee } = verdictEchauffer(etape.exercices.length, ctx.rang, reussis.current)
    const ms = jouer(gagnee ? 'gagne' : 'perdu')
    minuteries.apres(ms + 600, () => void liberer())
    surFin({
      mecanique: 'echauffer',
      gagnee,
      parlee: true,
      moments: [],
      lignes: etape.exercices.map((e, i) => ({
        texte: `${consigneExercice(e, ctx.rang)} · ${reussis.current[i] ? t('ville.echauffer.reussi') : t('ville.echauffer.manque')}`,
        ok: reussis.current[i] ?? false,
      })),
      conseil: null,
      mesures: mesuresDe(b, 3),
      parole: paroleDe(b, 3),
      resultat: { reussis: reussis.current },
    })
  }, [arreter, ctx.rang, etape.exercices, jouer, liberer, minuteries, surFin])

  const ouvrir = (s: Seance, i: number) => {
    courant.current = i
    setIndice(i)
    setIssue(null)
    setProgres(0)
    setLecture(null)
    debut.current = s.temps()
    motsAvant.current = s.mots().length
    tenue.current = 0
    paliers.current = []
    setNbPaliers(0)
    segment.current = { en: false, duree: 0, pic: -Infinity }
    lectureVirelangue.current = null
    hauteurs.current = { min: Infinity, max: 0 }
    entre.current = false
  }

  const conclureExercice = (s: Seance, reussi: boolean) => {
    if (entre.current) return
    entre.current = true
    reussis.current[courant.current] = reussi
    setIssue(reussi ? 'reussi' : 'manque')
    if (reussi) {
      vibrerSucces()
      jouer('etoile', 0.8)
    }
    minuteries.apres(1300, () => {
      const prochain = courant.current + 1
      if (prochain >= etape.exercices.length) void finir()
      else ouvrir(s, prochain)
    })
  }

  const tic = (s: Seance) => {
    if (entre.current) return
    const e = etape.exercices[courant.current]!
    const v = s.voix()
    setVoix({
      niveau: niveauVoix(s.voix().niveauDb),
      parle: s.voix().parle,
      texte: s.texteRecent(),
    })
    const ecoule = s.temps() - debut.current
    switch (e.genre) {
      case 'virelangue': {
        const l = fusionnerLectures(
          lectureVirelangue.current,
          suivreLecture(e.texte, s.mots().slice(motsAvant.current)),
        )
        lectureVirelangue.current = l
        setLecture(l)
        const total = l.lus.length
        setProgres(total ? l.position / total : 0)
        if (virelangueDit(ctx.rang, l)) conclureExercice(s, true)
        break
      }
      case 'souffle': {
        // A breath shorter than the difficulty's break does not start the sound over.
        const voulu = secondesSouffle(e.duree_s, ctx.rang)
        if (v.parle) tenue.current += 0.1
        else if (v.silenceS > reglage.coupureS) tenue.current = 0
        setProgres(tenue.current / voulu)
        if (tenue.current >= voulu) conclureExercice(s, true)
        break
      }
      case 'volume': {
        // Each « bonjour » by its own loudest moment: the median of the last second and a half
        // mixed the previous one in and flattened the steps.
        const seg = segment.current
        if (v.parle) {
          seg.en = true
          seg.duree += 0.1
          seg.pic = Math.max(seg.pic, v.niveauDb)
        } else if (seg.en && v.silenceS > 0.3) {
          if (seg.duree >= 0.3 && Number.isFinite(seg.pic)) {
            const volume = seg.pic
            const precedent = paliers.current[paliers.current.length - 1]
            paliers.current =
              precedent === undefined || volume >= precedent + reglage.paliersDb
                ? [...paliers.current, volume]
                : [volume]
            setProgres(paliers.current.length / 3)
            setNbPaliers(paliers.current.length)
            if (paliers.current.length >= 3) conclureExercice(s, true)
          }
          segment.current = { en: false, duree: 0, pic: -Infinity }
        }
        break
      }
      case 'sirene': {
        const h = v.hauteurHz
        if (h !== null && h > 60 && h < 1200) {
          hauteurs.current.min = Math.min(hauteurs.current.min, h)
          hauteurs.current.max = Math.max(hauteurs.current.max, h)
          const etendue = 12 * Math.log2(hauteurs.current.max / hauteurs.current.min)
          setProgres(etendue / reglage.sireneDemiTons)
          if (etendue >= reglage.sireneDemiTons) conclureExercice(s, true)
        }
        break
      }
    }
    if (ecoule >= reglage.delaiS) conclureExercice(s, false)
  }
  const ticRef = useRef(tic)
  useLayoutEffect(() => {
    ticRef.current = tic
  })

  const commencer = async () => {
    setPhase('direct')
    const s = await lancer({
      plateau: ctx.plateau,
      bruit: ctx.bruit,
      surEchec,
      surTic: (x) => ticRef.current(x),
      options: {
        motsCles: etape.exercices.flatMap((e) =>
          e.genre === 'virelangue' ? e.texte.split(' ') : [],
        ),
      },
    })
    if (!s) {
      setPhase('brief')
      return
    }
    ouvrir(s, 0)
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Objectifs>
          {etape.exercices.map((e, i) => (
            <Objectif key={i} genre="voix">
              {consigneExercice(e, ctx.rang)}
            </Objectif>
          ))}
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  const e = etape.exercices[indice]!
  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {compte === 0 ? (
          <Vitre>
            <Text style={styles.etiquette}>
              {t('ville.echauffer.exercice', {
                i: indice + 1,
                n: etape.exercices.length,
              }).toUpperCase()}
            </Text>
            <Text style={styles.exercice}>{consigneExercice(e, ctx.rang)}</Text>
            {e.genre === 'virelangue' ? (
              <Text style={styles.virelangue}>
                {e.texte.split(' ').map((mot, k) => (
                  <Text
                    key={k}
                    style={lecture && k < lecture.position ? styles.motLu : styles.motAVenir}
                  >
                    {mot + ' '}
                  </Text>
                ))}
              </Text>
            ) : null}
            {e.genre === 'volume' ? (
              <Text style={styles.paliers}>
                {t('ville.echauffer.paliers', { n: Math.min(3, nbPaliers) })}
              </Text>
            ) : null}
            <Jauge
              valeur={progres}
              couleur={issue === 'reussi' ? couleurs.vertSurNuit : couleurs.or}
            />
            {issue ? (
              <Animated.Text
                entering={ZoomIn.springify()}
                style={[styles.issue, issue === 'manque' && styles.issueManque]}
              >
                {issue === 'reussi' ? t('ville.echauffer.reussi') : t('ville.echauffer.manque')}
              </Animated.Text>
            ) : null}
          </Vitre>
        ) : null}
      </View>
      <CompteARebours n={compte} />
      {phase === 'direct' && compte === 0 ? (
        <View
          style={[styles.bas, { paddingBottom: ctx.bas + espaces.m }]}
          onLayout={mesurerBas}
          pointerEvents="none"
        >
          <RetourVoix
            niveau={voix.niveau}
            parle={voix.parle}
            texte={voix.texte}
            invite={t('ville.scene.aToi')}
          />
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  encart: {
    borderRadius: rayons.l,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.4)',
    backgroundColor: 'rgba(7, 26, 61, 0.88)',
    padding: 14,
    gap: 4,
  },
  encartTexte: { fontFamily: polices.bold, fontSize: 17, lineHeight: 24, color: couleurs.blanc },
  apercu: { fontFamily: polices.semiBold, fontSize: 15, lineHeight: 23, color: couleurs.blanc },
  mots: { gap: 6 },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  centrer: { alignSelf: 'center' },
  haut: { position: 'absolute', left: espaces.m, right: espaces.m, gap: espaces.xs },
  ligneVitre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ligneVitreSimple: { flexDirection: 'row', alignItems: 'center' },
  chrono: {
    fontFamily: polices.extraBold,
    fontSize: 20,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  grandChrono: {
    fontFamily: polices.extraBold,
    fontSize: 44,
    lineHeight: 50,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  cible: { fontFamily: polices.bold, fontSize: 13, color: couleurs.encre3 },
  bas: { position: 'absolute', left: espaces.m, right: espaces.m, bottom: 0, gap: espaces.s },
  prompteur: {
    backgroundColor: 'rgba(2, 8, 23, 0.8)',
    borderRadius: rayons.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.3)',
    paddingHorizontal: espaces.m,
    paddingVertical: espaces.s,
    gap: 6,
  },
  prompteurTexte: { fontFamily: polices.extraBold, fontSize: 24, lineHeight: 32 },
  prompteurSuite: {
    fontFamily: polices.semiBold,
    fontSize: 16,
    lineHeight: 22,
    color: couleurs.encre2,
  },
  motLu: { color: couleurs.or },
  motSaute: { color: couleurs.encre2 },
  motAVenir: { color: couleurs.blanc },
  marque: { color: couleurs.or },
  cartes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaces.xs },
  carte: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: rayons.l,
    backgroundColor: couleurs.blanc,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  carteFaite: { backgroundColor: couleurs.or },
  carteGenre: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: couleurs.orange,
  },
  carteGenreFaite: { color: couleurs.bleuNuit },
  carteOption: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20, color: couleurs.bleuNuit },
  carteOptionFaite: { color: couleurs.bleuNuit },
  exercice: { fontFamily: polices.extraBold, fontSize: 18, lineHeight: 24, color: couleurs.blanc },
  virelangue: { fontFamily: polices.bold, fontSize: 20, lineHeight: 28 },
  paliers: { fontFamily: polices.bold, fontSize: 14, color: couleurs.encre3 },
  issue: {
    fontFamily: polices.extraBold,
    fontSize: 18,
    color: couleurs.vertSurNuit,
    textAlign: 'center',
  },
  issueManque: { color: couleurs.orangeSurNuit },
})
