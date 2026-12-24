// The two steps where a character answers back: a conversation with a goal (« dialoguer »: get a
// discount, say no, reassure a friend) and a debate (« débattre »: turn by turn, each turn has to
// answer the other's last point). The character's replies are written and spoken by the server;
// the microphone stays open and goes deaf while the character talks.
import { REGLAGES_RANG, type Moment } from '@leq/domaine'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { t } from '@/i18n/fr'
import { nombreEntier } from '@/services/nombres'
import {
  repliquer,
  tourDebat,
  verdictDebat,
  voixDirecte,
  type RepliquePersonnage,
  type TourConversation,
} from '@/services/ville/donnees'
import type { BilanSeance, Seance } from '@/services/ville/seance'
import { prechargerLigne } from '@/services/ville/voix'
import { vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

import {
  BoutonFini,
  cadrer,
  cadrerParole,
  CompteARebours,
  Ecouteur,
  Feuille,
  horloge,
  Jauge,
  mesuresDe,
  momentsBequilles,
  niveauVoix,
  Objectif,
  Objectifs,
  paroleDe,
  type PropsEtape,
  Replique,
  RetourVoix,
  sansLesRepliques,
  Surtitre,
  Texte,
  TitreFeuille,
  useSeanceEtape,
  Vitre,
  useMesureHaut,
  useMesureBas,
} from './commun'

const VUES_FACE = ['face', 'entretien', 'invite', 'appel', 'client', 'adverse', 'large']

/** A turn ends on a pause this long after some speech. */
const FIN_DE_TOUR_S = 1.2

type Qui = 'personnage' | 'personne' | 'attente' | 'erreur' | 'fin'

/** The person's words since a turn began, the phrase going on included. */
function texteDuTour(s: Seance, depuis: number): string {
  return [
    ...s
      .phrasesDites()
      .filter((p) => p.t >= depuis)
      .map((p) => p.texte),
    s.enCours(),
  ]
    .join(' ')
    .trim()
}

// ── Dialoguer ─────────────────────────────────────────────────────────────────────────────

export function EtapeDialoguer({ etape, index, ctx, surFin, surEchec }: PropsEtape<'dialoguer'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const reglage = REGLAGES_RANG[ctx.rang]
  const { lancer, arreter, liberer, jouer, seance, minuteries } = useSeanceEtape()
  const [phase, setPhase] = useState<'brief' | 'direct'>('brief')
  const [qui, setQui] = useState<Qui>('personnage')
  const [ligne, setLigne] = useState(etape.ouverture)
  const [dit, setDit] = useState('')
  const [tour, setTour] = useState(1)
  const [avancee, setAvancee] = useState(0)
  const [voix, setVoix] = useState({ niveau: 0, parle: false })
  const ecouteur = useRef(new Ecouteur(ctx.plateau, etape.avec))

  const historique = useRef<TourConversation[]>([])
  const etatQui = useRef<Qui>('personnage')
  const debutTour = useRef(0)
  const parole = useRef(0)
  const tourRef = useRef(1)
  const plages = useRef<[number, number][]>([])
  const derniere = useRef<RepliquePersonnage | null>(null)
  const enAttente = useRef<string | null>(null)
  const fini = useRef(false)

  useEffect(() => {
    prechargerLigne(etape.avec, etape.ouverture)
    cadrerParole(ctx, ...VUES_FACE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const passer = (q: Qui) => {
    etatQui.current = q
    setQui(q)
  }

  const finir = useCallback(
    async (gagnee: boolean) => {
      if (fini.current) return
      fini.current = true
      passer('fin')
      const b = (await arreter()) as BilanSeance | null
      if (!b) return
      const ms = jouer(gagnee ? 'gagne' : 'perdu')
      minuteries.apres(ms + 600, () => void liberer())
      const tours = tourRef.current
      const propre = { ...b, blancs: sansLesRepliques(b.blancs, plages.current) }
      const moments: Moment[] = historique.current
        .filter((x) => x.qui === 'personne')
        .map((_, i) => ({ t: i, genre: 'tour' as const, effet: 0 }))
      surFin({
        mecanique: 'dialoguer',
        gagnee,
        parlee: true,
        moments: [...moments, ...momentsBequilles(b)],
        lignes: [
          {
            texte: gagnee
              ? tours === 1
                ? t('ville.dialoguer.atteintUne')
                : t('ville.dialoguer.atteint', { n: tours })
              : t('ville.dialoguer.manque'),
            ok: gagnee,
            ...(derniere.current?.raison ? { detail: derniere.current.raison } : {}),
          },
        ],
        conseil: gagnee ? null : etape.conseil,
        mesures: mesuresDe(propre, reglage.blancMaxS),
        parole: paroleDe(propre, reglage.blancMaxS, {
          tours: historique.current,
          ...(derniere.current?.raison ? { raison: derniere.current.raison } : {}),
        }),
        resultat: {
          tours,
          avancee: derniere.current?.avancee ?? 0,
          historique: historique.current,
        },
      })
    },
    [arreter, etape.conseil, jouer, liberer, minuteries, reglage.blancMaxS, surFin],
  )

  /** The line shows at once; the voice plays as soon as it arrives. */
  const parlerPersonnage = useCallback(
    async (s: Seance, texte: string, audio?: Promise<string | null>) => {
      passer('personnage')
      setLigne(texte)
      const son = audio ? await audio : undefined
      const debut = s.temps()
      await ctx.plateau.dire(etape.avec, texte, {
        ...(son !== undefined ? { audio: son } : {}),
        assourdir: (ms) => s.micro.assourdir(ms),
      })
      plages.current.push([debut, s.temps()])
    },
    [ctx.plateau, etape.avec],
  )

  const aLaPersonne = useCallback((s: Seance) => {
    debutTour.current = s.temps()
    parole.current = 0
    setDit('')
    passer('personne')
  }, [])

  const envoyer = useCallback(
    async (s: Seance, phrase: string) => {
      enAttente.current = phrase
      passer('attente')
      const dernier = tourRef.current >= etape.tours_max
      try {
        const r = await repliquer({
          scenarioId: ctx.scenarioId,
          etape: index,
          historique: historique.current,
          phrase,
          dernier,
        })
        enAttente.current = null
        historique.current.push(
          { qui: 'personne', texte: phrase },
          { qui: 'personnage', texte: r.texte },
        )
        derniere.current = r
        setAvancee(r.avancee / 100)
        ctx.plateau.agir(etape.avec, { nom: 'expression', valeur: r.expression })
        await parlerPersonnage(s, r.texte, voixDirecte(etape.avec, r.texte))
        if (r.atteint) {
          void finir(true)
          return
        }
        if (dernier) {
          void finir(false)
          return
        }
        tourRef.current += 1
        setTour(tourRef.current)
        aLaPersonne(s)
      } catch {
        passer('erreur')
      }
    },
    [
      aLaPersonne,
      ctx.plateau,
      ctx.scenarioId,
      etape.avec,
      etape.tours_max,
      finir,
      index,
      parlerPersonnage,
    ],
  )

  const finTour = useCallback(
    (s: Seance) => {
      if (etatQui.current !== 'personne') return
      s.finirPhrase()
      const phrase = texteDuTour(s, debutTour.current)
      if (phrase === '') return
      vibrerLeger()
      ctx.plateau.agir(etape.avec, { nom: 'hocher' })
      void envoyer(s, phrase)
    },
    [ctx.plateau, envoyer, etape.avec],
  )

  const tic = (s: Seance) => {
    if (etatQui.current !== 'personne') return
    const v = s.voix()
    setVoix({ niveau: niveauVoix(v.niveauDb), parle: v.parle })
    ecouteur.current.suivre(v.parle, 0.1)
    if (v.parle) parole.current += 0.1
    setDit(texteDuTour(s, debutTour.current))
    const ecoule = s.temps() - debutTour.current
    if ((parole.current >= 1.0 && !v.parle && v.silenceS >= FIN_DE_TOUR_S) || ecoule >= 60)
      finTour(s)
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
      compte: false,
      surTic: (x) => ticRef.current(x),
      options: {},
    })
    if (!s) {
      setPhase('brief')
      return
    }
    historique.current = [{ qui: 'personnage', texte: etape.ouverture }]
    await parlerPersonnage(s, etape.ouverture)
    aLaPersonne(s)
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <View style={styles.objectif}>
          <Surtitre>{t('ville.dialoguer.objectif')}</Surtitre>
          <Text style={styles.objectifTexte}>{etape.objectif}</Text>
        </View>
        <Objectifs>
          <Objectif genre="question">{t('ville.dialoguer.tours', { n: etape.tours_max })}</Objectif>
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        <Vitre>
          <View style={styles.ligneHaut}>
            <Text style={styles.etiquette}>
              {t('ville.dialoguer.tour', { i: tour, n: etape.tours_max })}
            </Text>
            <Text style={styles.objectifCourt} numberOfLines={1}>
              {etape.objectif}
            </Text>
          </View>
          <Jauge valeur={avancee} couleur={couleurs.vertSurNuit} />
        </Vitre>
        <Replique nom={ctx.nom(etape.avec)} texte={ligne} attente={qui === 'attente'} />
      </View>
      <View style={[styles.bas, { paddingBottom: ctx.bas + espaces.s }]} onLayout={mesurerBas}>
        {qui === 'personne' || qui === 'attente' ? (
          <RetourVoix
            niveau={qui === 'personne' ? voix.niveau : 0}
            parle={qui === 'personne' && voix.parle}
            texte={dit}
            invite={t('ville.scene.aToi')}
          />
        ) : null}
        {qui === 'personne' && dit ? (
          <BoutonFini onPress={() => seance.current && finTour(seance.current)} />
        ) : null}
        {qui === 'erreur' ? (
          <Animated.View entering={FadeIn} style={styles.erreur}>
            <Texte>{t('ville.scene.repliqueEchec', { nom: ctx.nom(etape.avec) })}</Texte>
            <Bouton
              libelle={t('ville.scene.reessayer')}
              onPress={() => {
                const s = seance.current
                if (s && enAttente.current) void envoyer(s, enAttente.current)
              }}
            />
          </Animated.View>
        ) : null}
      </View>
    </>
  )
}

// ── Débattre ──────────────────────────────────────────────────────────────────────────────

export function EtapeDebattre({ etape, index, ctx, surFin, surEchec }: PropsEtape<'debattre'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const reglage = REGLAGES_RANG[ctx.rang]
  const dureeTour = Math.round(etape.duree_tour_s * reglage.duree)
  const { compte, lancer, arreter, liberer, jouer, seance, minuteries } = useSeanceEtape()
  const [phase, setPhase] = useState<'brief' | 'direct'>('brief')
  const [qui, setQui] = useState<Qui>('personne')
  const [ligne, setLigne] = useState<string | null>(null)
  const [point, setPoint] = useState<string | null>(null)
  const [dit, setDit] = useState('')
  const [tour, setTour] = useState(1)
  const [ecoule, setEcoule] = useState(0)
  const [repondu, setRepondu] = useState<boolean | null>(null)
  const [score, setScore] = useState(0)
  const [aParle, setAParle] = useState(false)
  const [voix, setVoix] = useState({ niveau: 0, parle: false })
  const ecouteur = useRef(new Ecouteur(ctx.plateau, etape.adversaire))

  const historique = useRef<TourConversation[]>([])
  const etatQui = useRef<Qui>('personne')
  const debutTour = useRef(0)
  const parole = useRef(0)
  const tourRef = useRef(1)
  const plages = useRef<[number, number][]>([])
  const reponses = useRef<boolean[]>([])
  const enAttente = useRef<string | null>(null)
  const fini = useRef(false)

  useEffect(() => {
    cadrer(ctx, 'orateur', 'adverse', 'salle', 'large')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const passer = (q: Qui) => {
    etatQui.current = q
    setQui(q)
  }

  const aLaPersonne = (s: Seance) => {
    debutTour.current = s.temps()
    parole.current = 0
    setDit('')
    setEcoule(0)
    setAParle(false)
    passer('personne')
    cadrer(ctx, 'orateur', 'large')
  }

  const conclure = useCallback(
    async (s: Seance, phrase: string) => {
      enAttente.current = phrase
      passer('attente')
      try {
        const v = await verdictDebat({
          scenarioId: ctx.scenarioId,
          etape: index,
          historique: historique.current,
          phrase,
        })
        enAttente.current = null
        historique.current.push({ qui: 'personne', texte: phrase })
        fini.current = true
        passer('fin')
        const b = await arreter()
        if (!b) return
        const gagnee = v.vainqueur === 'personne'
        const ms = jouer(gagnee ? 'gagne' : 'perdu')
        minuteries.apres(ms + 600, () => void liberer())
        const propre = { ...b, blancs: sansLesRepliques(b.blancs, plages.current) }
        const nom = ctx.nom(etape.adversaire)
        surFin({
          mecanique: 'debattre',
          gagnee,
          parlee: true,
          moments: [
            ...reponses.current.map((r, i) => ({
              t: i,
              genre: 'tour' as const,
              effet: r ? 1 : -1,
            })),
            ...momentsBequilles(b),
          ],
          lignes: [
            {
              texte:
                v.vainqueur === 'personne'
                  ? t('ville.debattre.gagne')
                  : v.vainqueur === 'adversaire'
                    ? t('ville.debattre.perdu', { nom })
                    : t('ville.debattre.egalite'),
              ok: gagnee,
              detail: v.raison,
            },
            ...reponses.current.map((r, i) => ({
              texte: `${t('ville.debattre.tour', { i: i + 2, n: etape.tours })} · ${
                r ? t('ville.debattre.repondu') : t('ville.debattre.pasRepondu')
              }`,
              ok: r,
            })),
          ],
          conseil: gagnee ? null : etape.conseil,
          mesures: mesuresDe(propre, reglage.blancMaxS),
          parole: paroleDe(propre, reglage.blancMaxS, {
            tours: historique.current,
            ...(v.raison ? { raison: v.raison } : {}),
          }),
          resultat: { vainqueur: v.vainqueur, historique: historique.current },
        })
        void s
      } catch {
        passer('erreur')
      }
    },
    [arreter, ctx, etape, index, jouer, liberer, minuteries, reglage.blancMaxS, surFin],
  )

  const repliqueAdverse = useCallback(
    async (s: Seance, phrase: string) => {
      enAttente.current = phrase
      passer('attente')
      try {
        const r = await tourDebat({
          scenarioId: ctx.scenarioId,
          etape: index,
          historique: historique.current,
          phrase,
        })
        enAttente.current = null
        historique.current.push(
          { qui: 'personne', texte: phrase },
          { qui: 'personnage', texte: r.texte },
        )
        if (tourRef.current > 1) {
          reponses.current.push(r.aRepondu)
          setRepondu(r.aRepondu)
          setScore((x) => x + (r.aRepondu ? 1 : -1))
        }
        passer('personnage')
        setLigne(r.texte)
        setPoint(r.point)
        cadrer(ctx, 'adverse', 'salle', 'large')
        const son = await voixDirecte(etape.adversaire, r.texte)
        const debut = s.temps()
        await ctx.plateau.dire(etape.adversaire, r.texte, {
          audio: son,
          assourdir: (ms) => s.micro.assourdir(ms),
        })
        plages.current.push([debut, s.temps()])
        tourRef.current += 1
        setTour(tourRef.current)
        aLaPersonne(s)
      } catch {
        passer('erreur')
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, etape.adversaire, index],
  )

  const finTour = useCallback(
    (s: Seance) => {
      if (etatQui.current !== 'personne') return
      s.finirPhrase()
      const phrase = texteDuTour(s, debutTour.current)
      vibrerLeger()
      const texte = phrase === '' ? '…' : phrase
      ctx.plateau.agir(etape.adversaire, { nom: 'hocher' })
      if (tourRef.current >= etape.tours) void conclure(s, texte)
      else void repliqueAdverse(s, texte)
    },
    [conclure, ctx.plateau, etape.adversaire, etape.tours, repliqueAdverse],
  )

  const tic = (s: Seance) => {
    if (etatQui.current !== 'personne') return
    const v = s.voix()
    setVoix({ niveau: niveauVoix(v.niveauDb), parle: v.parle })
    ecouteur.current.suivre(v.parle, 0.1)
    if (v.parle) parole.current += 0.1
    if (parole.current >= 3) setAParle(true)
    setDit(texteDuTour(s, debutTour.current))
    const e = s.temps() - debutTour.current
    setEcoule(e)
    if (e >= dureeTour || (parole.current >= 8 && !v.parle && v.silenceS >= 3)) finTour(s)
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
      options: {},
    })
    if (!s) {
      setPhase('brief')
      return
    }
    aLaPersonne(s)
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <View style={styles.objectif}>
          <Surtitre>{t('ville.debattre.question')}</Surtitre>
          <Text style={styles.objectifTexte}>{etape.these}</Text>
          <Text style={styles.camp}>
            {etape.camp === 'pour' ? t('ville.debattre.pour') : t('ville.debattre.contre')}
          </Text>
        </View>
        <Objectifs>
          <Objectif genre="temps">
            {t('ville.debattre.tours', { n: etape.tours, s: nombreEntier(dureeTour) })}
          </Objectif>
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {compte === 0 ? (
          <Vitre>
            <View style={styles.ligneHaut}>
              <Text style={styles.etiquette}>
                {t('ville.debattre.tour', { i: Math.min(tour, etape.tours), n: etape.tours })}
              </Text>
              {qui === 'personne' ? (
                <Text style={styles.chrono}>{horloge(dureeTour - ecoule)}</Text>
              ) : null}
            </View>
            <Jauge
              valeur={0.5 + Math.max(-1, Math.min(1, score / etape.tours)) * 0.5}
              couleur={couleurs.or}
            />
            {repondu !== null && qui === 'personnage' ? (
              <Text style={[styles.retour, !repondu && styles.retourManque]}>
                {repondu ? t('ville.debattre.repondu') : t('ville.debattre.pasRepondu')}
              </Text>
            ) : null}
          </Vitre>
        ) : null}
        {ligne && (qui === 'personnage' || qui === 'personne') ? (
          <Replique
            nom={ctx.nom(etape.adversaire)}
            texte={qui === 'personne' && point ? point : ligne}
          />
        ) : null}
        {qui === 'attente' ? <Replique nom={ctx.nom(etape.adversaire)} attente /> : null}
      </View>
      <CompteARebours n={compte} />
      <View style={[styles.bas, { paddingBottom: ctx.bas + espaces.s }]} onLayout={mesurerBas}>
        {qui === 'personne' && compte === 0 ? (
          <RetourVoix
            niveau={voix.niveau}
            parle={voix.parle}
            texte={dit}
            invite={t('ville.scene.aToi')}
          />
        ) : null}
        {qui === 'personne' && aParle ? (
          <BoutonFini onPress={() => seance.current && finTour(seance.current)} />
        ) : null}
        {qui === 'erreur' ? (
          <Animated.View entering={FadeIn} style={styles.erreur}>
            <Texte>{t('ville.scene.repliqueEchec', { nom: ctx.nom(etape.adversaire) })}</Texte>
            <Bouton
              libelle={t('ville.scene.reessayer')}
              onPress={() => {
                const s = seance.current
                if (!s || !enAttente.current) return
                if (tourRef.current >= etape.tours) void conclure(s, enAttente.current)
                else void repliqueAdverse(s, enAttente.current)
              }}
            />
          </Animated.View>
        ) : null}
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  objectif: {
    borderRadius: rayons.l,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.4)',
    backgroundColor: 'rgba(255, 189, 89, 0.08)',
    padding: 14,
    gap: 4,
  },
  objectifTexte: { fontFamily: polices.bold, fontSize: 17, lineHeight: 24, color: couleurs.blanc },
  camp: { fontFamily: polices.extraBold, fontSize: 13, color: couleurs.or, paddingTop: 2 },
  haut: { position: 'absolute', left: espaces.m, right: espaces.m, gap: espaces.xs },
  ligneHaut: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 0.6,
    color: couleurs.or,
  },
  objectifCourt: { flex: 1, fontFamily: polices.semiBold, fontSize: 13, color: couleurs.encre3 },
  chrono: {
    marginLeft: 'auto',
    fontFamily: polices.extraBold,
    fontSize: 16,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  retour: { fontFamily: polices.bold, fontSize: 13, color: couleurs.vertSurNuit },
  retourManque: { color: couleurs.orangeSurNuit },
  bas: { position: 'absolute', left: espaces.m, right: espaces.m, bottom: 0, gap: espaces.s },
  aToi: {
    alignSelf: 'center',
    fontFamily: polices.extraBold,
    fontSize: 18,
    color: couleurs.blanc,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowRadius: 8,
  },
  erreur: {
    backgroundColor: 'rgba(7, 26, 61, 0.94)',
    borderRadius: rayons.xl,
    padding: espaces.m,
    gap: espaces.s,
  },
})
