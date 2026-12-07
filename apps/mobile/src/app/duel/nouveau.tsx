import { useQueryClient } from '@tanstack/react-query'
import { BlurView } from 'expo-blur'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Avatar } from '@/components/Avatar'
import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bouton } from '@/components/ui/Bouton'
import { DefilementVerre } from '@/components/ui/DefilementVerre'
import { Degrade } from '@/components/ui/Degrade'
import { Halo } from '@/components/ui/Halo'
import { Icone } from '@/components/ui/Icone'
import { useAnimationsReduites } from '@/hooks/useAnimationsReduites'
import { useEcranDevant } from '@/hooks/useEcranDevant'
import { t } from '@/i18n/fr'
import { creerDuel, invaliderArene, messageRefus } from '@/services/arene'
import { urlAvatar } from '@/services/photo'
import { useProfil } from '@/services/profil'
import { compter } from '@/services/usage'
import { defierJoueur, titreDefi, useVoisins } from '@/services/ville/quartier'
import { FondSombre } from '@/theme/FondSombre'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// C5 · Défier un ami. The subject, and the duel exists: its own screen then carries the
// invitation to send, the seat that waits, and the person's own take. From a neighbour's house
// (« Le quartier »), `adversaire` names the player: the duel goes straight to them, with no
// link, and the title says who is challenged. Rebecca's bank of subjects arrives with her.

export default function NouveauDuel() {
  useBarreEtatClaire()
  const router = useRouter()
  const devant = useEcranDevant()
  const insets = useSafeAreaInsets()
  const clientRequetes = useQueryClient()
  const params = useLocalSearchParams<{ adversaire?: string; nom?: string }>()
  const adversaire = typeof params.adversaire === 'string' ? params.adversaire : null
  const nom = typeof params.nom === 'string' && params.nom.trim() ? params.nom.trim() : null
  const { voisins } = useVoisins()
  const voisin = adversaire ? (voisins.find((v) => v.id === adversaire) ?? null) : null
  const [sujet, setSujet] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  const creer = async () => {
    setEnvoi(true)
    setMessage(null)
    try {
      const id = adversaire
        ? await defierJoueur(adversaire, sujet.trim(), clientRequetes)
        : (await creerDuel(sujet.trim())).id
      compter('duel_cree')
      invaliderArene(clientRequetes)
      if (devant()) router.replace(`/duel/${id}`)
    } catch (erreur) {
      setMessage(messageRefus(erreur))
      setEnvoi(false)
    }
  }

  const vide = sujet.trim().length === 0
  return (
    <FondSombre>
      <KeyboardAvoidingView
        style={styles.ecran}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={0} id="duel-nouveau" />
        <Halo couleur={couleurs.orange} intensite={0.18} style={styles.halo} />
        <DefilementVerre
          nuit
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.contenu, { paddingTop: insets.top + espaces.s }]}
        >
          <Versus voisin={adversaire !== null} />

          <Text style={styles.titre} accessibilityRole="header">
            {adversaire ? titreDefi(voisin, nom) : t('duel.nouveauTitre')}
          </Text>

          <View style={styles.champCadre}>
            <Text style={styles.etiquette}>{t('duel.sujetTitre').toUpperCase()}</Text>
            <TextInput
              accessibilityLabel={t('duel.sujetTitre')}
              value={sujet}
              onChangeText={setSujet}
              multiline
              autoFocus
              placeholder={t('duel.sujetExemple')}
              placeholderTextColor={couleurs.encre2}
              selectionColor={couleurs.or}
              keyboardAppearance="dark"
              style={styles.champ}
            />
          </View>
          {message ? <Text style={styles.erreur}>{message}</Text> : null}
        </DefilementVerre>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('commun.retour')}
          onPress={() => router.back()}
          hitSlop={8}
          style={[styles.retour, { top: insets.top + espaces.xs }]}
        >
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <Icone sf="chevron.left" material="arrow-back" taille={17} couleur={couleurs.blanc} />
        </Pressable>
        <View style={[styles.pied, { paddingBottom: insets.bottom + espaces.s }]}>
          <Text style={styles.aide}>{t('duel.sujetAide')}</Text>
          <Bouton
            libelle={t('duel.creer')}
            desactive={vide}
            chargement={envoi}
            relief
            onPress={() => void creer()}
          />
        </View>
      </KeyboardAvoidingView>
    </FondSombre>
  )
}

/**
 * The same versus as the door that opened this page: the person in gold on the left, the orange
 * « VS », and on the right the friend still to invite, or the neighbour's house when the duel
 * goes to a player of the city.
 */
function Versus({ voisin }: { voisin: boolean }) {
  const profil = useProfil()
  const reduites = useAnimationsReduites()
  return (
    <Animated.View
      {...(reduites ? {} : { entering: FadeInDown.duration(320) })}
      style={styles.versus}
    >
      <View style={[styles.cadreAvatar, { borderColor: couleurs.or }]}>
        <Avatar
          prenom={profil.data?.prenom ?? null}
          uri={urlAvatar(profil.data?.avatar_chemin)}
          taille={68}
        />
      </View>
      <View style={styles.vs}>
        <Text style={styles.vsTexte}>{t('duel.vsSigle')}</Text>
      </View>
      <View
        style={[
          styles.cadreAvatar,
          !voisin && styles.place,
          { borderColor: voisin ? couleurs.orange : couleurs.voileFort },
        ]}
      >
        <Icone
          sf={voisin ? 'house.fill' : 'person.fill.badge.plus'}
          material={voisin ? 'home' : 'person-add'}
          taille={28}
          couleur={couleurs.encre3}
        />
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.bleuNuit },
  halo: { top: -120, left: '15%', right: '15%', height: 380 },
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.m },
  retour: {
    position: 'absolute',
    left: espaces.xl,
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.voile,
  },
  versus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaces.m,
  },
  cadreAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  place: { borderStyle: 'dashed' },
  vs: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.orange,
    shadowColor: couleurs.orange,
    shadowOpacity: 0.6,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  vsTexte: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 20,
    color: couleurs.blanc,
    letterSpacing: 0.5,
  },
  titre: {
    fontFamily: polices.extraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: couleurs.blanc,
    textAlign: 'center',
    paddingTop: espaces.xs,
  },
  champCadre: {
    borderRadius: rayons.xl,
    borderWidth: 1,
    borderColor: couleurs.voile,
    backgroundColor: couleurs.voileClair,
    paddingHorizontal: espaces.m,
    paddingTop: 14,
    paddingBottom: espaces.s,
    gap: espaces.xxs,
  },
  etiquette: {
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: couleurs.or,
  },
  champ: {
    fontFamily: polices.bold,
    fontSize: 20,
    lineHeight: 27,
    color: couleurs.blanc,
    minHeight: 84,
    paddingTop: 0,
    textAlignVertical: 'top',
  },
  aide: { ...typographie.petit, color: couleurs.encre2, textAlign: 'center' },
  erreur: { ...typographie.corps, color: couleurs.orangeSurNuit, textAlign: 'center' },
  pied: { paddingHorizontal: espaces.xl, paddingTop: espaces.s, gap: espaces.s },
})
