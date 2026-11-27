// Five of the city's silent games (2026-11-05): cut what a speech can do without, answer in a
// few seconds, place the breaths of a text, rebuild a plan from memory, sort ideas into their
// boxes. Each is short, each says at once what was right and why. What a difficulty forgives is
// in @leq/domaine (villeRegles.ts, 2026-11-24), never here.
import {
  bonnesEnPremier,
  decouperPauses,
  secondesCarte,
  secondesMemoire,
  secondesReflexe,
  tolerancePauses,
  verdictCouper,
  verdictMemoire,
  verdictPauses,
  verdictReflexe,
  verdictTri,
  type EtapeDe,
} from '@leq/domaine'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import Animated, {
  FadeIn,
  FadeInDown,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t, tNombre, type CleTexte } from '@/i18n/fr'
import { nombreEntier } from '@/services/nombres'
import { vibrerErreur, vibrerLeger, vibrerSucces } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

import {
  Feuille,
  Jauge,
  melanger,
  Objectif,
  Objectifs,
  Surtitre,
  Texte,
  TitreFeuille,
  useCadrageDistribution,
  type LigneBilan,
  type PropsEtape,
} from './commun'

function useGraine(): number {
  const [graine] = useState(() => 1 + Math.floor(Math.random() * 10_000))
  return graine
}

