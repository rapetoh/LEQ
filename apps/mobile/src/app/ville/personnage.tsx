// The person's character in the city: skin, hair, clothes, glasses, beard, and the agreement of
// their titles (Avocate or Avocat). The figure on the plinth changes with each tap; the first
// time, saving opens the city.
import type { ApparenceVille } from '@leq/domaine'
import type { Commande, Evenement } from '@leq/ville/protocole'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { PageVille, type PageVilleRef } from '@/components/ville/PageVille'
import { useEcranDevant } from '@/hooks/useEcranDevant'
import { t } from '@/i18n/fr'
import { useSession } from '@/services/supabase'
import { enregistrerPersonnage, useMonPersonnage } from '@/services/ville/donnees'
import { APPARENCE_PAR_DEFAUT, lumiereDe, versApparence } from '@/services/ville/scene'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

const PEAUX = ['#f6d3b8', '#e9b48f', '#c98b62', '#a0643f', '#7a4528', '#5a321d']
const CHEVEUX = ['#231c1a', '#4a2f22', '#7a5034', '#b5562b', '#d9ab62', '#a7a2a0']
const STYLES = [
  'court',
  'plaque',
  'afro',
  'chignon',
  'long',
  'tresses',
  'queue',
  'couronne',
  'chauve',
] as const
const TENUES = ['pull', 'chemise', 'tailleur'] as const
const HAUTS = [
  '#FFBD59',
  '#FF5E01',
  '#114DA8',
  '#2f6b55',
  '#7fb3e8',
  '#8a4a9e',
  '#f4efe6',
  '#33415c',
]
const LUNETTES = '#2b2b33'
const BAS = '#26334f'

export default function EcranPersonnage() {
  const theme = useTheme()
  const moi = useMonPersonnage()
  // The saved character is read before the editor opens, so it starts from it.
  if (moi.isPending) return <View style={[styles.ecran, { backgroundColor: theme.fond }]} />
  return (
    <Editeur initiale={moi.data?.personnage ?? null} accordInitial={moi.data?.accord ?? null} />
  )
}

