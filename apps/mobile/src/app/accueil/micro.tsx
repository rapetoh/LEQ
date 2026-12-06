import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Bulle } from '@/components/Bulle'
import { Bouton } from '@/components/ui/Bouton'
import { Halo } from '@/components/ui/Halo'
import { Pulsation } from '@/components/ui/Pulsation'
import { Icone, type NomMaterial, type NomSF } from '@/components/ui/Icone'
import { Titre } from '@/components/ui/Titre'
import { t } from '@/i18n/fr'
import { useDemarrage } from '@/services/configuration'
import { demanderMicro } from '@/services/micro'
import { useBarreEtatClaire } from '@/components/BarreEtat'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, rayons, themeSombre, typographie } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// A2 · Le micro, le contrat. Three promises before the system prompt. Bulle listens, the rings of
// a voice going out from it; the promises are one list, each with the sign of what it promises
// (the voice analysed, nothing published, everything deletable), in the thumb's reach above the
// button.

const PROMESSES: { texte: string; sf: NomSF; material: NomMaterial }[] = [
  { texte: t('accueil.micro.promesse1'), sf: 'waveform', material: 'graphic-eq' },
  { texte: t('accueil.micro.promesse2'), sf: 'hand.raised.fill', material: 'pan-tool' },
  { texte: t('accueil.micro.promesse3'), sf: 'trash.fill', material: 'delete' },
]

export default function Micro() {
  const theme = useTheme()
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { marquerAccueilTermine } = useDemarrage()
  const [enCours, setEnCours] = useState(false)
  const [refuse, setRefuse] = useState(false)

  const systeme = Platform.OS === 'ios' ? 'iOS' : 'Android'

  // Granted or not, the flow goes on: A4 asks again before recording when needed.
  const terminer = () => {
    router.push('/accueil/questions')
  }
  const sansMicro = () => {
    marquerAccueilTermine()
    allerAOnglet('aujourdhui')
  }

  const activerMicro = async () => {
    setEnCours(true)
    try {
      const etat = await demanderMicro()
      if (etat === 'accorde') {
        terminer()
      } else {
        setRefuse(true)
      }
    } catch {
      setRefuse(true)
    } finally {
      setEnCours(false)
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.hero }}
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.xl, paddingBottom: insets.bottom + espaces.xl },
      ]}
    >
      <View style={styles.entete}>
        <BulleEcoute />
        <Titre niveau="ecran" surFondSombre centre>
          {t('accueil.micro.titre')}
        </Titre>
      </View>

      <View style={[styles.promesses, { backgroundColor: theme.heroCarte }]}>
        {PROMESSES.map((promesse, i) => (
          <View
            key={promesse.sf}
            style={[
              styles.promesse,
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.heroBordure },
            ]}
          >
            <View style={[styles.pastille, { backgroundColor: themeSombre.voixDoux }]}>
              <Icone
                sf={promesse.sf}
                material={promesse.material}
                taille={17}
                couleur={theme.voix}
              />
            </View>
            <Text style={[typographie.corpsFort, styles.promesseTexte, { color: theme.heroTexte }]}>
              {promesse.texte}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        {refuse ? (
          <>
            <Text style={[typographie.corps, styles.note, { color: theme.heroTexteSecondaire }]}>
              {t('accueil.micro.refuse')}
            </Text>
            <Bouton
              libelle={t('accueil.micro.ouvrirReglages')}
              onPress={() => void Linking.openSettings()}
            />
            <Bouton
              libelle={t('accueil.micro.continuerSansMicro')}
              variante="texte"
              surFondSombre
              onPress={sansMicro}
            />
          </>
        ) : (
          <>
            <Bouton
              libelle={t('accueil.micro.activer')}
              chargement={enCours}
              onPress={() => void activerMicro()}
            />
            <Text style={[typographie.petit, styles.note, { color: theme.heroTexteSecondaire }]}>
              {t('accueil.micro.note', { systeme })}
            </Text>
          </>
        )}
      </View>
    </ScrollView>
  )
}

/** Bulle listening: rings leave it in turn and fade, the way a voice carries. */
function BulleEcoute() {
  return (
    <View style={styles.ecoute}>
      <Halo couleur={couleurs.or} intensite={0.2} />
      <Pulsation diametre={105} couleur={couleurs.or} portee={2.3} />
      <Bulle taille="moyenne" visage="sourit" />
    </View>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.l },
  entete: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: espaces.xl },
  ecoute: { width: 260, height: 260, alignItems: 'center', justifyContent: 'center' },
  promesses: { borderRadius: 22, paddingHorizontal: espaces.l },
  promesse: { flexDirection: 'row', alignItems: 'center', gap: espaces.m, paddingVertical: 15 },
  pastille: {
    width: 36,
    height: 36,
    borderRadius: rayons.pilule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promesseTexte: { flex: 1 },
  actions: { gap: espaces.s, paddingTop: espaces.s },
  note: { textAlign: 'center' },
})