function Secousse({ declencheur, children }: { declencheur: number; children: React.ReactNode }) {
  const x = useSharedValue(0)
  useEffect(() => {
    if (declencheur === 0) return
    x.set(
      withSequence(
        withTiming(-7, { duration: 45 }),
        withTiming(7, { duration: 60 }),
        withTiming(-4, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      ),
    )
  }, [declencheur, x])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
  return <Animated.View style={style}>{children}</Animated.View>
}

// ── Va à l'essentiel ──────────────────────────────────────────────────────────────────────

/**
 * Each piece that mattered, after the cut: every superfluous one, removed or left, with why it
 * could go; every needed one removed, said to be kept. Shown at the reveal and on the result.
 */
export function lignesCouper(
  passages: EtapeDe<'couper'>['passages'],
  retires: readonly (readonly number[])[],
): LigneBilan[] {
  return passages.flatMap((passage, i) =>
    passage.segments.flatMap((seg, k): LigneBilan[] => {
      const retire = (retires[i] ?? []).includes(k)
      const texte = t('ville.couper.morceau', { texte: seg.texte })
      if (seg.superflu)
        return [{ texte, ok: retire, ...(seg.pourquoi ? { detail: seg.pourquoi } : {}) }]
      return retire ? [{ texte, ok: false, detail: t('ville.couper.aGarder') }] : []
    }),
  )
}

type EtatSegment = 'libre' | 'retire' | 'bienRetire' | 'oublie' | 'malRetire' | 'garde'

export function EtapeCouper({ etape, ctx, surFin }: PropsEtape<'couper'>) {
  useCadrageDistribution(ctx)
  const { height } = useWindowDimensions()
  const [passage, setPassage] = useState(0)
  const [retires, setRetires] = useState<number[][]>(() => etape.passages.map(() => []))
  const [revele, setRevele] = useState(false)
  const p = etape.passages[passage]!
  const mesRetires = retires[passage] ?? []
  const aCouper = p.segments.filter((s) => s.superflu).length

  const basculer = (k: number) => {
    if (revele) return
    vibrerLeger()
    setRetires((r) =>
      r.map((liste, i) =>
        i !== passage ? liste : liste.includes(k) ? liste.filter((x) => x !== k) : [...liste, k],
      ),
    )
  }

  const valider = () => {
    const v = verdictCouper({ ...etape, passages: [p] }, ctx.rang, [mesRetires])
    if (v.erreurs === 0) vibrerSucces()
    else vibrerErreur()
    setRevele(true)
  }

  const continuer = () => {
    if (passage + 1 < etape.passages.length) {
      setPassage(passage + 1)
      setRevele(false)
      return
    }
    const v = verdictCouper(etape, ctx.rang, retires)
    const lignes: LigneBilan[] = [
      {
        texte: tNombre(v.superflusRetires, 'ville.couper.retire', 'ville.couper.retires', {
          total: v.superflusTotal,
        }),
        ok: v.gagnee,
      },
      ...lignesCouper(etape.passages, retires),
    ]
    surFin({
      mecanique: 'couper',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes,
      conseil: null,
      resultat: { retires, erreurs: v.erreurs },
    })
  }

  const etatDe = (superflu: boolean, retire: boolean): EtatSegment =>
    !revele
      ? retire
        ? 'retire'
        : 'libre'
      : superflu
        ? retire
          ? 'bienRetire'
          : 'oublie'
        : retire
          ? 'malRetire'
          : 'garde'

  return (
    <Feuille bas={ctx.bas} style={{ maxHeight: Math.round(height * 0.76) }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        {etape.passages.length > 1 ? (
          <Surtitre>
            {t('ville.scene.etape', { i: passage + 1, n: etape.passages.length })}
          </Surtitre>
        ) : null}
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        {/* Facile and Moyen say how many pieces there are to find. */}
        {!revele && ctx.rang <= 2 ? (
          <Texte faible>
            {aCouper === 1
              ? t('ville.couper.aCouperUn')
              : t('ville.couper.aCouper', { n: aCouper })}
          </Texte>
        ) : null}
        {/* One card per piece, in the order of the speech: the person sees what one tap cuts
            before tapping, and the whole card is the target (Rebecca, 2026-11-13: « je ne sais
            pas si ça barre la phrase ou la moitié de la phrase »; Roch, 2026-11-27: two shades
            inside one paragraph did not read as buttons). While the person cuts, the pieces sit
            side by side and wrap like the text, so the message still reads as one; at the reveal
            they stand one per line, each saying what it was and why a piece could go. */}
        <Animated.View
          key={`${passage}-${revele ? 'revele' : 'coupe'}`}
          entering={FadeInDown.duration(220)}
          style={revele ? styles.morceaux : styles.morceauxFlux}
        >
          {p.segments.map((seg, k) => {
            const etat = etatDe(seg.superflu, mesRetires.includes(k))
            const verdict = VERDICT_SEGMENT[etat]
            // « À garder » says it all for a needed piece; a piece to cut says why it could go.
            const raison =
              etat === 'bienRetire' || etat === 'oublie' ? (seg.pourquoi ?? null) : null
            return (
              <Pressable
                key={k}
                testID={`segment-${k}`}
                onPress={() => basculer(k)}
                disabled={revele}
                accessibilityRole="button"
                accessibilityState={{ selected: mesRetires.includes(k), disabled: revele }}
                accessibilityLabel={verdict ? `${seg.texte}, ${t(verdict.libelle)}` : seg.texte}
                style={({ pressed }) => [
                  styles.morceau,
                  revele ? null : styles.morceauFlux,
                  STYLE_MORCEAU[etat],
                  pressed && !revele ? styles.morceauPresse : null,
                ]}
              >
                <Text
                  style={[
                    styles.morceauTexte,
                    revele ? styles.morceauTexteLigne : null,
                    STYLE_MORCEAU_TEXTE[etat],
                  ]}
                >
                  {seg.texte}
                </Text>
                {verdict ? (
                  <Text style={[styles.morceauVerdict, { color: verdict.couleur }]}>
                    {t(verdict.libelle)}
                  </Text>
                ) : null}
                {raison ? <Text style={styles.morceauRaison}>{raison}</Text> : null}
              </Pressable>
            )
          })}
        </Animated.View>
        {revele ? (
          <Animated.View entering={FadeIn.duration(240)}>
            <Text style={styles.explication}>{p.explication}</Text>
          </Animated.View>
        ) : null}
      </ScrollView>
      {revele ? (
        <Bouton libelle={t('ville.scene.continuer')} onPress={continuer} relief />
      ) : (
        <Bouton
          libelle={mesRetires.length === 0 ? t('ville.couper.aToucher') : t('ville.scene.valider')}
          onPress={valider}
          desactive={mesRetires.length === 0}
          relief
        />
      )}
    </Feuille>
  )
}

// ── Du tac au tac ─────────────────────────────────────────────────────────────────────────

export function EtapeReflexe({ etape, ctx, surFin }: PropsEtape<'reflexe'>) {
  useCadrageDistribution(ctx)
  const minuteries = useMinuteries()
  const graine = useGraine()
  const [phase, setPhase] = useState<'brief' | 'jeu' | 'retour'>('brief')
  const [carte, setCarte] = useState(0)
  // Each card has the time to read it (`secondesCarte`), shortened by the difficulty.
  const secondes = secondesCarte(etape, carte, ctx.rang)
  const [reste, setReste] = useState(secondes)
  const [serie, setSerie] = useState(0)
  const [dernier, setDernier] = useState<boolean | null>(null)
  const reponses = useRef<(boolean | null)[]>([])
  const debut = useRef(0)
  const c = etape.cartes[carte]
  // The right answer sits first or second at random, card by card, the same for the whole play.
  const ordres = useMemo(
    () =>
      bonnesEnPremier(graine, etape.cartes.length).map((premiere) =>
        premiere ? (['bonne', 'mauvaise'] as const) : (['mauvaise', 'bonne'] as const),
      ),
    [etape.cartes.length, graine],
  )
  const bornes = secondesReflexe(etape, ctx.rang)

  const terminer = (liste: (boolean | null)[]) => {
    const v = verdictReflexe(etape, liste)
    const lignes: LigneBilan[] = [
      {
        texte: tNombre(v.justes, 'ville.reflexe.juste', 'ville.reflexe.justes', {
          total: etape.cartes.length,
        }),
        ok: v.gagnee,
      },
    ]
    if (v.ratees > 0)
      lignes.push({
        texte:
          v.ratees === 1 ? t('ville.reflexe.uneRatee') : t('ville.reflexe.ratees', { n: v.ratees }),
        ok: false,
      })
    surFin({
      mecanique: 'reflexe',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes,
      conseil: null,
      resultat: { reponses: liste },
    })
  }

  const suivante = () => {
    if (carte + 1 >= etape.cartes.length) {
      terminer(reponses.current)
      return
    }
    setCarte(carte + 1)
    setReste(secondesCarte(etape, carte + 1, ctx.rang))
    setPhase('jeu')
  }

  const repondre = (juste: boolean | null) => {
    if (phase !== 'jeu') return
    reponses.current[carte] = juste
    setDernier(juste)
    setSerie((x) => (juste ? x + 1 : 0))
    if (juste) vibrerSucces()
    else vibrerErreur()
    setPhase('retour')
    // A right answer moves on fast; after a wrong one or a card run out, why stays on screen
    // until the person moves on.
    if (juste) minuteries.apres(700, suivante)
  }
  const repondreRef = useRef(repondre)
  useEffect(() => {
    repondreRef.current = repondre
  })

  // The countdown of the card on screen.
  useEffect(() => {
    if (phase !== 'jeu') return
    debut.current = Date.now()
    const annuler = minuteries.chaque(100, () => {
      const r = Math.max(0, secondes - (Date.now() - debut.current) / 1000)
      setReste(r)
      if (r <= 0) {
        annuler()
        repondreRef.current(null)
      }
    })
    return annuler
  }, [phase, carte, secondes, minuteries])

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Objectifs>
          <Objectif genre="temps">
            {Math.round(bornes.min) === Math.round(bornes.max)
              ? t('ville.reflexe.temps', { n: nombreEntier(Math.round(bornes.max)) })
              : t('ville.reflexe.tempsEntre', {
                  min: nombreEntier(Math.round(bornes.min)),
                  max: nombreEntier(Math.round(bornes.max)),
                })}
          </Objectif>
          <Objectif genre="cible">
            {tNombre(
              Math.min(etape.minimum, etape.cartes.length),
              'ville.reflexe.juste',
              'ville.reflexe.justes',
              { total: etape.cartes.length },
            )}
          </Objectif>
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => setPhase('jeu')} relief />
      </Feuille>
    )
  }
  if (!c) return null
  const ordre = ordres[carte]!
  return (
    <Feuille bas={ctx.bas}>
      <View style={styles.ligneHaut}>
        <Surtitre>{t('ville.scene.etape', { i: carte + 1, n: etape.cartes.length })}</Surtitre>
        {serie >= 2 ? (
          <Animated.Text key={serie} entering={ZoomIn.springify()} style={styles.serie}>
            {t('ville.reflexe.serie', { n: serie })}
          </Animated.Text>
        ) : null}
      </View>
      <Jauge
        valeur={reste / secondes}
        couleur={reste < secondes * 0.3 ? couleurs.roseSurNuit : couleurs.or}
      />
      <Animated.View key={carte} entering={FadeInDown.duration(160)} style={styles.carteReflexe}>
        <Text style={styles.situation}>{c.situation}</Text>
      </Animated.View>
      <View style={styles.reponses}>
        {ordre.map((genre) => {
          const juste = genre === 'bonne'
          const texte = juste ? c.bonne : c.mauvaise
          const etat =
            phase !== 'retour'
              ? 'libre'
              : juste
                ? 'juste'
                : dernier === false
                  ? 'fausse'
                  : 'eteinte'
          return (
            <Pressable
              key={genre}
              onPress={() => repondre(juste)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.reponse,
                etat === 'juste' && styles.reponseJuste,
                etat === 'fausse' && styles.reponseFausse,
                etat === 'eteinte' && styles.reponseEteinte,
                pressed && phase === 'jeu' && styles.reponsePressee,
              ]}
            >
              <Text style={styles.reponseTexte}>{texte}</Text>
            </Pressable>
          )
        })}
      </View>
      {phase === 'retour' && dernier !== true ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.reveal}>
          {dernier === null ? (
            <Text style={styles.tropTard}>{t('ville.reflexe.tropTard')}</Text>
          ) : null}
          <Text style={styles.explication}>{c.pourquoi}</Text>
          <Bouton libelle={t('ville.scene.continuer')} onPress={suivante} relief />
        </Animated.View>
      ) : null}
    </Feuille>
  )
}

