// « Répondre »: a character asks, aloud, one question at a time; the person answers. An answer
// counts when it starts in time (7 s at Facile, 4 at Expert), lasts a few seconds and carries what
// the question was after, as the judge of phrases reads it. The asker nods at what lands and frowns at a slow
// start. The person ends an answer by stopping, or with « J'ai fini ».
import {
  minimumRepondre,
  REGLAGES_RANG,
  reglagesReponse,
  verdictRepondre,
  type Moment,
  type ReponseEntendue,
} from '@leq/domaine'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { Bouton } from '@/components/ui/Bouton'
import { t } from '@/i18n/fr'
import { nombreEntier } from '@/services/nombres'
import { jugerPhrase } from '@/services/ville/donnees'
import type { BilanSeance, Seance } from '@/services/ville/seance'
import { prechargerLigne } from '@/services/ville/voix'
import { vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices } from '@/theme/tokens'

import {
  AttenteReseau,
  BoutonFini,
  cadrerParole,
  CompteARebours,
  Ecouteur,
  Feuille,
  Jauge,
  type LigneBilan,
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
  TitreFeuille,
  useSeanceEtape,
  Vitre,
  useMesureHaut,
  useMesureBas,
} from './commun'

type Phase = 'brief' | 'direct' | 'fin' | 'reseau'
type Tour = 'pose' | 'ecoute' | 'entre'

/** The views where the one asking is seen, in each decor that has a question step. */
export const VUES_INTERLOCUTEUR = [
  'adverse',
  'entretien',
  'jury',
  'investisseurs',
  'invite',
  'salle',
  'appel',
  'face',
  'large',
]

