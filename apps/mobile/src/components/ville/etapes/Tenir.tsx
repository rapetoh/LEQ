// « Tenir la foule »: on a box in the park, at a market stall, at a rally. Passers-by stop when the
// voice carries and moves, drift away on a silence longer than the difficulty allows, and leave at
// once on a filler word; a word to place brings people in. What decides is the crowd at the end,
// the one the person watched gather or thin out.
import { avancerFoule, choqueFoule, REGLAGES_RANG, reglagesFoule } from '@leq/domaine'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated'

import { AlerteBlanc, Vumetre } from '@/components/enDirect/Hud'
import { Bouton } from '@/components/ui/Bouton'
import { t } from '@/i18n/fr'
import { nombreEntier } from '@/services/nombres'
import type { Seance } from '@/services/ville/seance'
import { vibrerErreur, vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

import {
  cadrer,
  CompteARebours,
  Feuille,
  horloge,
  Jauge,
  mesuresDe,
  momentsBequilles,
  momentsBlancs,
  Objectif,
  Objectifs,
  niveauVoix,
  paroleDe,
  Puce,
  RetourVoix,
  Surtitre,
  TitreFeuille,
  useSeanceEtape,
  Vitre,
  type LigneBilan,
  type PropsEtape,
  useMesureHaut,
  useMesureBas,
} from './commun'

const DEPART = 0.2

export function EtapeTenir({ etape, ctx, surFin, surEchec }: PropsEtape<'tenir'>) {
  const mesurerHaut = useMesureHaut()
  const mesurerBas = useMesureBas()
  const reglage = REGLAGES_RANG[ctx.rang]
  const duree = Math.round(etape.duree_s * reglage.duree)
  const taille = Math.max(1, ctx.tailleFoule)
  const objectifN = Math.max(1, Math.ceil(etape.objectif * taille))
  const { compte, lancer, arreter, liberer, jouer, minuteries } = useSeanceEtape()

  const [phase, setPhase] = useState<'brief' | 'direct' | 'fin'>('brief')
  const [temps, setTemps] = useState(0)
  const [presents, setPresents] = useState(Math.round(DEPART * taille))
  const [part, setPart] = useState(DEPART)
  const [silence, setSilence] = useState(0)
  const [volume, setVolume] = useState<number | null>(null)
  const [voix, setVoix] = useState({ niveau: 0, parle: false, texte: '' })
  const [places, setPlaces] = useState<string[]>([])
  const [bequille, setBequille] = useState<string | null>(null)

  const partRef = useRef(DEPART)
  const envoyes = useRef(-1)
  const fini = useRef(false)
  const placesRef = useRef<string[]>([])

  useEffect(() => {
    // The wide view: the speaker on their box and the crowd gathering in front, from behind it.
    cadrer(ctx, 'large')
    ctx.envoyer({ type: 'foule', presents: Math.round(DEPART * taille) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const appliquer = useCallback(
    (p: number) => {
      partRef.current = p
      setPart(p)
      const n = Math.round(p * taille)
      if (n !== envoyes.current) {
        envoyes.current = n
        setPresents(n)
        ctx.envoyer({ type: 'foule', presents: n })
      }
    },
    [ctx, taille],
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
    const final = Math.round(partRef.current * taille)
    const gagnee = final >= objectifN
    const ms = jouer(gagnee ? 'gagne' : 'perdu')
    minuteries.apres(ms + 600, () => void liberer())
    const finale =
      final === 0
        ? t('ville.tenir.finaleAucune')
        : final === 1
          ? t('ville.tenir.finaleUne', { total: nombreEntier(taille) })
          : t('ville.tenir.finale', { n: nombreEntier(final), total: nombreEntier(taille) })
    // Without words recognised, nobody can say whether the words were placed: those lines go.
    const motsImposes = b.motsAbsents ? [] : etape.mots_imposes
    const lignes: LigneBilan[] = [
      { texte: finale, ok: gagnee },
      { texte: t('ville.tenir.objectifLigne', { n: nombreEntier(objectifN) }), ok: null },
      ...motsImposes.map((m) => ({
        texte: placesRef.current.includes(m)
          ? t('ville.tenir.motPlace', { mot: m })
          : t('ville.tenir.motOublie', { mot: m }),
        ok: placesRef.current.includes(m),
      })),
    ]
    surFin({
      mecanique: 'tenir',
      gagnee,
      parlee: true,
      moments: [...momentsBlancs(b, reglage.blancMaxS), ...momentsBequilles(b)],
      lignes,
      conseil: gagnee ? null : etape.conseil,
      mesures: mesuresDe(b, reglage.blancMaxS),
      parole: paroleDe(b, reglage.blancMaxS),
      resultat: { presents: final, taille, objectif: objectifN, places: placesRef.current },
    })
  }, [
    arreter,
    etape,
    jouer,
    liberer,
    minuteries,
    objectifN,
    reglage.blancMaxS,
    surEchec,
    surFin,
    taille,
  ])

  const tic = (s: Seance) => {
    const maintenant = s.temps()
    setTemps(maintenant)
    const v = s.voix()
    const sil = s.silenceS()
    setSilence(sil)
    setVolume(v.volumeParoleDb)
    setVoix({ niveau: niveauVoix(v.niveauDb), parle: v.parle, texte: s.texteRecent() })
    appliquer(
      avancerFoule(
        partRef.current,
        { parle: v.parle, silenceS: sil, volumeDb: v.volumeParoleDb, melodie: v.melodieDemiTons },
        0.1,
        ctx.rang,
      ),
    )
    if (maintenant >= duree) void finir()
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
      motsRequis: false,
      surEchec,
      surTic: (x) => ticRef.current(x),
      options: {
        motsCles: etape.mots_imposes,
        guetter: etape.mots_imposes,
        surGuette: (mot) => {
          if (placesRef.current.includes(mot)) return
          placesRef.current = [...placesRef.current, mot]
          setPlaces(placesRef.current)
          vibrerLeger()
          appliquer(choqueFoule(partRef.current, 'mot_impose', ctx.rang))
        },
        surBequille: (mot) => {
          vibrerErreur()
          setBequille(mot)
          minuteries.apres(1400, () => setBequille((b) => (b === mot ? null : b)))
          appliquer(choqueFoule(partRef.current, 'bequille', ctx.rang))
        },
      },
    })
    if (!s) setPhase('brief')
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <View style={styles.sujet}>
          <Surtitre>{t('ville.tenir.sujet')}</Surtitre>
          <Text style={styles.sujetTexte}>{etape.sujet}</Text>
        </View>
        <Objectifs>
          <Objectif genre="foule">
            {t('ville.tenir.objectif', { n: nombreEntier(objectifN) })}
          </Objectif>
          <Objectif genre="temps">{t('ville.tenir.temps', { n: nombreEntier(duree) })}</Objectif>
        </Objectifs>
        {etape.mots_imposes.length > 0 ? (
          <View style={styles.mots}>
            <Text style={styles.etiquette}>{t('ville.tenir.motsAPlacer').toUpperCase()}</Text>
            <View style={styles.puces}>
              {etape.mots_imposes.map((m) => (
                <Puce key={m} texte={m} etat="attente" />
              ))}
            </View>
          </View>
        ) : null}
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => void commencer()} relief />
      </Feuille>
    )
  }

  const ecoute =
    presents === 0
      ? t('ville.tenir.personne')
      : presents === 1
        ? t('ville.tenir.ecouteUne')
        : t('ville.tenir.ecoutent', { n: nombreEntier(presents) })

  return (
    <>
      <View style={[styles.haut, { top: ctx.haut }]} onLayout={mesurerHaut} pointerEvents="none">
        {compte === 0 ? (
          <Vitre>
            <View style={styles.ligne}>
              <Text style={styles.foule}>{ecoute}</Text>
              <Text style={styles.chrono}>{horloge(duree - temps)}</Text>
            </View>
            <View>
              <Jauge
                valeur={part}
                couleur={presents >= objectifN ? couleurs.vertSurNuit : couleurs.or}
              />
              <View style={[styles.repere, { left: `${(objectifN / taille) * 100}%` }]} />
            </View>
            {etape.mots_imposes.length > 0 ? (
              <View style={styles.puces}>
                {etape.mots_imposes.map((m) => (
                  <Puce key={m} texte={m} etat={places.includes(m) ? 'fait' : 'attente'} />
                ))}
              </View>
            ) : null}
          </Vitre>
        ) : null}
        {bequille ? (
          <Animated.View
            entering={FadeInDown.duration(150)}
            exiting={FadeOut.duration(200)}
            style={styles.bequille}
          >
            <Puce texte={`« ${bequille} »`} etat="alerte" />
          </Animated.View>
        ) : null}
        {phase === 'direct' && compte === 0 ? (
          <AlerteBlanc silenceS={silence} limiteS={reglage.blancMaxS} />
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
          <Vumetre volumeDb={volume} bande={reglagesFoule(ctx.rang).porte} />
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  sujet: {
    borderRadius: rayons.l,
    borderWidth: 1,
    borderColor: 'rgba(255, 189, 89, 0.4)',
    backgroundColor: 'rgba(255, 189, 89, 0.08)',
    padding: 14,
    gap: 4,
  },
  sujetTexte: { fontFamily: polices.bold, fontSize: 17, lineHeight: 24, color: couleurs.blanc },
  mots: { gap: 6 },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  haut: {
    position: 'absolute',
    left: espaces.m,
    right: espaces.m,
    gap: espaces.xs,
    alignItems: 'stretch',
  },
  ligne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  foule: { fontFamily: polices.extraBold, fontSize: 16, color: couleurs.blanc },
  chrono: {
    fontFamily: polices.extraBold,
    fontSize: 18,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  repere: {
    position: 'absolute',
    top: -3,
    width: 2,
    height: 14,
    marginLeft: -1,
    backgroundColor: couleurs.blanc,
  },
  bequille: { alignSelf: 'center' },
  bas: { position: 'absolute', left: espaces.m, right: espaces.m, bottom: 0, gap: espaces.s },
})
