import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CielEtoile } from '@/components/CielEtoile'
import { Couronne } from '@/components/Couronne'
import { Bouton } from '@/components/ui/Bouton'
import { Halo } from '@/components/ui/Halo'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import {
  acheter,
  gererAbonnement,
  restaurer,
  useAbonnementStore,
  useOffre,
  type Formule,
} from '@/services/achats'
import { useEstAnonyme, versCompte } from '@/services/compte'
import { useDrapeaux } from '@/services/configuration'
import { droitsFormule, formuleVendue, nomFormule, useFormules } from '@/services/formules'
import { usePoints } from '@/services/progres'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// E1, the offer. Opened from Moi and from the doors that stop at a limit (the day's spoken scenes,
// the month's face-à-face). Night page: what Complet gives, the two durations with the store's
// prices, one button, and what Apple requires beside it. Someone already on Complet reads their
// renewal date and can manage the subscription; a guest sees everything and creates an account
// on the button.

const BASE_WEB = process.env.EXPO_PUBLIC_LIEN_DUEL ?? 'https://app.liebeneloquence.com'
const dateLongue = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

type Duree = 'annuel' | 'mensuel'

export default function Abonnement() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const clientRequetes = useQueryClient()
  const anonyme = useEstAnonyme()
  const drapeaux = useDrapeaux()
  const formules = useFormules()
  const points = usePoints()
  const vendue = formuleVendue(formules.data)
  const offre = useOffre(vendue !== null)
  const store = useAbonnementStore(!anonyme)
  const [duree, setDuree] = useState<Duree>('annuel')
  const [enCours, setEnCours] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [achete, setAchete] = useState(false)

  const nom = vendue ? nomFormule(formules.data, vendue.cle) : t('formules.complet')
  const droits = vendue ? droitsFormule(vendue, drapeaux.data?.ville === true) : []
  const choisie: Formule | null =
    (duree === 'annuel' ? offre.data?.annuel : offre.data?.mensuel) ??
    offre.data?.annuel ??
    offre.data?.mensuel ??
    null
  const dejaLa = vendue !== null && points.data?.formule === vendue.cle

  const apres = async () => {
    await clientRequetes.invalidateQueries()
  }

  const payer = async () => {
    if (!choisie) return
    if (anonyme) {
      router.push(versCompte('abonnement'))
      return
    }
    setEnCours(true)
    setMessage(null)
    try {
      const issue = await acheter(choisie)
      if (issue === 'achete') {
        await apres()
        setAchete(true)
      } else if (issue === 'en_attente') setMessage(t('abonnement.enAttente'))
    } catch {
      setMessage(t('abonnement.echec'))
    } finally {
      setEnCours(false)
    }
  }

  const retablir = async () => {
    if (anonyme) {
      router.push(versCompte('abonnement'))
      return
    }
    setEnCours(true)
    setMessage(null)
    try {
      const trouve = await restaurer()
      await apres()
      setMessage(trouve ? t('abonnement.restaure') : t('abonnement.rienARestaurer'))
    } catch {
      setMessage(t('abonnement.restaurationEchec'))
    } finally {
      setEnCours(false)
    }
  }

  const abonne = store.data ?? null
  // The button and the terms under it already say the trial: a card wears it only when the two
  // durations differ on it, never the same pill on both.
  const essaiDistinct =
    offre.data?.annuel != null &&
    offre.data?.mensuel != null &&
    offre.data.annuel.joursEssai !== offre.data.mensuel.joursEssai
  const actif = achete || abonne !== null

  return (
    <View style={styles.ecran}>
      <CielEtoile />
      <Halo couleur={couleurs.or} intensite={0.22} style={styles.halo} />
      <ScrollView
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.s, paddingBottom: insets.bottom + espaces.xl },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('commun.retour')}
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.retour}
        >
          <Icone sf="chevron.left" material="arrow-back" taille={18} couleur={couleurs.blanc} />
        </Pressable>

        <View style={styles.tete}>
          <Couronne taille={52} />
          <Text style={styles.titre} accessibilityRole="header">
            {actif || dejaLa ? t('abonnement.actif', { nom }) : nom}
          </Text>
          {abonne && !achete ? (
            <Text style={styles.sousTitre}>
              {abonne.jusqua === null
                ? null
                : abonne.renouvele
                  ? t('abonnement.renouvellement', { date: dateLongue.format(abonne.jusqua) })
                  : t('abonnement.fin', { date: dateLongue.format(abonne.jusqua) })}
            </Text>
          ) : null}
        </View>

        <View style={styles.droits}>
          {droits.map((droit) => (
            <View key={droit} style={styles.droit}>
              <View style={styles.coche}>
                <Icone sf="checkmark" material="check" taille={13} couleur={couleurs.bleuNuit} />
              </View>
              <Text style={styles.droitTexte}>{droit}</Text>
            </View>
          ))}
        </View>

        {actif ? (
          <View style={styles.actions}>
            {achete ? (
              <Bouton
                libelle={t('abonnement.continuer')}
                variante="or"
                onPress={() => router.back()}
              />
            ) : (
              <Bouton
                libelle={t('abonnement.gerer')}
                variante="blanc"
                onPress={() => void gererAbonnement()}
              />
            )}
          </View>
        ) : dejaLa ? null : offre.isPending && vendue ? (
          <View style={styles.formules}>
            <View style={[styles.carte, styles.carteVide]} />
            <View style={[styles.carte, styles.carteVide]} />
          </View>
        ) : !choisie ? (
          <View style={styles.indisponible}>
            <Text style={styles.message}>{t('abonnement.indisponible')}</Text>
            <Bouton
              libelle={t('commun.reessayer')}
              variante="secondaire"
              surFondSombre
              onPress={() => void offre.refetch()}
            />
          </View>
        ) : (
          <>
            <View style={styles.formules} accessibilityRole="radiogroup">
              {offre.data?.annuel ? (
                <CarteFormule
                  formule={offre.data.annuel}
                  libelle={t('abonnement.annuel')}
                  essaiDistinct={essaiDistinct}
                  choisie={choisie === offre.data.annuel}
                  onChoisir={() => setDuree('annuel')}
                />
              ) : null}
              {offre.data?.mensuel ? (
                <CarteFormule
                  formule={offre.data.mensuel}
                  libelle={t('abonnement.mensuel')}
                  essaiDistinct={essaiDistinct}
                  choisie={choisie === offre.data.mensuel}
                  onChoisir={() => setDuree('mensuel')}
                />
              ) : null}
            </View>
            <View style={styles.actions}>
              <Bouton
                libelle={
                  choisie.joursEssai > 0
                    ? t('abonnement.essayer', { n: choisie.joursEssai })
                    : t('abonnement.sAbonner')
                }
                onPress={() => void payer()}
                chargement={enCours}
              />
              <Text style={styles.conditions}>{conditions(choisie)}</Text>
            </View>
          </>
        )}

        {message ? (
          <Text style={styles.message} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}

        <View style={styles.pied}>
          {actif ? null : (
            <Lien libelle={t('abonnement.restaurer')} onPress={() => void retablir()} />
          )}
          <Lien
            libelle={t('abonnement.conditions')}
            onPress={() => void Linking.openURL(`${BASE_WEB}/conditions`)}
          />
          <Lien
            libelle={t('abonnement.confidentialite')}
            onPress={() => void Linking.openURL(`${BASE_WEB}/confidentialite`)}
          />
        </View>
      </ScrollView>
    </View>
  )
}