// ── Place les pauses ──────────────────────────────────────────────────────────────────────

export function EtapePauses({ etape, ctx, surFin }: PropsEtape<'pauses'>) {
  useCadrageDistribution(ctx)
  const { height } = useWindowDimensions()
  const { mots, marques } = useMemo(() => decouperPauses(etape.texte), [etape.texte])
  const tolerance = tolerancePauses(etape, ctx.rang)
  const [posees, setPosees] = useState<number[]>([])
  const [revele, setRevele] = useState(false)

  const basculer = (i: number) => {
    if (revele || i >= mots.length - 1) return
    vibrerLeger()
    setPosees((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))
  }

  const valider = () => {
    const v = verdictPauses(etape, ctx.rang, posees)
    if (v.gagnee) vibrerSucces()
    else vibrerErreur()
    setRevele(true)
  }

  const continuer = () => {
    const v = verdictPauses(etape, ctx.rang, posees)
    const lignes: LigneBilan[] = [
      {
        texte: tNombre(v.trouvees, 'ville.pauses.trouvee', 'ville.pauses.trouvees', {
          total: v.attendues,
        }),
        ok: v.gagnee,
      },
    ]
    if (v.enTrop > 0)
      lignes.push({
        texte:
          v.enTrop === 1 ? t('ville.pauses.uneEnTrop') : t('ville.pauses.enTrop', { n: v.enTrop }),
        ok: false,
      })
    surFin({
      mecanique: 'pauses',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes,
      conseil: null,
      resultat: { posees, ...v },
    })
  }

  return (
    <Feuille bas={ctx.bas} style={{ maxHeight: Math.round(height * 0.76) }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Text style={styles.passageTexte}>
          {mots.map((mot, i) => {
            const posee = posees.includes(i)
            const attendue = marques.includes(i)
            const proche = (liste: readonly number[]) =>
              liste.some((m) => Math.abs(m - i) <= tolerance)
            const etat = !revele
              ? posee
                ? 'posee'
                : 'libre'
              : posee
                ? proche(marques)
                  ? 'juste'
                  : 'fausse'
                : attendue && !proche(posees)
                  ? 'manquee'
                  : 'libre'
            return (
              <Text key={i} onPress={() => basculer(i)} suppressHighlighting>
                <Text style={styles.motPause}>{mot}</Text>
                {etat !== 'libre' ? (
                  <Text
                    style={[
                      styles.barre,
                      etat === 'juste' && styles.barreJuste,
                      etat === 'fausse' && styles.barreFausse,
                      etat === 'manquee' && styles.barreManquee,
                    ]}
                  >
                    {'  |  '}
                  </Text>
                ) : (
                  ' '
                )}
              </Text>
            )
          })}
        </Text>
        {revele ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.legende}>
            <Legende couleur={couleurs.vertSurNuit} texte={t('ville.pauses.bienPlacee')} />
            <Legende couleur={couleurs.orangeSurNuit} texte={t('ville.pauses.oubliee')} />
            <Legende couleur={couleurs.roseSurNuit} texte={t('ville.pauses.enTropCourt')} />
          </Animated.View>
        ) : null}
      </ScrollView>
      {revele ? (
        <Bouton libelle={t('ville.scene.continuer')} onPress={continuer} relief />
      ) : (
        <Bouton
          libelle={posees.length === 0 ? t('ville.pauses.aToucher') : t('ville.scene.valider')}
          onPress={valider}
          desactive={posees.length === 0}
          relief
        />
      )}
    </Feuille>
  )
}