function Editeur({
  initiale,
  accordInitial,
}: {
  initiale: ApparenceVille | null
  accordInitial: 'il' | 'elle' | null
}) {
  const theme = useTheme()
  const router = useRouter()
  const devant = useEcranDevant()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const client = useQueryClient()
  const { session } = useSession()
  const page = useRef<PageVilleRef>(null)

  const premiere = initiale === null
  const [apparence, setApparence] = useState<ApparenceVille>(initiale ?? APPARENCE_PAR_DEFAUT)
  const [accord, setAccord] = useState<'il' | 'elle' | null>(accordInitial)
  const [pret, setPret] = useState(false)
  /** The portrait's first images are drawn: the veil lifts and the figure fades in. */
  const [visible, setVisible] = useState(false)
  const [envoi, setEnvoi] = useState<'repos' | 'en_cours' | 'echec'>('repos')

  const envoyer = useCallback((c: Commande) => page.current?.envoyer(c), [])

  // The portrait is built in the person's saved look, framed for the window it has, before its
  // first image: nothing changes under their eyes.
  useEffect(() => {
    envoyer({
      type: 'decor',
      decor: 'portrait',
      acteurs: [
        {
          cle: 'toi',
          place: 'modele',
          apparence: versApparence(initiale ?? APPARENCE_PAR_DEFAUT),
        },
      ],
      moment: lumiereDe(12),
      vue: 'face',
    })
    // The portrait's window has only the back button above it and nothing over its bottom.
    envoyer({ type: 'marges', haut: 0.14, bas: 0.06 })
  }, [envoyer, initiale])

  useEffect(() => {
    if (pret) envoyer({ type: 'apparence', cle: 'toi', apparence: versApparence(apparence) })
  }, [apparence, pret, envoyer])

  const surEvenement = useCallback((e: Evenement) => {
    if (e.type === 'decorPret') setPret(true)
    if (e.type === 'visible') setVisible(true)
    if (e.type === 'pret') setVisible(false)
  }, [])

  const changer = (f: (a: ApparenceVille) => ApparenceVille) => setApparence((a) => f(a))

  const enregistrer = async () => {
    const uid = session?.user.id
    if (!uid || !accord) return
    setEnvoi('en_cours')
    try {
      await enregistrerPersonnage(uid, apparence, accord)
      await client.invalidateQueries({ queryKey: ['ville', 'moi'] })
      setEnvoi('repos')
      if (devant()) router.back()
    } catch {
      setEnvoi('echec')
    }
  }

  const hauteurScene = Math.round(height * 0.42)

  return (
    <View style={[styles.ecran, { backgroundColor: theme.fond }]}>
      <PageVille
        ref={page}
        onEvenement={surEvenement}
        interactif={false}
        fond={couleurs.fondPortrait}
        style={{ height: hauteurScene + insets.top }}
      />
      {!visible ? (
        <Animated.View
          exiting={FadeOut.duration(350)}
          pointerEvents="none"
          style={[styles.voile, { height: hauteurScene + insets.top }]}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('commun.retour')}
        onPress={() => router.back()}
        hitSlop={8}
        style={[styles.retour, { top: insets.top + espaces.xs }]}
      >
        <Icone sf="chevron.left" material="arrow-back" taille={18} couleur={couleurs.bleuNuit} />
      </Pressable>

      <View style={[styles.panneau, { backgroundColor: theme.fond }]}>
        <ScrollView contentContainerStyle={styles.defile} showsVerticalScrollIndicator={false}>
          <Text style={[styles.titre, { color: theme.texte }]}>{t('ville.personnage.titre')}</Text>

          <Section titre={t('ville.personnage.titres')}>
            <View style={styles.accords}>
              {(['elle', 'il'] as const).map((x) => (
                <Pressable
                  key={x}
                  onPress={() => setAccord(x)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: accord === x }}
                  style={[
                    styles.accord,
                    {
                      borderColor: accord === x ? couleurs.orange : theme.bordure,
                      backgroundColor: theme.carte,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.radio,
                      { borderColor: accord === x ? couleurs.orange : theme.bordure },
                    ]}
                  >
                    {accord === x ? <View style={styles.radioPlein} /> : null}
                  </View>
                  <Text style={[styles.accordTexte, { color: theme.texte }]}>
                    {x === 'elle' ? t('ville.personnage.feminin') : t('ville.personnage.masculin')}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Section>

          <Section titre={t('ville.personnage.peau')}>
            <Nuancier
              couleurs={PEAUX}
              choisie={apparence.peau}
              onChoisir={(c) => changer((a) => ({ ...a, peau: c }))}
            />
          </Section>

          <Section titre={t('ville.personnage.coiffure')}>
            <View style={styles.puces}>
              {STYLES.map((s) => (
                <Puce
                  key={s}
                  texte={t(`ville.personnage.styles.${s}`)}
                  choisie={apparence.cheveux.style === s}
                  onPress={() => changer((a) => ({ ...a, cheveux: { ...a.cheveux, style: s } }))}
                />
              ))}
            </View>
          </Section>

          {apparence.cheveux.style !== 'chauve' ? (
            <Section titre={t('ville.personnage.cheveux')}>
              <Nuancier
                couleurs={CHEVEUX}
                choisie={apparence.cheveux.couleur}
                onChoisir={(c) => changer((a) => ({ ...a, cheveux: { ...a.cheveux, couleur: c } }))}
              />
            </Section>
          ) : null}

          <Section titre={t('ville.personnage.tenue')}>
            <View style={styles.puces}>
              {TENUES.map((x) => (
                <Puce
                  key={x}
                  texte={t(`ville.personnage.tenues.${x}`)}
                  choisie={apparence.tenue === x}
                  onPress={() =>
                    changer((a) => ({
                      ...a,
                      tenue: x,
                      bas: x === 'tailleur' ? (a.haut ?? BAS) : BAS,
                    }))
                  }
                />
              ))}
            </View>
            <Nuancier
              couleurs={HAUTS}
              choisie={apparence.haut ?? ''}
              onChoisir={(c) =>
                changer((a) => ({ ...a, haut: c, ...(a.tenue === 'tailleur' ? { bas: c } : {}) }))
              }
            />
          </Section>

          <View style={styles.deux}>
            <Section titre={t('ville.personnage.lunettes')} style={styles.moitie}>
              <View style={styles.puces}>
                <Puce
                  texte={t('ville.personnage.sans')}
                  choisie={!apparence.lunettes}
                  onPress={() => changer(({ lunettes: _l, ...a }) => a)}
                />
                <Puce
                  texte={t('ville.personnage.avec')}
                  choisie={Boolean(apparence.lunettes)}
                  onPress={() => changer((a) => ({ ...a, lunettes: LUNETTES }))}
                />
              </View>
            </Section>
            <Section titre={t('ville.personnage.barbe')} style={styles.moitie}>
              <View style={styles.puces}>
                <Puce
                  texte={t('ville.personnage.sans')}
                  choisie={!apparence.barbe}
                  onPress={() => changer(({ barbe: _b, ...a }) => a)}
                />
                <Puce
                  texte={t('ville.personnage.avec')}
                  choisie={Boolean(apparence.barbe)}
                  onPress={() => changer((a) => ({ ...a, barbe: true }))}
                />
              </View>
            </Section>
          </View>

          {envoi === 'echec' ? (
            <Text style={[styles.erreur, { color: theme.erreur }]}>
              {t('ville.personnage.erreur')}
            </Text>
          ) : null}
        </ScrollView>
        <View
          style={[
            styles.pied,
            { paddingBottom: insets.bottom + espaces.s, borderTopColor: theme.bordure },
          ]}
        >
          <Bouton
            libelle={premiere ? t('ville.personnage.entrer') : t('ville.personnage.enregistrer')}
            onPress={() => void enregistrer()}
            desactive={!accord}
            chargement={envoi === 'en_cours'}
            relief
          />
        </View>
      </View>
    </View>
  )
}

function Section({
  titre,
  children,
  style,
}: {
  titre: string
  children: React.ReactNode
  style?: object
}) {
  const theme = useTheme()
  return (
    <View style={[styles.section, style]}>
      <Text style={[styles.sectionTitre, { color: theme.texteTertiaire }]}>
        {titre.toUpperCase()}
      </Text>
      {children}
    </View>
  )
}

function Nuancier({
  couleurs: liste,
  choisie,
  onChoisir,
}: {
  couleurs: readonly string[]
  choisie: string
  onChoisir: (c: string) => void
}) {
  const theme = useTheme()
  return (
    <View style={styles.nuancier}>
      {liste.map((c) => {
        const actif = c.toLowerCase() === choisie.toLowerCase()
        return (
          <Pressable
            key={c}
            onPress={() => onChoisir(c)}
            accessibilityRole="radio"
            accessibilityState={{ selected: actif }}
            hitSlop={4}
            style={[styles.pastille, { borderColor: actif ? couleurs.orange : theme.fond }]}
          >
            <View
              style={[styles.pastilleInterieur, { backgroundColor: c, borderColor: theme.bordure }]}
            />
          </Pressable>
        )
      })}
    </View>
  )
}

function Puce({
  texte,
  choisie,
  onPress,
}: {
  texte: string
  choisie: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: choisie }}
      style={[
        styles.puce,
        choisie
          ? { backgroundColor: couleurs.bleuNuit, borderColor: couleurs.bleuNuit }
          : { backgroundColor: theme.carte, borderColor: theme.bordure },
      ]}
    >
      <Text style={[styles.puceTexte, { color: choisie ? couleurs.blanc : theme.texte }]}>
        {texte}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  voile: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: couleurs.fondPortrait,
  },
  ecran: { flex: 1 },
  retour: {
    position: 'absolute',
    left: espaces.m,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panneau: {
    flex: 1,
    marginTop: -24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  defile: {
    paddingHorizontal: espaces.l,
    paddingTop: espaces.l,
    paddingBottom: espaces.l,
    gap: espaces.l,
  },
  titre: { ...typographie.titreSection, fontSize: 22 },
  section: { gap: 10 },
  sectionTitre: { fontFamily: polices.extraBold, fontSize: 11.5, letterSpacing: 1.1 },
  nuancier: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pastille: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, padding: 2 },
  pastilleInterieur: { flex: 1, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  puce: { borderRadius: rayons.pilule, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  puceTexte: { fontFamily: polices.bold, fontSize: 14 },
  deux: { flexDirection: 'row', gap: espaces.m },
  moitie: { flex: 1 },
  accords: { gap: 8 },
  accord: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: rayons.l,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioPlein: { width: 10, height: 10, borderRadius: 5, backgroundColor: couleurs.orange },
  accordTexte: { ...typographie.corpsFort },
  erreur: { ...typographie.petit },
  pied: {
    paddingHorizontal: espaces.l,
    paddingTop: espaces.s,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
})
