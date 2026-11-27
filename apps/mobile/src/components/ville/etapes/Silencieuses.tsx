// The steps played without speaking: choose (the pieces of a case, an opening), judge two pleas
// (find what does not hold), put a speech in order. Each says right away what was right and why,
// so the spoken step that follows starts from it. Options show in an order of their own for each
// play (`ordreAuHasard`); the verdict reads the content's indexes.
import {
  erreursAuRang,
  essaisJuger,
  ordreAuHasard,
  verdictChoisir,
  verdictJuger,
  verdictOrdonner,
} from '@leq/domaine'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, {
  FadeIn,
  FadeInDown,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t, tNombre } from '@/i18n/fr'
import { prechargerLigne } from '@/services/ville/voix'
import { vibrerErreur, vibrerLeger, vibrerSucces } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

import {
  Feuille,
  melanger,
  Surtitre,
  Texte,
  TitreFeuille,
  type LigneBilan,
  type PropsEtape,
} from './commun'

function hauteurFeuille(h: number): number {
  return Math.round(h * 0.74)
}

/** A seed drawn once per play: the order the options show in. */
function useGraine(): number {
  const [graine] = useState(() => 1 + Math.floor(Math.random() * 1_000_000))
  return graine
}

// ── Choisir ───────────────────────────────────────────────────────────────────────────────

export function EtapeChoisir({ etape, ctx, surFin }: PropsEtape<'choisir'>) {
  const { height } = useWindowDimensions()
  const graine = useGraine()
  const [manche, setManche] = useState(0)
  const [pris, setPris] = useState<number[]>([])
  const [revele, setRevele] = useState(false)
  const choix = useRef<number[][]>([])
  const m = etape.manches[manche]!
  const total = etape.manches.length
  const ordre = useMemo(
    () => ordreAuHasard(graine + manche * 7919, m.options.length),
    [graine, manche, m.options.length],
  )

  const basculer = (i: number) => {
    if (revele) return
    vibrerLeger()
    setPris((p) => {
      if (p.includes(i)) return p.filter((x) => x !== i)
      if (m.nombre === 1) return [i]
      return p.length >= m.nombre ? p : [...p, i]
    })
  }

  const valider = () => {
    choix.current[manche] = pris
    const justes = pris.filter((i) => m.options[i]?.juste).length
    if (justes === m.nombre) vibrerSucces()
    else vibrerErreur()
    setRevele(true)
  }

  const continuer = () => {
    if (manche + 1 < total) {
      setManche(manche + 1)
      setPris([])
      setRevele(false)
      return
    }
    const v = verdictChoisir(etape, ctx.rang, choix.current)
    const attendues = etape.manches.reduce((s, x) => s + x.nombre, 0)
    surFin({
      mecanique: 'choisir',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes: [
        {
          texte: tNombre(v.justes, 'ville.choisir.juste', 'ville.choisir.justes', {
            total: attendues,
          }),
          ok: v.gagnee,
        },
      ],
      conseil: null,
      resultat: { justes: v.justes, choix: choix.current },
    })
  }

  return (
    <Feuille bas={ctx.bas} style={{ maxHeight: hauteurFeuille(height) }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        {total > 1 ? (
          <Surtitre>{t('ville.scene.etape', { i: manche + 1, n: total })}</Surtitre>
        ) : null}
        <Texte faible>{etape.consigne}</Texte>
        <Animated.View key={manche} entering={FadeInDown.duration(240)} style={styles.bloc}>
          <TitreFeuille>{m.question}</TitreFeuille>
          <Texte faible>
            {m.nombre === 1
              ? t('ville.choisir.choisisUne')
              : t('ville.choisir.choisisN', { n: m.nombre })}
          </Texte>
          <View style={styles.options}>
            {ordre.map((i) => {
              const o = m.options[i]!
              const choisie = pris.includes(i)
              const etat: EtatOption = !revele
                ? choisie
                  ? 'choisie'
                  : 'libre'
                : o.juste
                  ? choisie
                    ? 'juste'
                    : 'oubliee'
                  : choisie
                    ? 'fausse'
                    : 'eteinte'
              return (
                <Option
                  key={i}
                  texte={o.texte}
                  etat={etat}
                  explication={revele && (choisie || o.juste) ? o.explication : null}
                  onPress={() => basculer(i)}
                />
              )
            })}
          </View>
        </Animated.View>
      </ScrollView>
      {revele ? (
        <Bouton libelle={t('ville.scene.continuer')} onPress={continuer} relief />
      ) : (
        <Bouton
          libelle={t('ville.scene.valider')}
          onPress={valider}
          desactive={pris.length !== m.nombre}
          relief
        />
      )}
    </Feuille>
  )
}

/** `oubliee`: a right answer the person did not pick. */
type EtatOption = 'libre' | 'choisie' | 'juste' | 'oubliee' | 'fausse' | 'eteinte'

function Option({
  texte,
  etat,
  explication,
  onPress,
}: {
  texte: string
  etat: EtatOption
  explication: string | null
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: etat === 'choisie' || etat === 'juste' || etat === 'fausse' }}
      style={({ pressed }) => [
        styles.option,
        etat === 'choisie' && styles.optionChoisie,
        (etat === 'juste' || etat === 'oubliee') && styles.optionJuste,
        etat === 'fausse' && styles.optionFausse,
        etat === 'eteinte' && styles.optionEteinte,
        pressed && etat === 'libre' && styles.optionPressee,
      ]}
    >
      <View style={styles.optionLigne}>
        <View
          style={[
            styles.coche,
            etat === 'choisie' && styles.cocheChoisie,
            etat === 'juste' && styles.cocheJuste,
            etat === 'oubliee' && styles.cocheOubliee,
            etat === 'fausse' && styles.cocheFausse,
          ]}
        >
          {etat === 'choisie' || etat === 'juste' ? (
            <Icone sf="checkmark" material="check" taille={13} couleur={couleurs.bleuNuit} />
          ) : etat === 'fausse' ? (
            <Icone sf="xmark" material="close" taille={12} couleur={couleurs.blanc} />
          ) : null}
        </View>
        <Text style={[styles.optionTexte, etat === 'eteinte' && styles.optionTexteEteint]}>
          {texte}
        </Text>
      </View>
      {explication ? (
        <Animated.Text entering={FadeIn.duration(260)} style={styles.explication}>
          {explication}
        </Animated.Text>
      ) : null}
    </Pressable>
  )
}