function Legende({ couleur, texte }: { couleur: string; texte: string }) {
  return (
    <View style={styles.legendeElement}>
      <View style={[styles.legendePastille, { backgroundColor: couleur }]} />
      <Text style={styles.legendeTexte}>{texte}</Text>
    </View>
  )
}

// ── Sans notes ────────────────────────────────────────────────────────────────────────────

export function EtapeMemoire({ etape, ctx, surFin }: PropsEtape<'memoire'>) {
  useCadrageDistribution(ctx)
  const minuteries = useMinuteries()
  const { height } = useWindowDimensions()
  const graine = useGraine()
  const secondes = secondesMemoire(etape, ctx.rang)
  const [phase, setPhase] = useState<'brief' | 'lecture' | 'rappel'>('brief')
  const [reste, setReste] = useState(secondes)
  const [places, setPlaces] = useState<number[]>([])
  const [erreurs, setErreurs] = useState(0)
  const [refus, setRefus] = useState({ cle: -1, n: 0 })
  // The points by index, then the decoys after them.
  const cartes = useMemo(
    () =>
      melanger([...etape.points.map((_, i) => i), ...etape.leurres.map((_, i) => 100 + i)], graine),
    [etape.points, etape.leurres, graine],
  )
  const texteDe = (k: number) => (k >= 100 ? etape.leurres[k - 100]! : etape.points[k]!)

  useEffect(() => {
    if (phase !== 'lecture') return
    const debut = Date.now()
    const annuler = minuteries.chaque(100, () => {
      const r = Math.max(0, secondes - (Date.now() - debut) / 1000)
      setReste(r)
      if (r <= 0) {
        annuler()
        setPhase('rappel')
      }
    })
    return annuler
  }, [phase, secondes, minuteries])

  const toucher = (k: number) => {
    if (places.includes(k)) return
    if (k === places.length) {
      vibrerLeger()
      const suite = [...places, k]
      setPlaces(suite)
      if (suite.length === etape.points.length) {
        vibrerSucces()
        minuteries.apres(700, () => {
          const v = verdictMemoire(ctx.rang, erreurs)
          surFin({
            mecanique: 'memoire',
            gagnee: v.gagnee,
            parlee: false,
            moments: [],
            lignes: [
              {
                texte:
                  erreurs === 0
                    ? t('ville.ordonner.aucuneErreur')
                    : erreurs === 1
                      ? t('ville.ordonner.uneErreur')
                      : t('ville.ordonner.erreurs', { n: erreurs }),
                ok: v.gagnee,
              },
            ],
            conseil: null,
            resultat: { erreurs },
          })
        })
      }
    } else {
      vibrerErreur()
      setErreurs((e) => e + 1)
      setRefus((r) => ({ cle: k, n: r.n + 1 }))
    }
  }

  if (phase === 'brief') {
    return (
      <Feuille bas={ctx.bas}>
        <TitreFeuille>{etape.consigne}</TitreFeuille>
        <Objectifs>
          <Objectif genre="temps">
            {t('ville.memoire.temps', { n: nombreEntier(secondes) })}
          </Objectif>
          <Objectif genre="cible">
            {t('ville.memoire.points', { n: etape.points.length, intrus: etape.leurres.length })}
          </Objectif>
        </Objectifs>
        <Bouton libelle={t('ville.scene.jeCommence')} onPress={() => setPhase('lecture')} relief />
      </Feuille>
    )
  }

  if (phase === 'lecture') {
    return (
      <Feuille bas={ctx.bas} style={{ maxHeight: Math.round(height * 0.76) }}>
        <View style={styles.ligneHaut}>
          <Surtitre>{etape.titre_plan}</Surtitre>
          <Text style={styles.chrono}>{`${Math.ceil(reste)} s`}</Text>
        </View>
        <Jauge valeur={reste / secondes} />
        <View style={styles.options}>
          {etape.points.map((p, i) => (
            <View key={i} style={styles.point}>
              <Text style={styles.pointNumero}>{i + 1}</Text>
              <Text style={styles.pointTexte}>{p}</Text>
            </View>
          ))}
        </View>
        <Bouton libelle={t('commun.pret')} onPress={() => setPhase('rappel')} variante="nuit" />
      </Feuille>
    )
  }

  return (
    <Feuille bas={ctx.bas} style={{ maxHeight: Math.round(height * 0.8) }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        <Surtitre>{etape.titre_plan}</Surtitre>
        <Texte faible>{t('ville.memoire.rappel')}</Texte>
        {places.length > 0 ? (
          <View style={styles.ordre}>
            {places.map((k, rang) => (
              <Animated.View
                key={k}
                entering={FadeInDown.duration(200)}
                layout={LinearTransition}
                style={styles.placeOk}
              >
                <Text style={styles.placeNumero}>{rang + 1}</Text>
                <Text style={styles.placeTexte}>{texteDe(k)}</Text>
              </Animated.View>
            ))}
          </View>
        ) : null}
        <View style={styles.options}>
          {cartes
            .filter((k) => !places.includes(k))
            .map((k) => (
              <Secousse key={k} declencheur={refus.cle === k ? refus.n : 0}>
                <Pressable
                  onPress={() => toucher(k)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.option, pressed && styles.optionPressee]}
                >
                  <Text style={styles.optionTexte}>{texteDe(k)}</Text>
                </Pressable>
              </Secousse>
            ))}
        </View>
      </ScrollView>
    </Feuille>
  )
}