function conditions(f: Formule): string {
  const annuel = f.paquet.packageType === 'ANNUAL'
  if (f.joursEssai > 0)
    return annuel
      ? t('abonnement.conditionsEssaiAn', { n: f.joursEssai, prix: f.prix })
      : t('abonnement.conditionsEssaiMois', { n: f.joursEssai, prix: f.prix })
  return annuel
    ? t('abonnement.conditionsAn', { prix: f.prix })
    : t('abonnement.conditionsMois', { prix: f.prix })
}

function CarteFormule({
  formule,
  libelle,
  essaiDistinct,
  choisie,
  onChoisir,
}: {
  formule: Formule
  libelle: string
  essaiDistinct: boolean
  choisie: boolean
  onChoisir: () => void
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: choisie }}
      accessibilityLabel={`${libelle}, ${formule.prix}`}
      onPress={onChoisir}
      style={({ pressed }) => [
        styles.carte,
        choisie && styles.carteChoisie,
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={[styles.rond, choisie && styles.rondChoisi]}>
        {choisie ? (
          <Icone sf="checkmark" material="check" taille={12} couleur={couleurs.bleuNuit} />
        ) : null}
      </View>
      <View style={styles.carteTextes}>
        <Text style={styles.carteLibelle}>{libelle}</Text>
        {formule.parMois ? (
          <Text style={styles.carteDetail}>
            {t('abonnement.soitParMois', { prix: formule.parMois })}
          </Text>
        ) : null}
      </View>
      <View style={styles.carteDroite}>
        <Text style={styles.prix}>{formule.prix}</Text>
        {essaiDistinct && formule.joursEssai > 0 ? (
          <View style={styles.pastille}>
            <Text style={styles.pastilleTexte}>
              {t('abonnement.joursOfferts', { n: formule.joursEssai })}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  )
}

function Lien({ libelle, onPress }: { libelle: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
      {({ pressed }) => <Text style={[styles.lien, pressed && { opacity: 0.6 }]}>{libelle}</Text>}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.bleuNuit },
  // Centred on the crown, so the glow reads as its light rather than a smudge under the status bar.
  halo: { top: -10, height: 360, left: -60, right: -60 },
  contenu: { paddingHorizontal: espaces.l, gap: espaces.xl },
  retour: {
    width: 40,
    height: 40,
    borderRadius: rayons.pilule,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.voile,
  },
  tete: { alignItems: 'center', gap: espaces.s, paddingTop: espaces.s },
  titre: { ...typographie.titreHero, color: couleurs.blanc, textAlign: 'center' },
  sousTitre: { ...typographie.corps, color: couleurs.encre3, textAlign: 'center' },
  droits: { gap: espaces.s, paddingHorizontal: espaces.xs },
  droit: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  coche: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.or,
  },
  droitTexte: { ...typographie.corpsFort, color: couleurs.blanc, flex: 1 },
  formules: { gap: espaces.s },
  carte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    minHeight: 76,
    paddingHorizontal: espaces.m,
    paddingVertical: espaces.s,
    borderRadius: rayons.xl,
    borderWidth: 1.5,
    borderColor: couleurs.voile,
    backgroundColor: couleurs.voileClair,
  },
  carteVide: { opacity: 0.5 },
  carteChoisie: { borderColor: couleurs.or, backgroundColor: couleurs.orSurNuitFond },
  rond: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: couleurs.voileFort,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rondChoisi: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  carteTextes: { flex: 1, gap: 2 },
  carteLibelle: { fontFamily: polices.bold, fontSize: 17, lineHeight: 22, color: couleurs.blanc },
  carteDetail: { ...typographie.petit, color: couleurs.encre3 },
  carteDroite: { alignItems: 'flex-end', gap: 4 },
  prix: { fontFamily: polices.extraBold, fontSize: 18, lineHeight: 22, color: couleurs.blanc },
  pastille: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.or,
  },
  pastilleTexte: {
    fontFamily: polices.bold,
    fontSize: 11.5,
    lineHeight: 15,
    color: couleurs.bleuNuit,
  },
  actions: { gap: espaces.s },
  conditions: { ...typographie.petit, color: couleurs.encre2, textAlign: 'center' },
  indisponible: { gap: espaces.m, alignItems: 'stretch' },
  message: { ...typographie.corps, color: couleurs.encre3, textAlign: 'center' },
  pied: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: espaces.l,
    rowGap: espaces.xs,
  },
  lien: { fontFamily: polices.semiBold, fontSize: 13, lineHeight: 18, color: couleurs.encre3 },
})