// ── Juger ─────────────────────────────────────────────────────────────────────────────────

export function EtapeJuger({ etape, ctx, surFin }: PropsEtape<'juger'>) {
  const { height } = useWindowDimensions()
  const graine = useGraine()
  const ordre = useMemo(
    () => ordreAuHasard(graine, etape.options.length),
    [graine, etape.options.length],
  )
  const [pris, setPris] = useState<number | null>(null)
  /** The wrong picks already validated: at Facile, the first one leaves a second try. */
  const [ecartees, setEcartees] = useState<number[]>([])
  const [revele, setRevele] = useState(false)
  /** The plea being spoken, by its index. */
  const [parle, setParle] = useState<number | null>(null)
  const tour = useRef(0)

  // The lawyers plead aloud, one after the other; the person reads along and can answer at once.
  const plaider = useCallback(
    async (depuis: number, seule: boolean) => {
      const moi = ++tour.current
      for (let i = depuis; i < etape.plaidoiries.length; i += 1) {
        if (tour.current !== moi) return
        const p = etape.plaidoiries[i]!
        setParle(i)
        await ctx.plateau.dire(p.par, p.texte)
        if (seule) break
      }
      if (tour.current === moi) setParle(null)
    },
    [ctx.plateau, etape.plaidoiries],
  )

  useEffect(() => {
    for (const p of etape.plaidoiries) prechargerLigne(p.par, p.texte)
    void plaider(0, false)
    return () => {
      tour.current += 1
      ctx.plateau.arreter()
    }
  }, [ctx.plateau, etape.plaidoiries, plaider])

  const valider = () => {
    if (pris === null) return
    tour.current += 1
    ctx.plateau.arreter()
    setParle(null)
    const juste = etape.options[pris]?.faible === true
    if (juste) vibrerSucces()
    else vibrerErreur()
    if (!juste && ecartees.length + 1 < essaisJuger(ctx.rang)) {
      setEcartees([...ecartees, pris])
      setPris(null)
      return
    }
    setRevele(true)
  }

  const continuer = () => {
    const juste = verdictJuger(etape, ctx.rang, [
      ...ecartees,
      ...(pris === null ? [] : [pris]),
    ]).gagnee
    const bonne = etape.options.find((o) => o.faible)
    surFin({
      mecanique: 'juger',
      gagnee: juste,
      parlee: false,
      moments: [],
      lignes: [
        {
          texte: juste ? t('ville.juger.trouve') : t('ville.juger.manque'),
          ok: juste,
          ...(bonne ? { detail: bonne.explication } : {}),
        },
      ],
      conseil: null,
      resultat: { choix: pris, ecartees },
    })
  }

  return (
    <Feuille bas={ctx.bas} style={{ maxHeight: hauteurFeuille(height) }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        <Texte faible>{etape.consigne}</Texte>
        {etape.plaidoiries.map((p, i) => (
          <View key={i} style={[styles.plaidoirie, parle === i && styles.plaidoirieParle]}>
            <View style={styles.plaidoirieTete}>
              <Text style={styles.plaidoirieNom}>{ctx.nom(p.par).toUpperCase()}</Text>
              {parle === null && !revele ? (
                <Pressable
                  onPress={() => void plaider(i, true)}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={styles.reecouter}
                >
                  <Icone
                    sf="speaker.wave.2.fill"
                    material="volume-up"
                    taille={13}
                    couleur={couleurs.or}
                  />
                  <Text style={styles.reecouterTexte}>{t('ville.juger.reecouter')}</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.plaidoirieTexte}>{p.texte}</Text>
          </View>
        ))}
        <TitreFeuille>{etape.question}</TitreFeuille>
        <View style={styles.options}>
          {ordre.map((i) => {
            const o = etape.options[i]!
            const choisie = pris === i
            const ecartee = ecartees.includes(i)
            const etat: EtatOption = !revele
              ? ecartee
                ? 'fausse'
                : choisie
                  ? 'choisie'
                  : 'libre'
              : o.faible
                ? choisie
                  ? 'juste'
                  : 'oubliee'
                : choisie || ecartee
                  ? 'fausse'
                  : 'eteinte'
            return (
              <Option
                key={i}
                texte={o.texte}
                etat={etat}
                explication={ecartee || (revele && (choisie || o.faible)) ? o.explication : null}
                onPress={() => {
                  if (revele || ecartee) return
                  vibrerLeger()
                  setPris(i)
                }}
              />
            )
          })}
        </View>
        {!revele && ecartees.length > 0 ? (
          <Animated.Text entering={FadeIn.duration(200)} style={styles.encore}>
            {t('ville.juger.encoreUnEssai')}
          </Animated.Text>
        ) : null}
      </ScrollView>
      {revele ? (
        <Bouton libelle={t('ville.scene.continuer')} onPress={continuer} relief />
      ) : (
        <Bouton
          libelle={t('ville.scene.valider')}
          onPress={valider}
          desactive={pris === null}
          relief
        />
      )}
    </Feuille>
  )
}

// ── Ordonner ──────────────────────────────────────────────────────────────────────────────

export function EtapeOrdonner({ etape, ctx, surFin }: PropsEtape<'ordonner'>) {
  const { height } = useWindowDimensions()
  const minuteries = useMinuteries()
  const [graine] = useState(() => 1 + Math.floor(Math.random() * 10_000))
  const melange = useMemo(
    () =>
      melanger(
        etape.morceaux.map((_, i) => i),
        graine,
      ),
    [etape, graine],
  )
  const [places, setPlaces] = useState<number[]>([])
  const [erreurs, setErreurs] = useState(0)
  const [refus, setRefus] = useState<number | null>(null)
  const fini = places.length === etape.morceaux.length

  const toucher = (i: number) => {
    if (fini || places.includes(i)) return
    if (i === places.length) {
      vibrerLeger()
      setPlaces((p) => [...p, i])
      setRefus(null)
      if (places.length + 1 === etape.morceaux.length) minuteries.apres(120, vibrerSucces)
    } else {
      vibrerErreur()
      setErreurs((e) => e + 1)
      setRefus(i)
    }
  }

  const continuer = () => {
    const v = verdictOrdonner(etape, ctx.rang, erreurs)
    const ligne: LigneBilan = {
      texte:
        erreurs === 0
          ? t('ville.ordonner.aucuneErreur')
          : erreurs === 1
            ? t('ville.ordonner.uneErreur')
            : t('ville.ordonner.erreurs', { n: erreurs }),
      ok: v.gagnee,
    }
    surFin({
      mecanique: 'ordonner',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes: [ligne],
      conseil: null,
      resultat: { erreurs },
    })
  }

  const nPermises = erreursAuRang(etape.max_erreurs, ctx.rang)
  const permises =
    nPermises === 0
      ? t('ville.ordonner.aucunePermise')
      : nPermises === 1
        ? t('ville.ordonner.unePermise')
        : t('ville.ordonner.permises', { n: nPermises })

  return (
    <Feuille bas={ctx.bas} style={{ maxHeight: hauteurFeuille(height) }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Texte faible>{`${t('ville.ordonner.consigne')} · ${permises}`}</Texte>
        {places.length > 0 ? (
          <View style={styles.ordre}>
            {places.map((i, rang) => (
              <Animated.View
                key={i}
                entering={FadeInDown.duration(220)}
                layout={LinearTransition}
                style={styles.morceauPlace}
              >
                <Text style={styles.morceauNumero}>{rang + 1}</Text>
                <View style={styles.morceauCorps}>
                  <Text style={styles.morceauRole}>{etape.morceaux[i]!.role.toUpperCase()}</Text>
                  <Text style={styles.morceauTexte}>{etape.morceaux[i]!.texte}</Text>
                </View>
              </Animated.View>
            ))}
          </View>
        ) : null}
        <View style={styles.options}>
          {melange
            .filter((i) => !places.includes(i))
            .map((i) => (
              <Morceau
                key={i}
                texte={etape.morceaux[i]!.texte}
                refuse={refus === i}
                onPress={() => toucher(i)}
              />
            ))}
        </View>
        {erreurs > 0 ? (
          <Text style={[styles.compteErreurs, erreurs > nPermises && styles.compteErreursTrop]}>
            {erreurs === 1
              ? t('ville.ordonner.uneErreur')
              : t('ville.ordonner.erreurs', { n: erreurs })}
          </Text>
        ) : null}
      </ScrollView>
      {fini ? <Bouton libelle={t('ville.scene.continuer')} onPress={continuer} relief /> : null}
    </Feuille>
  )
}

function Morceau({
  texte,
  refuse,
  onPress,
}: {
  texte: string
  refuse: boolean
  onPress: () => void
}) {
  const x = useSharedValue(0)
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
  return (
    <Animated.View style={style} layout={LinearTransition}>
      <Pressable
        onPress={() => {
          onPress()
          x.set(
            withSequence(
              withTiming(-6, { duration: 50 }),
              withTiming(6, { duration: 60 }),
              withTiming(-3, { duration: 50 }),
              withTiming(0, { duration: 50 }),
            ),
          )
        }}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.option,
          refuse && styles.optionFausse,
          pressed && styles.optionPressee,
        ]}
      >
        <Text style={styles.optionTexte}>{texte}</Text>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  defile: { gap: espaces.s, paddingBottom: espaces.s },
  bloc: { gap: espaces.s },
  options: { gap: espaces.xs },
  option: {
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  optionPressee: { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  optionChoisie: { borderColor: couleurs.or, backgroundColor: 'rgba(255, 189, 89, 0.12)' },
  optionJuste: { borderColor: couleurs.vertSurNuit, backgroundColor: couleurs.vertSurNuitFond },
  optionFausse: {
    borderColor: couleurs.orangeSurNuit,
    backgroundColor: couleurs.orangeSurNuitFond,
  },
  optionEteinte: { opacity: 0.5 },
  optionLigne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  coche: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cocheChoisie: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  cocheJuste: { backgroundColor: couleurs.vertSurNuit, borderColor: couleurs.vertSurNuit },
  cocheOubliee: { borderColor: couleurs.vertSurNuit, borderWidth: 2 },
  cocheFausse: { backgroundColor: couleurs.orange, borderColor: couleurs.orange },
  optionTexte: {
    ...typographie.corpsFort,
    fontSize: 15,
    lineHeight: 21,
    color: couleurs.blanc,
    flex: 1,
  },
  optionTexteEteint: { color: couleurs.encre3 },
  explication: {
    ...typographie.petit,
    fontSize: 14,
    lineHeight: 20,
    color: couleurs.encre3,
    paddingLeft: 34,
  },
  plaidoirie: {
    borderRadius: rayons.l,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderLeftWidth: 3,
    borderLeftColor: couleurs.or,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  plaidoirieParle: { backgroundColor: 'rgba(255, 189, 89, 0.14)' },
  plaidoirieTete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reecouter: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  reecouterTexte: { fontFamily: polices.bold, fontSize: 12.5, color: couleurs.or },
  plaidoirieNom: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  plaidoirieTexte: { ...typographie.corps, fontSize: 15, lineHeight: 22, color: couleurs.blanc },
  ordre: { gap: 6 },
  morceauPlace: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: rayons.m,
    backgroundColor: couleurs.vertSurNuitFond,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  morceauNumero: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.vertSurNuit,
    width: 16,
  },
  morceauCorps: { flex: 1, gap: 2 },
  morceauRole: {
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: couleurs.vertSurNuit,
  },
  morceauTexte: { ...typographie.petit, fontSize: 14, lineHeight: 19, color: couleurs.blanc },
  compteErreurs: {
    fontFamily: polices.bold,
    fontSize: 13,
    color: couleurs.encre3,
    textAlign: 'center',
  },
  compteErreursTrop: { color: couleurs.orangeSurNuit },
  encore: { fontFamily: polices.bold, fontSize: 14, color: couleurs.orangeSurNuit },
})