// ── Trie les idées ────────────────────────────────────────────────────────────────────────

export function EtapeTri({ etape, ctx, surFin }: PropsEtape<'tri'>) {
  useCadrageDistribution(ctx)
  const minuteries = useMinuteries()
  const graine = useGraine()
  const ordre = useMemo(
    () =>
      melanger(
        etape.elements.map((_, i) => i),
        graine,
      ),
    [etape.elements, graine],
  )
  const [n, setN] = useState(0)
  const [erreurs, setErreurs] = useState(0)
  const [retour, setRetour] = useState<{ juste: boolean; choisie: string } | null>(null)
  const element = etape.elements[ordre[n] ?? 0]!

  const suivant = (erreursApres: number) => {
    setRetour(null)
    if (n + 1 < ordre.length) {
      setN(n + 1)
      return
    }
    const v = verdictTri(etape, ctx.rang, erreursApres)
    surFin({
      mecanique: 'tri',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes: [
        {
          texte:
            erreursApres === 0
              ? t('ville.ordonner.aucuneErreur')
              : erreursApres === 1
                ? t('ville.ordonner.uneErreur')
                : t('ville.ordonner.erreurs', { n: erreursApres }),
          ok: v.gagnee,
        },
      ],
      conseil: null,
      resultat: { erreurs: erreursApres },
    })
  }

  const choisir = (categorie: string) => {
    if (retour) return
    const juste = categorie === element.categorie
    if (juste) {
      vibrerLeger()
      setRetour({ juste: true, choisie: categorie })
      minuteries.apres(550, () => suivant(erreurs))
    } else {
      vibrerErreur()
      setErreurs((e) => e + 1)
      setRetour({ juste: false, choisie: categorie })
    }
  }

  const nomDe = (cle: string) => etape.categories.find((c) => c.cle === cle)?.nom ?? cle

  return (
    <Feuille bas={ctx.bas}>
      <View style={styles.ligneHaut}>
        <Surtitre>{t('ville.tri.progression', { i: n + 1, n: ordre.length })}</Surtitre>
      </View>
      <Texte faible>{etape.consigne}</Texte>
      <Animated.View key={n} entering={FadeInDown.duration(180)} style={styles.carteTri}>
        <Text style={styles.situation}>{element.texte}</Text>
      </Animated.View>
      <View style={styles.categories}>
        {etape.categories.map((c) => {
          const etat = !retour
            ? 'libre'
            : c.cle === element.categorie
              ? 'juste'
              : c.cle === retour.choisie
                ? 'fausse'
                : 'eteinte'
          return (
            <Pressable
              key={c.cle}
              onPress={() => choisir(c.cle)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.categorie,
                etat === 'juste' && styles.reponseJuste,
                etat === 'fausse' && styles.reponseFausse,
                etat === 'eteinte' && styles.reponseEteinte,
                pressed && !retour && styles.reponsePressee,
              ]}
            >
              <Text style={styles.categorieTexte}>{c.nom}</Text>
            </Pressable>
          )
        })}
      </View>
      {retour && !retour.juste ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.reveal}>
          <Text style={styles.explication}>
            {element.explication ?? `${nomDe(element.categorie)}.`}
          </Text>
          <Bouton libelle={t('ville.scene.continuer')} onPress={() => suivant(erreurs)} relief />
        </Animated.View>
      ) : null}
    </Feuille>
  )
}

