// « Plaider »: the person argues a case with the pieces of their file, live. Each finished phrase
// is read by the judge of phrases; a piece said moves the scales and the judge nods and writes. A
// silence longer than the difficulty allows tips them back. The objection comes at its time, in
// the opposing character's voice, and has to be answered with a piece. At the end the judge
// decides, in their own words, on the same reading the scales showed.
import {
  objectionAuBilan,
  plaidoirieFinissable,
  REGLAGES_RANG,
  verdictPlaider,
  type Blanc,
  type EtatPlaider,
  type Moment,
  type PhraseJugee,
} from '@leq/domaine'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, withSpring } from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import { nombreEntier } from '@/services/nombres'
import { jugerPhrase } from '@/services/ville/donnees'
import { prechargerLigne } from '@/services/ville/voix'
import type { BilanSeance, Seance } from '@/services/ville/seance'
import { vibrerErreur, vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

import {
  AttenteReseau,
  BoutonFini,
  cadrer,
  CompteARebours,
  Feuille,
  horloge,
  momentsBequilles,
  mesuresDe,
  Objectif,
  Objectifs,
  Ecouteur,
  niveauVoix,
  paroleDe,
  Replique,
  RetourVoix,
  sansLesRepliques,
  TitreFeuille,
  useSeanceEtape,
  Vitre,
  type LigneBilan,
  type PropsEtape,
  useMesureHaut,
  useMesureBas,
} from './commun'

type Phase = 'brief' | 'direct' | 'fin' | 'reseau' | 'decision'

export function EtapePlaider({ etape, index, ctx, surFin, surEchec }: PropsEtape<'plaider'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const { height } = useWindowDimensions()
  const reglage = REGLAGES_RANG[ctx.rang]
  const dureeBase = Math.round(etape.duree_s * reglage.duree)
  const obj = etape.objection
  const objectionA = obj ? Math.round(obj.apres_s * reglage.objection) : null
  const { compte, lancer, arreter, liberer, jouer, seance, minuteries } = useSeanceEtape()

  const [phase, setPhase] = useState<Phase>('brief')
  const [temps, setTemps] = useState(0)
  const [fin, setFin] = useState(dureeBase)
  const [etat, setEtat] = useState<EtatPlaider>({
    balance: 0,
    citees: [],
    objection: obj ? 'a_venir' : 'aucune',
    moments: [],
  })
  const [objectionVisible, setObjectionVisible] = useState<'non' | 'dite' | 'attend'>('non')
  const [enCours, setEnCours] = useState('')
  const [voix, setVoix] = useState({ niveau: 0, parle: false })
  const [decision, setDecision] = useState<string | null>(null)
  const [leveeA, setLeveeA] = useState<number | null>(null)

  const jugees = useRef<PhraseJugee[]>([])
  const objectionLevee = useRef<number | null>(null)
  const plages = useRef<[number, number][]>([])
  const objectionLancee = useRef(false)
  const vues = useRef({ citees: 0, objection: etat.objection, ennui: false })
  const finS = useRef(dureeBase)
  const ecouteur = useRef(new Ecouteur(ctx.plateau, etape.juge))
  const fini = useRef(false)
  const bilan = useRef<BilanSeance | null>(null)

  useEffect(() => {
    if (obj) prechargerLigne(obj.par, obj.texte)
    cadrer(ctx, 'barre', 'orateur', 'pitch', 'presentation', 'large')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const entree = useCallback(
    (s: { blancs: readonly Blanc[]; t: number; phrases: PhraseJugee[] }) => ({
      phrases: s.phrases,
      blancs: sansLesRepliques(s.blancs, plages.current),
      objectionLevee: objectionLevee.current,
      t: s.t,
    }),
    [],
  )

  const conclure = useCallback(
    async (b: BilanSeance) => {
      const v = verdictPlaider(
        etape,
        ctx.rang,
        entree({ blancs: b.blancs, t: b.dureeS, phrases: b.jugees }),
      )
      setEtat(v.etat)
      const texte = v.gagnee ? etape.decision.gagnee : etape.decision.perdue
      setPhase('decision')
      cadrer(ctx, 'verdict', 'juge', 'large')
      ctx.plateau.agir(etape.juge, { nom: 'expression', valeur: v.gagnee ? 'joie' : 'neutre' })
      await minuteries.attendre(700)
      setDecision(texte)
      await ctx.plateau.dire(etape.juge, texte)
      if (!minuteries.vivant()) return
      const ms = jouer(v.gagnee ? 'gagne' : 'perdu')
      minuteries.apres(ms + 600, () => void liberer())

      const parCle = new Map(etape.pieces.map((p) => [p.cle, p]))
      const lignes: LigneBilan[] = []
      const moments: Moment[] = [...v.etat.moments]
      for (const p of etape.pieces.filter((x) => x.poids === 'decisive')) {
        const citee = v.etat.citees.includes(p.cle)
        lignes.push({
          texte: citee
            ? t('ville.plaider.pieceCitee', { titre: p.titre })
            : t('ville.plaider.pieceManquee', { titre: p.titre }),
          ok: citee,
          ...(citee ? {} : { detail: p.explication }),
        })
        if (!citee) moments.push({ t: b.dureeS, genre: 'piece_manquee', detail: p.cle, effet: -10 })
      }
      for (const cle of v.etat.citees) {
        const p = parCle.get(cle)
        if (p && p.poids !== 'decisive')
          lignes.push({ texte: t('ville.plaider.pieceCitee', { titre: p.titre }), ok: null })
      }
      // An objection the plea never reached (its time ran out first) is not reported at all.
      const objection = objectionAuBilan(v.etat.objection)
      if (objection) {
        const repondue = objection === 'repondue'
        lignes.push({
          texte: repondue
            ? t('ville.plaider.objectionRepondue')
            : t('ville.plaider.objectionSansReponse'),
          ok: repondue,
        })
      }
      surFin({
        mecanique: 'plaider',
        gagnee: v.gagnee,
        parlee: true,
        // The verdict's moments already hold each long silence, with what it cost the balance:
        // adding the session's silences again listed them twice (2026-12-23).
        moments: [...moments, ...momentsBequilles(b)],
        lignes,
        conseil: v.gagnee ? null : etape.conseil,
        decision: { par: etape.juge, texte },
        mesures: mesuresDe(b, reglage.blancMaxS),
        parole: paroleDe(
          { ...b, blancs: sansLesRepliques(b.blancs, plages.current) },
          reglage.blancMaxS,
          { cites: v.etat.citees },
        ),
        resultat: { balance: v.etat.balance, citees: v.etat.citees, objection: v.etat.objection },
      })
    },
    [ctx, entree, etape, jouer, liberer, minuteries, reglage.blancMaxS, surFin],
  )

  const finir = useCallback(async () => {
    if (fini.current) return
    fini.current = true
    setPhase('fin')
    ctx.plateau.arreter()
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
    bilan.current = b
    if (b.nonJugees > 0) {
      setPhase('reseau')
      return
    }
    await conclure(b)
  }, [arreter, conclure, ctx.plateau, liberer, surEchec])

  const lever = useCallback(
    (s: Seance) => {
      if (!obj) return
      objectionLancee.current = true
      const debut = s.temps()
      setObjectionVisible('dite')
      cadrer(ctx, 'adverse', 'salle', 'investisseurs', 'large')
      ctx.plateau.agir(obj.par, { nom: 'lever', cote: 'droit' })
      vibrerErreur()
      void ctx.plateau
        .dire(obj.par, obj.texte, { assourdir: (ms) => s.micro.assourdir(ms) })
        .then(() => {
          const finLigne = s.temps()
          plages.current.push([debut, finLigne])
          objectionLevee.current = finLigne
          setLeveeA(finLigne)
          // The plea gets back the time the objection took.
          finS.current += finLigne - debut
          setFin(finS.current)
          setObjectionVisible('attend')
          ctx.plateau.agir(obj.par, { nom: 'repos' })
          cadrer(ctx, 'barre', 'orateur', 'pitch', 'presentation', 'large')
        })
    },
    [ctx, obj],
  )

  const tic = useCallback(
    (s: Seance) => {
      const maintenant = s.temps()
      setTemps(maintenant)
      setEnCours(s.texteRecent())
      const v = s.voix()
      setVoix({ niveau: niveauVoix(v.niveauDb), parle: v.parle })
      if (objectionVisible !== 'dite') ecouteur.current.suivre(v.parle, 0.1)
      if (objectionA !== null && !objectionLancee.current && maintenant >= objectionA) lever(s)
      const e = entree({ blancs: s.blancsVus(), t: maintenant, phrases: jugees.current })
      const nouvel = (() => {
        const v = verdictPlaider(etape, ctx.rang, e)
        return v.etat
      })()
      setEtat(nouvel)
      // The judge reacts to what moved the scales.
      if (nouvel.citees.length > vues.current.citees) {
        ctx.plateau.agir(etape.juge, { nom: 'hocher' })
        minuteries.apres(500, () => ctx.plateau.agir(etape.juge, { nom: 'noter' }))
        vibrerLeger()
      }
      if (nouvel.objection !== vues.current.objection) {
        if (nouvel.objection === 'repondue') {
          setObjectionVisible('non')
          ctx.plateau.agir(etape.juge, { nom: 'hocher' })
          if (obj) ctx.plateau.agir(obj.par, { nom: 'expression', valeur: 'doute' })
        }
        if (nouvel.objection === 'sans_reponse') {
          setObjectionVisible('non')
          ctx.plateau.agir(etape.juge, { nom: 'expression', valeur: 'doute' })
          vibrerErreur()
        }
      }
      const ennui =
        !s.voix().parle && s.silenceS() > reglage.blancMaxS && objectionVisible !== 'dite'
      if (ennui !== vues.current.ennui) {
        ctx.plateau.agir(etape.juge, { nom: 'expression', valeur: ennui ? 'ennui' : 'neutre' })
      }
      vues.current = { citees: nouvel.citees.length, objection: nouvel.objection, ennui }
      if (maintenant >= finS.current) void finir()
    },
    [
      ctx,
      entree,
      etape,
      finir,
      lever,
      minuteries,
      obj,
      objectionA,
      objectionVisible,
      reglage.blancMaxS,
    ],
  )

  const commencer = async () => {
    setPhase('direct')
    const s = await lancer({
      plateau: ctx.plateau,
      bruit: ctx.bruit,
      surEchec,
      surTic: (x) => ticRef.current(x),
      options: {
        motsCles: etape.pieces.flatMap((p) => p.titre.split(' ')).filter((m) => m.length > 3),
        juger: (contexte, phrase) =>
          jugerPhrase({ scenarioId: ctx.scenarioId, etape: index, contexte, phrase: phrase.texte }),
        surJugee: (j) => {
          jugees.current.push(j)
        },
      },
    })
    if (!s) setPhase('brief')
  }
  const ticRef = useRef(tic)
  useLayoutEffect(() => {
    ticRef.current = tic
  })

  const restant = Math.max(0, fin - temps)
  const delaiRestant = leveeA !== null && obj ? Math.max(0, obj.delai_s - (temps - leveeA)) : 0
  const hauteurDossier = Math.round(height * 0.36)

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas} style={{ maxHeight: Math.round(height * 0.78) }}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Objectifs>
          <Objectif genre="cible">{t('ville.plaider.citer')}</Objectif>
          {obj ? <Objectif genre="question">{t('ville.plaider.objection')}</Objectif> : null}
          <Objectif genre="balance">{t('ville.plaider.balance')}</Objectif>
          <Objectif genre="temps">
            {t('ville.plaider.temps', { n: nombreEntier(dureeBase) })}
          </Objectif>
        </Objectifs>
        <Dossier pieces={etape.pieces} citees={[]} hauteur={Math.round(height * 0.3)} />
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  if (phase === 'reseau') {
    return (
      <AttenteReseau
        bas={ctx.bas}
        onReessayer={async () => {
          const b = await seance.current?.rejuger()
          if (b && b.nonJugees === 0) await conclure(b)
        }}
      />
    )
  }

  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {phase === 'decision' ? (
          decision ? (
            <Replique nom={ctx.nom(etape.juge)} texte={decision} />
          ) : null
        ) : (
          <>
            <Vitre>
              <View style={styles.ligneHaut}>
                <Text style={styles.chrono}>{horloge(restant)}</Text>
                <Balance valeur={etat.balance} />
              </View>
            </Vitre>
            {obj && objectionVisible !== 'non' ? (
              <View style={styles.objection}>
                <Replique nom={ctx.nom(obj.par)} texte={obj.texte} />
                {objectionVisible === 'attend' ? (
                  <Animated.View entering={FadeIn} style={styles.delai}>
                    <Text style={styles.delaiTexte}>
                      {t('ville.plaider.repondre', { n: Math.ceil(delaiRestant) })}
                    </Text>
                  </Animated.View>
                ) : null}
              </View>
            ) : null}
          </>
        )}
      </View>

      <CompteARebours n={compte} />

      {phase === 'direct' || phase === 'fin' ? (
        <View style={[styles.bas, { paddingBottom: ctx.bas + espaces.s }]} onLayout={mesurerBas}>
          <RetourVoix
            niveau={voix.niveau}
            parle={voix.parle}
            texte={enCours}
            invite={t('ville.scene.aToi')}
          />
          <View style={styles.dossierLive}>
            <Dossier pieces={etape.pieces} citees={etat.citees} hauteur={hauteurDossier} compact />
          </View>
          {phase === 'direct' && plaidoirieFinissable(etat, temps) ? (
            <BoutonFini onPress={() => void finir()} />
          ) : null}
        </View>
      ) : null}
    </>
  )
}

function Balance({ valeur }: { valeur: number }) {
  const [largeur, setLargeur] = useState(0)
  const k = Math.max(-1, Math.min(1, valeur / 50))
  const aiguille = useAnimatedStyle(() => ({
    transform: [
      { translateX: withSpring((0.5 + k * 0.46) * largeur - 11, { damping: 14, stiffness: 120 }) },
    ],
  }))
  return (
    <View style={styles.balance}>
      <View style={styles.balanceEtiquettes}>
        <Text style={styles.balanceEtiquette}>{t('ville.plaider.enFace')}</Text>
        <Text style={[styles.balanceEtiquette, styles.balanceEtiquetteToi]}>
          {t('ville.plaider.tonCamp')}
        </Text>
      </View>
      <View style={styles.balanceRail} onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
        <View style={styles.balanceGauche} />
        <View style={styles.balanceDroite} />
        <View style={styles.balanceMilieu} />
        {largeur > 0 ? <Animated.View style={[styles.aiguille, aiguille]} /> : null}
      </View>
    </View>
  )
}

type PieceVue = PropsEtape<'plaider'>['etape']['pieces'][number]

function Dossier({
  pieces,
  citees,
  hauteur,
  compact = false,
}: {
  pieces: readonly PieceVue[]
  citees: readonly string[]
  hauteur: number
  compact?: boolean
}) {
  const ordre = useMemo(() => pieces, [pieces])
  return (
    <View style={{ maxHeight: hauteur }}>
      <Text style={styles.dossierTitre}>{t('ville.plaider.dossier').toUpperCase()}</Text>
      <ScrollView contentContainerStyle={styles.dossier} showsVerticalScrollIndicator={false}>
        {ordre.map((p) => {
          const citee = citees.includes(p.cle)
          return (
            <Animated.View
              key={p.cle}
              entering={FadeInDown.duration(200)}
              style={[styles.piece, compact && styles.pieceCompacte, citee && styles.pieceCitee]}
            >
              <View style={styles.pieceTete}>
                <Text style={[styles.pieceTitre, citee && styles.pieceTitreCitee]}>{p.titre}</Text>
                {citee ? (
                  <View style={styles.marque}>
                    <Icone
                      sf="checkmark"
                      material="check"
                      taille={11}
                      couleur={couleurs.bleuNuit}
                    />
                    <Text style={styles.marqueTexte}>{t('ville.plaider.citee')}</Text>
                  </View>
                ) : p.poids === 'adverse' ? (
                  <Text style={styles.adverse}>{t('ville.plaider.adverse')}</Text>
                ) : null}
              </View>
              <Text style={[styles.pieceFait, citee && styles.pieceFaitCite]}>{p.fait}</Text>
            </Animated.View>
          )
        })}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  haut: { position: 'absolute', left: espaces.m, right: espaces.m, gap: espaces.xs },
  ligneHaut: { flexDirection: 'row', alignItems: 'center', gap: espaces.m },
  chrono: {
    fontFamily: polices.extraBold,
    fontSize: 22,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
    minWidth: 56,
  },
  balance: { flex: 1, gap: 5 },
  balanceEtiquettes: { flexDirection: 'row', justifyContent: 'space-between' },
  balanceEtiquette: { fontFamily: polices.bold, fontSize: 11, color: couleurs.encre3 },
  balanceEtiquetteToi: { color: couleurs.or },
  balanceRail: { height: 12, borderRadius: 6, overflow: 'visible', flexDirection: 'row' },
  balanceGauche: {
    flex: 1,
    backgroundColor: 'rgba(255, 138, 158, 0.35)',
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
  },
  balanceDroite: {
    flex: 1,
    backgroundColor: 'rgba(255, 189, 89, 0.4)',
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
  },
  balanceMilieu: {
    position: 'absolute',
    left: '50%',
    top: -3,
    width: 2,
    height: 18,
    backgroundColor: couleurs.blanc,
    opacity: 0.6,
  },
  aiguille: {
    position: 'absolute',
    left: 0,
    top: -5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: couleurs.blanc,
    borderWidth: 4,
    borderColor: couleurs.or,
  },
  objection: { gap: 6 },
  delai: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 45, 85, 0.9)',
    borderRadius: rayons.pilule,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  delaiTexte: {
    fontFamily: polices.extraBold,
    fontSize: 13,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  bas: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: espaces.m,
    gap: espaces.xs,
  },
  enCours: {
    fontFamily: polices.semiBold,
    fontSize: 14,
    color: couleurs.blanc,
    opacity: 0.85,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowRadius: 6,
    paddingHorizontal: 4,
  },
  dossierLive: {
    backgroundColor: 'rgba(7, 26, 61, 0.92)',
    borderRadius: rayons.xxl,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.22)',
    padding: espaces.s,
  },
  dossierTitre: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.3,
    color: couleurs.or,
    marginBottom: 6,
  },
  dossier: { gap: 6 },
  piece: {
    borderRadius: rayons.m,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  pieceCompacte: { paddingVertical: 8 },
  pieceCitee: { backgroundColor: 'rgba(255, 189, 89, 0.14)' },
  pieceTete: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pieceTitre: { fontFamily: polices.extraBold, fontSize: 14, color: couleurs.blanc, flex: 1 },
  pieceTitreCitee: { color: couleurs.or },
  pieceFait: { ...typographie.petit, fontSize: 13.5, lineHeight: 19, color: couleurs.encre3 },
  pieceFaitCite: { color: couleurs.encreClair },
  marque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: couleurs.or,
    borderRadius: rayons.pilule,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  marqueTexte: { fontFamily: polices.extraBold, fontSize: 11, color: couleurs.bleuNuit },
  adverse: { fontFamily: polices.bold, fontSize: 11, color: couleurs.roseSurNuit },
})
