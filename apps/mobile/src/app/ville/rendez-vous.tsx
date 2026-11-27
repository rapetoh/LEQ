// « Ton vrai rendez-vous »: the person describes a real moment coming up (an interview, an oral, a
// speech) and plays it in the city before the day. The scene is written for them alone and opens
// as soon as it is ready.
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { useEcranDevant } from '@/hooks/useEcranDevant'
import { t } from '@/i18n/fr'
import { ErreurServeurVille, preparerRendezVous } from '@/services/ville/donnees'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, polices, rayons, typographie } from '@/theme/tokens'

const MINIMUM = 20
const MAXIMUM = 800

export default function EcranRendezVous() {
  const theme = useTheme()
  const router = useRouter()
  const devant = useEcranDevant()
  const insets = useSafeAreaInsets()
  const [texte, setTexte] = useState('')
  const [etat, setEtat] = useState<'saisie' | 'en_cours' | 'court' | 'plafond' | 'echec'>('saisie')

  const preparer = async () => {
    const description = texte.trim()
    if (description.length < MINIMUM) {
      setEtat('court')
      return
    }
    setEtat('en_cours')
    try {
      const { scenarioId } = await preparerRendezVous(description)
      // The scene stays in the city for later: someone who went elsewhere is not pulled into it.
      if (devant()) router.replace({ pathname: '/ville/scene/[id]', params: { id: scenarioId } })
    } catch (e) {
      setEtat(e instanceof ErreurServeurVille && e.statut === 429 ? 'plafond' : 'echec')
    }
  }

  const message =
    etat === 'court'
      ? t('ville.rendezVous.tropCourt')
      : etat === 'plafond'
        ? t('ville.rendezVous.plafond')
        : etat === 'echec'
          ? t('ville.rendezVous.erreur')
          : null

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.fond }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.contenu, { paddingTop: insets.top + espaces.s }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('commun.retour')}
          onPress={() => router.back()}
          hitSlop={8}
          style={[styles.retour, { backgroundColor: theme.carte, borderColor: theme.bordure }]}
        >
          <Icone sf="chevron.left" material="arrow-back" taille={18} couleur={theme.texte} />
        </Pressable>
        <View style={styles.tete}>
          <Text style={[styles.titre, { color: theme.texte }]}>{t('ville.rendezVous.titre')}</Text>
          <Text style={[styles.corps, { color: theme.texteSecondaire }]}>
            {t('ville.rendezVous.corps')}
          </Text>
        </View>
        <TextInput
          value={texte}
          onChangeText={(v) => {
            setTexte(v)
            if (etat !== 'en_cours') setEtat('saisie')
          }}
          placeholder={t('ville.rendezVous.exemple')}
          placeholderTextColor={theme.texteTertiaire}
          multiline
          maxLength={MAXIMUM}
          editable={etat !== 'en_cours'}
          textAlignVertical="top"
          style={[
            styles.champ,
            { color: theme.texte, backgroundColor: theme.carte, borderColor: theme.bordure },
          ]}
        />
        <Text style={[styles.prive, { color: theme.texteTertiaire }]}>
          {t('ville.rendezVous.prive')}
        </Text>
        {message ? <Text style={[styles.message, { color: theme.erreur }]}>{message}</Text> : null}
      </ScrollView>
      <View style={[styles.pied, { paddingBottom: insets.bottom + espaces.s }]}>
        <Bouton
          libelle={
            etat === 'en_cours' ? t('ville.rendezVous.chargement') : t('ville.rendezVous.preparer')
          }
          onPress={() => void preparer()}
          chargement={etat === 'en_cours'}
          desactive={texte.trim().length === 0}
          relief
        />
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  contenu: { paddingHorizontal: espaces.m, gap: espaces.l, paddingBottom: espaces.xl },
  retour: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tete: { gap: 8, paddingHorizontal: espaces.xxs },
  titre: { ...typographie.titreEcran },
  corps: { ...typographie.corps },
  champ: {
    minHeight: 180,
    borderRadius: rayons.xl,
    borderWidth: 1,
    padding: espaces.m,
    fontFamily: polices.medium,
    fontSize: 16,
    lineHeight: 23,
  },
  prive: { ...typographie.petit, paddingHorizontal: espaces.xxs },
  message: { ...typographie.corpsFort, paddingHorizontal: espaces.xxs },
  pied: { paddingHorizontal: espaces.m, paddingTop: espaces.s },
})
