// Two silent games played with the stage itself: hear the same words said in different tones and
// pick the one that fits, then read a room in 3D (who is lost, who has a question) and tap them.
import { verdictEcouterTon, verdictLireSalle } from '@leq/domaine'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { t, tNombre } from '@/i18n/fr'
import { commandeSalle } from '@/services/ville/scene'
import { prechargerLigne } from '@/services/ville/voix'
import { vibrerErreur, vibrerLeger, vibrerSucces } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

import { Feuille, Replique, Surtitre, Texte, TitreFeuille, type PropsEtape } from './commun'

const attendre = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ── Le ton juste ──────────────────────────────────────────────────────────────────────────

export function EtapeEcouterTon({ etape, ctx, surFin }: PropsEtape<'ecouter_ton'>) {
  const { height } = useWindowDimensions()
  const [manche, setManche] = useState(0)
  const [choix, setChoix] = useState<number[]>([])
  const [pris, setPris] = useState<number | null>(null)
  const [revele, setRevele] = useState(false)
  /** The version being said, by its index. */
  const [joue, setJoue] = useState<number | null>(null)
  const [muet, setMuet] = useState(false)
  const tour = useRef(0)
  const m = etape.manches[manche]!
  const plateau = ctx.plateau

  // Every version is asked for at once, the next round's too: the first one plays while the
  // others arrive.
  useEffect(() => {
    for (const mm of etape.manches.slice(manche, manche + 2))
      for (const v of mm.versions) prechargerLigne(mm.par, mm.phrase, v.ton)
  }, [etape.manches, manche])

  const ecouter = useCallback(
    async (depuis: number, seule: boolean) => {
      const moi = ++tour.current
      plateau.arreter()
      for (let i = depuis; i < m.versions.length; i += 1) {
        if (tour.current !== moi) return
        setJoue(i)
        let ms = 0
        await plateau.dire(m.par, m.phrase, {
          ton: m.versions[i]!.ton,
          surDebut: (x) => {
            ms = x
          },
        })
        if (tour.current !== moi) return
        if (ms === 0) {
          setMuet(true)
          break
        }
        if (seule) break
        await attendre(450)
      }
      if (tour.current === moi) setJoue(null)
    },
    [plateau, m],
  )

  useEffect(() => {
    plateau.agir(m.par, { nom: 'regarder', cible: 'toi' })
    // A beat once the sheet is up, then the versions one after the other.
    const id = setTimeout(() => void ecouter(0, false), 400)
    return () => {
      clearTimeout(id)
      tour.current += 1
      plateau.arreter()
    }
  }, [plateau, ecouter, m.par])

  const prendre = (i: number) => {
    if (revele) return
    vibrerLeger()
    setPris(i)
    void ecouter(i, true)
  }

  const valider = () => {
    if (pris === null) return
    tour.current += 1
    plateau.arreter()
    setJoue(null)
    if (m.versions[pris]?.juste) vibrerSucces()
    else vibrerErreur()
    setRevele(true)
  }

  const continuer = () => {
    const tous = [...choix, pris ?? -1]
    if (manche + 1 < etape.manches.length) {
      setChoix(tous)
      setManche(manche + 1)
      setPris(null)
      setRevele(false)
      return
    }
    const v = verdictEcouterTon(etape, tous)
    surFin({
      mecanique: 'ecouter_ton',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes: [
        {
          texte: tNombre(v.justes, 'ville.ton.juste', 'ville.ton.justes', {
            total: etape.manches.length,
          }),
          ok: v.gagnee,
        },
      ],
      conseil: null,
      resultat: { choix: tous },
    })
  }

  return (
    <Feuille bas={ctx.bas} style={{ maxHeight: Math.round(height * 0.78) }}>
      <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
        {etape.manches.length > 1 ? (
          <Surtitre>{t('ville.scene.etape', { i: manche + 1, n: etape.manches.length })}</Surtitre>
        ) : null}
        <TitreFeuille>{m.question}</TitreFeuille>
        <Replique nom={ctx.nom(m.par)} texte={m.phrase} />
        {!revele ? <Texte faible>{t('ville.ton.ecoute')}</Texte> : null}
        <View key={manche} style={styles.versions}>
          {m.versions.map((v, i) => {
            const etat = !revele
              ? pris === i
                ? 'pris'
                : 'libre'
              : v.juste
                ? 'juste'
                : pris === i
                  ? 'fausse'
                  : 'eteinte'
            return (
              <Pressable
                key={i}
                onPress={() => prendre(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: pris === i }}
                style={({ pressed }) => [
                  styles.version,
                  joue === i && styles.versionJoue,
                  etat === 'pris' && styles.versionPrise,
                  etat === 'juste' && styles.versionJuste,
                  etat === 'fausse' && styles.versionFausse,
                  etat === 'eteinte' && styles.versionEteinte,
                  pressed && !revele && styles.versionPressee,
                ]}
              >
                <View style={styles.versionTete}>
                  <View style={[styles.pastille, joue === i && styles.pastilleJoue]}>
                    <Icone
                      sf={joue === i ? 'speaker.wave.2.fill' : 'play.fill'}
                      material={joue === i ? 'volume-up' : 'play-arrow'}
                      taille={14}
                      couleur={joue === i ? couleurs.bleuNuit : couleurs.or}
                    />
                  </View>
                  <Text style={styles.versionNom}>{t('ville.ton.version', { n: i + 1 })}</Text>
                  {etat === 'juste' || etat === 'pris' || etat === 'fausse' ? (
                    <Icone
                      sf={etat === 'fausse' ? 'xmark' : 'checkmark'}
                      material={etat === 'fausse' ? 'close' : 'check'}
                      taille={16}
                      couleur={
                        etat === 'juste'
                          ? couleurs.vertSurNuit
                          : etat === 'fausse'
                            ? couleurs.orangeSurNuit
                            : couleurs.or
                      }
                    />
                  ) : null}
                </View>
                {revele && (v.juste || pris === i) ? (
                  <Animated.Text entering={FadeIn.duration(220)} style={styles.explication}>
                    {v.explication}
                  </Animated.Text>
                ) : null}
              </Pressable>
            )
          })}
        </View>
        {muet ? (
          <View style={styles.muet}>
            <Text style={styles.muetTexte}>{t('ville.ton.indisponible')}</Text>
            <Bouton
              libelle={t('commun.reessayer')}
              onPress={() => {
                setMuet(false)
                void ecouter(0, false)
              }}
              variante="nuit"
            />
          </View>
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

// ── Lis la salle ──────────────────────────────────────────────────────────────────────────

/** Wrong taps after which the round shows who it was. */
const ESSAIS = 3

export function EtapeLireSalle({ etape, ctx, surFin }: PropsEtape<'lire_salle'>) {
  const [manche, setManche] = useState(0)
  const [trouves, setTrouves] = useState<string[]>([])
  const [erreurs, setErreurs] = useState(0)
  const [rate, setRate] = useState(false)
  const [phase, setPhase] = useState<'cherche' | 'ensuite' | 'revele'>('cherche')
  const [pris, setPris] = useState<number | null>(null)
  const [refus, setRefus] = useState(0)
  const [hauteurFeuille, setHauteurFeuille] = useState(0)
  const reussies = useRef<boolean[]>([])
  const m = etape.manches[manche]!
  const { envoyer, decor, personnages, moi, surToucher, remonter, haut, hauteur } = ctx

  // The round's room: its listeners in their seats, framed together, the house lights up.
  useEffect(() => {
    envoyer(commandeSalle(decor, personnages, moi, m.public))
    envoyer({ type: 'cadrerSur', places: m.public.map((p) => p.place) })
  }, [envoyer, decor, personnages, moi, m.public])

  // The free band above the sheet, so the room is framed where it can be seen.
  useEffect(() => {
    if (hauteurFeuille <= 0) return
    envoyer({ type: 'marges', haut: haut / hauteur, bas: hauteurFeuille / hauteur })
  }, [envoyer, haut, hauteur, hauteurFeuille, manche])

  const finRecherche = useCallback(() => {
    setPhase(m.ensuite ? 'ensuite' : 'revele')
  }, [m.ensuite])

  const surTouche = useRef<(cle: string, place: string) => void>(() => {})
  useEffect(() => {
    surTouche.current = (_cle, place) => {
      if (phase !== 'cherche') return
      if (!m.public.some((p) => p.place === place) || trouves.includes(place)) return
      if (m.cibles.includes(place)) {
        const suite = [...trouves, place]
        setTrouves(suite)
        envoyer({ type: 'marquer', place, etat: 'juste' })
        if (suite.length === m.cibles.length) {
          vibrerSucces()
          setTimeout(finRecherche, 650)
        } else vibrerLeger()
        return
      }
      vibrerErreur()
      envoyer({ type: 'marquer', place, etat: 'faux' })
      setTimeout(() => envoyer({ type: 'marquer', place, etat: null }), 1100)
      setRefus((r) => r + 1)
      const n = erreurs + 1
      setErreurs(n)
      if (n >= ESSAIS) {
        // Enough guessing: the room shows who it was.
        setRate(true)
        for (const c of m.cibles)
          if (!trouves.includes(c)) envoyer({ type: 'marquer', place: c, etat: 'choisi' })
        setTimeout(finRecherche, 900)
      }
    }
  })

  useEffect(() => {
    surToucher((cle, place) => surTouche.current(cle, place))
    return () => {
      surToucher(null)
      remonter()
    }
  }, [surToucher, remonter])

  const choisir = (i: number) => {
    if (phase !== 'ensuite') return
    setPris(i)
    if (m.ensuite?.options[i]?.juste) vibrerSucces()
    else vibrerErreur()
    setPhase('revele')
  }

  const continuer = () => {
    const bonSuite = !m.ensuite || (pris !== null && m.ensuite.options[pris]?.juste === true)
    reussies.current[manche] = !rate && erreurs <= 1 && bonSuite
    if (manche + 1 < etape.manches.length) {
      setManche(manche + 1)
      setTrouves([])
      setErreurs(0)
      setRate(false)
      setPris(null)
      setPhase('cherche')
      return
    }
    const v = verdictLireSalle(etape, reussies.current)
    surFin({
      mecanique: 'lire_salle',
      gagnee: v.gagnee,
      parlee: false,
      moments: [],
      lignes: [
        {
          texte: tNombre(v.reussies, 'ville.salle.lue', 'ville.salle.lues', {
            total: etape.manches.length,
          }),
          ok: v.gagnee,
        },
      ],
      conseil: null,
      resultat: { reussies: reussies.current },
    })
  }

  const option = pris !== null ? m.ensuite?.options[pris] : undefined

  return (
    <View
      style={styles.ancre}
      pointerEvents="box-none"
      onLayout={(e) => setHauteurFeuille(e.nativeEvent.layout.height)}
    >
      <Feuille bas={ctx.bas}>
        <View style={styles.ligneHaut}>
          <Surtitre>
            {etape.manches.length > 1
              ? t('ville.scene.etape', { i: manche + 1, n: etape.manches.length })
              : etape.consigne}
          </Surtitre>
          {phase === 'cherche' ? (
            <Text style={styles.compte}>
              {t('ville.salle.trouves', { n: trouves.length, total: m.cibles.length })}
            </Text>
          ) : null}
        </View>

        {phase === 'cherche' ? (
          <>
            <TitreFeuille>{m.question}</TitreFeuille>
            {refus > 0 ? (
              <Animated.Text
                key={refus}
                entering={FadeIn.duration(120)}
                exiting={FadeOut.duration(200)}
                style={styles.refus}
              >
                {t('ville.salle.pasCelleLa')}
              </Animated.Text>
            ) : (
              <Texte faible>{t('ville.salle.touche')}</Texte>
            )}
          </>
        ) : null}

        {phase === 'ensuite' && m.ensuite ? (
          <Animated.View entering={FadeIn.duration(220)} style={styles.suite}>
            <TitreFeuille>{m.ensuite.question}</TitreFeuille>
            {m.ensuite.options.map((o, i) => (
              <Pressable
                key={i}
                onPress={() => choisir(i)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.option, pressed && styles.optionPressee]}
              >
                <Text style={styles.optionTexte}>{o.texte}</Text>
              </Pressable>
            ))}
          </Animated.View>
        ) : null}

        {phase === 'revele' ? (
          <Animated.View entering={FadeIn.duration(220)} style={styles.suite}>
            {option ? (
              <View
                style={[styles.option, option.juste ? styles.versionJuste : styles.versionFausse]}
              >
                <Text style={styles.optionTexte}>{option.texte}</Text>
                <Text style={styles.explication}>{option.explication}</Text>
              </View>
            ) : null}
            <Text style={styles.lecture}>{m.explication}</Text>
            <Bouton libelle={t('ville.scene.continuer')} onPress={continuer} relief />
          </Animated.View>
        ) : null}
      </Feuille>
    </View>
  )
}

const styles = StyleSheet.create({
  defile: { gap: espaces.s, paddingBottom: espaces.s },
  versions: { gap: espaces.xs },
  version: {
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderColor: couleurs.voile,
    backgroundColor: couleurs.voileClair,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 6,
  },
  versionJoue: { borderColor: couleurs.or },
  versionPrise: { borderColor: couleurs.or, backgroundColor: 'rgba(255, 189, 89, 0.14)' },
  versionJuste: { borderColor: couleurs.vertSurNuit, backgroundColor: couleurs.vertSurNuitFond },
  versionFausse: {
    borderColor: couleurs.orangeSurNuit,
    backgroundColor: couleurs.orangeSurNuitFond,
  },
  versionEteinte: { opacity: 0.5 },
  versionPressee: { backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  versionTete: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pastille: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: couleurs.or,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleJoue: { backgroundColor: couleurs.or },
  versionNom: { fontFamily: polices.extraBold, fontSize: 16, color: couleurs.blanc, flex: 1 },
  explication: { ...typographie.petit, fontSize: 14, lineHeight: 20, color: couleurs.encre3 },
  muet: { gap: espaces.xs },
  muetTexte: { ...typographie.petit, fontSize: 14, lineHeight: 20, color: couleurs.orangeSurNuit },
  ancre: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  ligneHaut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaces.s,
  },
  compte: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    color: couleurs.or,
    fontVariant: ['tabular-nums'],
  },
  refus: { ...typographie.corpsFort, color: couleurs.roseSurNuit },
  suite: { gap: espaces.xs },
  option: {
    borderRadius: rayons.l,
    borderWidth: 1.5,
    borderColor: couleurs.voile,
    backgroundColor: couleurs.voileClair,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  optionPressee: { backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  optionTexte: { ...typographie.corpsFort, fontSize: 15, lineHeight: 21, color: couleurs.blanc },
  lecture: { ...typographie.corps, fontSize: 15, lineHeight: 22, color: couleurs.blanc },
})