export function EtapeRepondre({ etape, index, ctx, surFin, surEchec }: PropsEtape<'repondre'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const reglage = REGLAGES_RANG[ctx.rang]
  const { compte, lancer, arreter, rejuger, liberer, jouer, seance, minuteries } = useSeanceEtape()
  const n = etape.questions.length
  const minimum = minimumRepondre(etape, ctx.rang)
  const { demarrageMaxS } = reglagesReponse(ctx.rang)

  const [phase, setPhase] = useState<Phase>('brief')
  const [question, setQuestion] = useState(0)
  const [tour, setTour] = useState<Tour>('pose')
  const [ecoule, setEcoule] = useState(0)
  const [aParle, setAParle] = useState(false)
  const [enCours, setEnCours] = useState('')
  const [voix, setVoix] = useState({ niveau: 0, parle: false })

  const courante = useRef(0)
  const etatTour = useRef<Tour>('pose')
  const debutQuestion = useRef(0)
  const demarrage = useRef<number | null>(null)
  const parole = useRef(0)
  const reponses = useRef<{ demarrageS: number | null; paroleS: number }[]>([])
  const plages = useRef<[number, number][]>([])
  const fini = useRef(false)
  const lente = useRef(false)
  const ecouteur = useRef(new Ecouteur(ctx.plateau, etape.par))

  useEffect(() => {
    for (const q of etape.questions) prechargerLigne(etape.par, q.texte)
    cadrerParole(ctx, ...VUES_INTERLOCUTEUR)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const conclure = useCallback(
    async (b: BilanSeance) => {
      // Each judged phrase belongs to the question it was said under.
      const etiquettes = new Map(b.phrases.map((p) => [p.t, p.etiquette ?? 0]))
      const entendues: ReponseEntendue[] = etape.questions.map((_, i) => ({
        demarrageS: reponses.current[i]?.demarrageS ?? null,
        paroleS: reponses.current[i]?.paroleS ?? 0,
        elements: [
          ...new Set(b.jugees.filter((j) => etiquettes.get(j.t) === i).flatMap((j) => j.cites)),
        ],
      }))
      const v = verdictRepondre(etape, ctx.rang, entendues)
      const lignes: LigneBilan[] = v.verdicts.map((vr, i) => {
        const raison =
          vr.raison === null
            ? t('ville.repondre.retenue')
            : vr.raison === 'demarrage'
              ? t('ville.repondre.raisons.demarrage', {
                  n: nombreEntier(Math.round(entendues[i]!.demarrageS ?? 0)),
                })
              : t(`ville.repondre.raisons.${vr.raison}`)
        return {
          texte: t('ville.repondre.ligne', { i: i + 1, raison }),
          ok: vr.compte,
          ...(vr.compte ? {} : { detail: etape.questions[i]!.texte }),
        }
      })
      const moments: Moment[] = []
      v.verdicts.forEach((vr, i) => {
        if (vr.compte) moments.push({ t: i, genre: 'element', detail: String(i), effet: 1 })
        else if (vr.raison === 'demarrage')
          moments.push({ t: i, genre: 'demarrage', detail: String(i), effet: -1 })
        else moments.push({ t: i, genre: 'element_manque', detail: String(i), effet: -1 })
      })
      const premiereManquee = v.verdicts.findIndex((x) => !x.compte)
      const ms = jouer(v.gagnee ? 'gagne' : 'perdu')
      minuteries.apres(ms + 600, () => void liberer())
      ctx.plateau.agir(etape.par, { nom: 'expression', valeur: v.gagnee ? 'joie' : 'neutre' })
      const propre = { ...b, blancs: sansLesRepliques(b.blancs, plages.current) }
      surFin({
        mecanique: 'repondre',
        gagnee: v.gagnee,
        parlee: true,
        moments: [...moments, ...momentsBequilles(b)],
        lignes,
        conseil: premiereManquee >= 0 ? etape.questions[premiereManquee]!.conseil : null,
        mesures: mesuresDe(propre, reglage.blancMaxS),
        parole: paroleDe(propre, reglage.blancMaxS, {
          cites: entendues.flatMap((r, i) => r.elements.map((cle) => `${i}:${cle}`)),
        }),
        resultat: { comptees: v.comptees, verdicts: v.verdicts },
      })
    },
    [ctx.plateau, ctx.rang, etape, jouer, liberer, minuteries, reglage.blancMaxS, surFin],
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

  const poser = useCallback(
    (s: Seance, i: number) => {
      courante.current = i
      etatTour.current = 'pose'
      setQuestion(i)
      setTour('pose')
      setAParle(false)
      demarrage.current = null
      parole.current = 0
      lente.current = false
      const debut = s.temps()
      ctx.plateau.agir(etape.par, { nom: 'expression', valeur: 'neutre' })
      void ctx.plateau
        .dire(etape.par, etape.questions[i]!.texte, { assourdir: (ms) => s.micro.assourdir(ms) })
        .then(() => {
          if (fini.current) return
          plages.current.push([debut, s.temps()])
          debutQuestion.current = s.temps()
          etatTour.current = 'ecoute'
          setTour('ecoute')
        })
    },
    [ctx.plateau, etape],
  )

  const suivante = useCallback(
    (s: Seance) => {
      if (etatTour.current !== 'ecoute') return
      etatTour.current = 'entre'
      setTour('entre')
      s.finirPhrase()
      reponses.current[courante.current] = {
        demarrageS: demarrage.current,
        paroleS: parole.current,
      }
      ctx.plateau.agir(etape.par, { nom: 'noter' })
      vibrerLeger()
      const prochaine = courante.current + 1
      if (prochaine >= n) {
        minuteries.apres(500, () => void finir())
        return
      }
      minuteries.apres(900, () => poser(s, prochaine))
    },
    [ctx.plateau, etape.par, finir, minuteries, n, poser],
  )

  const tic = (s: Seance) => {
    if (etatTour.current !== 'ecoute') return
    const dites = s
      .phrasesDites()
      .filter((p) => p.etiquette === courante.current)
      .map((p) => p.texte)
    setEnCours([...dites, s.enCours()].join(' ').trim())
    const q = etape.questions[courante.current]!
    const ecouleS = s.temps() - debutQuestion.current
    setEcoule(ecouleS)
    const v = s.voix()
    setVoix({ niveau: niveauVoix(v.niveauDb), parle: v.parle })
    ecouteur.current.suivre(v.parle, 0.1)
    if (v.parle) {
      parole.current += 0.1
      if (demarrage.current === null) demarrage.current = ecouleS
      if (parole.current >= 2) setAParle(true)
    }
    if (demarrage.current === null && ecouleS > demarrageMaxS && !lente.current) {
      lente.current = true
      ctx.plateau.agir(etape.par, { nom: 'expression', valeur: 'doute' })
    }
    const max = q.duree_max_s * reglage.duree
    const finieParSilence = parole.current >= 2 && !v.parle && v.silenceS >= 2.6
    const sansReponse = demarrage.current === null && ecouleS >= Math.max(8, demarrageMaxS + 1)
    if (ecouleS >= max || sansReponse || finieParSilence) suivante(s)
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
        etiqueter: () => courante.current,
        juger: (contexte, phrase) =>
          jugerPhrase({
            scenarioId: ctx.scenarioId,
            etape: index,
            question: phrase.etiquette ?? 0,
            contexte,
            phrase: phrase.texte,
          }),
        surJugee: (j, phrase) => {
          if (j.cites.length > 0 && phrase.etiquette === courante.current) {
            ctx.plateau.agir(etape.par, { nom: 'hocher' })
            ctx.plateau.agir(etape.par, { nom: 'expression', valeur: 'joie' })
          }
        },
      },
    })
    if (!s) {
      setPhase('brief')
      return
    }
    poser(s, 0)
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Objectifs>
          <Objectif genre="question">
            {minimum === n
              ? n === 1
                ? t('ville.repondre.gagnerUne')
                : t('ville.repondre.gagnerToutes')
              : t('ville.repondre.gagner', { min: minimum, n })}
          </Objectif>
          <Objectif genre="temps">
            {t('ville.repondre.demarrer', { n: nombreEntier(demarrageMaxS) })}
          </Objectif>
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

  const q = etape.questions[question]!
  const max = q.duree_max_s * reglage.duree
  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {compte === 0 ? (
          <>
            <Vitre>
              <Text style={styles.etiquette}>
                {t('ville.repondre.question', { i: question + 1, n })}
              </Text>
              <Jauge
                valeur={tour === 'ecoute' ? 1 - ecoule / max : tour === 'pose' ? 1 : 0}
                couleur={ecoule > max * 0.8 ? couleurs.roseSurNuit : couleurs.or}
              />
            </Vitre>
            <Replique nom={ctx.nom(etape.par)} texte={q.texte} />
          </>
        ) : null}
      </View>
      <CompteARebours n={compte} />
      {phase === 'direct' && tour === 'ecoute' ? (
        <View style={[styles.bas, { paddingBottom: ctx.bas + espaces.s }]} onLayout={mesurerBas}>
          <RetourVoix
            niveau={voix.niveau}
            parle={voix.parle}
            texte={enCours}
            invite={t('ville.scene.aToi')}
          />
          {aParle ? (
            <BoutonFini onPress={() => seance.current && suivante(seance.current)} />
          ) : null}
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  haut: { position: 'absolute', left: espaces.m, right: espaces.m, gap: espaces.xs },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: couleurs.or,
  },
  bas: { position: 'absolute', left: espaces.m, right: espaces.m, bottom: 0, gap: espaces.s },
  aToi: {
    alignSelf: 'center',
    fontFamily: polices.extraBold,
    fontSize: 18,
    color: couleurs.blanc,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowRadius: 8,
  },
})