/** A piece of a passage to cut, by its state: a card to tap, then the card read. */
const STYLE_MORCEAU = StyleSheet.create<Record<EtatSegment, ViewStyle>>({
  libre: {},
  retire: { borderColor: couleurs.voile, backgroundColor: 'transparent' },
  bienRetire: { borderColor: couleurs.vertSurNuit, backgroundColor: couleurs.vertSurNuitFond },
  oublie: { borderColor: couleurs.orangeSurNuit, backgroundColor: couleurs.orangeSurNuitFond },
  malRetire: { borderColor: couleurs.roseSurNuit, backgroundColor: couleurs.roseSurNuitFond },
  garde: { borderColor: 'transparent' },
})

const STYLE_MORCEAU_TEXTE = StyleSheet.create<Record<EtatSegment, TextStyle>>({
  libre: {},
  retire: { color: couleurs.encre2, textDecorationLine: 'line-through' },
  bienRetire: { textDecorationLine: 'line-through' },
  oublie: {},
  malRetire: { textDecorationLine: 'line-through' },
  garde: { color: couleurs.encre3 },
})

/** What a card says at the reveal, when it mattered. */
const VERDICT_SEGMENT: Record<EtatSegment, { libelle: CleTexte; couleur: string } | null> = {
  libre: null,
  retire: null,
  bienRetire: { libelle: 'ville.couper.bienCoupe', couleur: couleurs.vertSurNuit },
  oublie: { libelle: 'ville.couper.oublie', couleur: couleurs.orangeSurNuit },
  malRetire: { libelle: 'ville.couper.malCoupe', couleur: couleurs.roseSurNuit },
  garde: null,
}

const styles = StyleSheet.create({
  defile: { gap: espaces.s, paddingBottom: espaces.s },
  ligneHaut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  passageTexte: {
    fontFamily: polices.semiBold,
    fontSize: 18,
    lineHeight: 30,
    color: couleurs.blanc,
  },
  morceaux: { gap: espaces.xs },
  morceauxFlux: { flexDirection: 'row', flexWrap: 'wrap', gap: espaces.xs },
  morceau: {
    minHeight: 48,
    justifyContent: 'center',
    gap: 6,
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderColor: couleurs.voileFort,
    backgroundColor: couleurs.voileClair,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  morceauFlux: {
    maxWidth: '100%',
    minHeight: 44,
    borderRadius: rayons.m,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  morceauPresse: { backgroundColor: couleurs.voile },
  morceauTexte: {
    fontFamily: polices.semiBold,
    fontSize: 16.5,
    lineHeight: 23,
    color: couleurs.blanc,
  },
  morceauTexteLigne: { alignSelf: 'stretch' },
  morceauVerdict: { fontFamily: polices.extraBold, fontSize: 13, letterSpacing: 0.3 },
  morceauRaison: { ...typographie.petit, fontSize: 14, lineHeight: 20, color: couleurs.encre3 },
  reveal: { gap: 6 },
  explication: { ...typographie.petit, fontSize: 14, lineHeight: 20, color: couleurs.encre3 },
  tropTard: { fontFamily: polices.extraBold, fontSize: 14, color: couleurs.orangeSurNuit },
  serie: { fontFamily: polices.extraBold, fontSize: 13, color: couleurs.or },
  carteReflexe: {
    borderRadius: rayons.xl,
    backgroundColor: couleurs.blanc,
    padding: espaces.m,
    minHeight: 96,
    justifyContent: 'center',
  },
  situation: { fontFamily: polices.bold, fontSize: 18, lineHeight: 25, color: couleurs.bleuNuit },
  reponses: { gap: espaces.xs },
  reponse: {
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  reponsePressee: { backgroundColor: 'rgba(255, 189, 89, 0.18)', borderColor: couleurs.or },
  reponseJuste: { borderColor: couleurs.vertSurNuit, backgroundColor: couleurs.vertSurNuitFond },
  reponseFausse: {
    borderColor: couleurs.orangeSurNuit,
    backgroundColor: couleurs.orangeSurNuitFond,
  },
  reponseEteinte: { opacity: 0.45 },
  reponseTexte: { ...typographie.corpsFort, fontSize: 15.5, lineHeight: 21, color: couleurs.blanc },
  motPause: { color: couleurs.blanc },
  barre: { fontFamily: polices.extraBold, color: couleurs.or },
  barreJuste: { color: couleurs.vertSurNuit },
  barreFausse: { color: couleurs.roseSurNuit },
  barreManquee: { color: couleurs.orangeSurNuit },
  legende: { flexDirection: 'row', flexWrap: 'wrap', gap: espaces.m, paddingTop: espaces.xs },
  legendeElement: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendePastille: { width: 10, height: 10, borderRadius: 5 },
  legendeTexte: { fontFamily: polices.bold, fontSize: 13, color: couleurs.encre3 },
  chrono: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    color: couleurs.blanc,
    fontVariant: ['tabular-nums'],
  },
  options: { gap: espaces.xs },
  option: {
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionPressee: { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  optionTexte: { ...typographie.corpsFort, fontSize: 15, lineHeight: 21, color: couleurs.blanc },
  point: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: rayons.m,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pointNumero: { fontFamily: polices.extraBold, fontSize: 16, color: couleurs.or, width: 18 },
  pointTexte: {
    ...typographie.corpsFort,
    fontSize: 15,
    lineHeight: 21,
    color: couleurs.blanc,
    flex: 1,
  },
  ordre: { gap: 6 },
  placeOk: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: rayons.m,
    backgroundColor: couleurs.vertSurNuitFond,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  placeNumero: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.vertSurNuit,
    width: 16,
  },
  placeTexte: {
    ...typographie.petit,
    fontSize: 14,
    lineHeight: 19,
    color: couleurs.blanc,
    flex: 1,
  },
  carteTri: {
    borderRadius: rayons.xl,
    backgroundColor: couleurs.blanc,
    padding: espaces.m,
    minHeight: 88,
    justifyContent: 'center',
  },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: espaces.xs },
  categorie: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 189, 89, 0.5)',
    backgroundColor: 'rgba(255, 189, 89, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  categorieTexte: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.blanc,
    textAlign: 'center',
  },
})
