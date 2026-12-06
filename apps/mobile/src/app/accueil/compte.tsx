import { PrenomSchema, type Mesures } from '@leq/domaine'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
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

import { useBarreEtatClaire } from '@/components/BarreEtat'
import { Bulle } from '@/components/Bulle'
import { Bouton } from '@/components/ui/Bouton'
import { Degrade } from '@/components/ui/Degrade'
import { LogoApple, LogoGoogle } from '@/components/ui/Logos'
import { t } from '@/i18n/fr'
import { estRaisonCompte } from '@/services/compte'
import { useDemarrage } from '@/services/configuration'
import {
  ErreurIdentite,
  fournisseurDisponible,
  seConnecterAvec,
  type Fournisseur,
} from '@/services/identite'
import { lireProfilLocal } from '@/services/profilLocal'
import { supabase } from '@/services/supabase'
import { compter } from '@/services/usage'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, themeSombre, typographie } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// A7 · Garder son profil: the profile the person just earned, held in a blue card, one line, and
// the doors, on the night of the rest of the onboarding (the mockup drew it on the light ground,
// which broke the first minute in two right before the last step). Apple and Google through the system sheet, e-mail
// through a six-digit code. Refusing keeps everything on the phone.

type Etape = 'choix' | 'email' | 'code' | 'prenom'

function messageEnvoi(code: string | undefined): string {
  if (code === 'otp_disabled') return t('compte.erreurInconnue')
  if (code === 'email_address_invalid') return t('compte.erreurEmail')
  if (code === 'over_email_send_rate_limit') return t('compte.erreurTropTot')
  return t('compte.erreurReseau')
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const NOMS: Record<Fournisseur, string> = { apple: 'Apple', google: 'Google' }

export default function Compte() {
  const params = useLocalSearchParams<{ mode?: string; raison?: string }>()
  const connexion = params.mode === 'connexion'
  // Sent by a door that needs an account: the intro says which, and the screen returns there.
  const raison = estRaisonCompte(params.raison) ? params.raison : null
  const theme = useTheme()
  useBarreEtatClaire()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { marquerAccueilTermine } = useDemarrage()
  const [etape, setEtape] = useState<Etape>('choix')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  // How the code was sent: to attach the address to this phone's profile, or to sign in to the
  // account that already owns it.
  const [typeCode, setTypeCode] = useState<'email_change' | 'email'>('email_change')
  const [prenom, setPrenom] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [fournisseurEnCours, setFournisseurEnCours] = useState<Fournisseur | null>(null)
  const [mesures, setMesures] = useState<Mesures | null>(null)

  useEffect(() => {
    void lireProfilLocal().then((profil) => setMesures(profil?.mesures ?? null))
  }, [])

  const terminer = () => {
    marquerAccueilTermine()
    // Sent by a door: back to it. Otherwise the app opens on Aujourd'hui.
    if (raison) router.back()
    else allerAOnglet('aujourdhui')
  }

  /** The first name the signed-in account already has, if any. */
  const prenomDuCompte = async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession()
    const id = data.session?.user.id
    if (!id) return null
    const { data: profil } = await supabase
      .from('profils')
      .select('prenom')
      .eq('id', id)
      .maybeSingle()
    return (profil as { prenom?: string | null } | null)?.prenom?.trim() || null
  }

  const envoyerCode = async () => {
    const adresse = email.trim().toLowerCase()
    if (!EMAIL.test(adresse)) {
      setErreur(t('compte.erreurEmail'))
      return
    }
    setErreur(null)
    setEnCours(true)
    // Keeping a new profile: the anonymous user becomes permanent by attaching the address
    // (ADR-004), and Supabase sends a code to confirm it.
    if (!connexion) {
      const { error } = await supabase.auth.updateUser({ email: adresse })
      if (!error) {
        setEnCours(false)
        setTypeCode('email_change')
        setEtape('code')
        return
      }
      if (error.code !== 'email_exists') {
        setEnCours(false)
        setErreur(messageEnvoi(error.code))
        return
      }
    }
    // « J'ai déjà un compte », or an address that already has one: a code to sign in to it.
    // Attaching the address here used to fail, so nobody who signed up by e-mail could get back
    // in on another phone, and the screen blamed their connection.
    const { error } = await supabase.auth.signInWithOtp({
      email: adresse,
      options: { shouldCreateUser: false },
    })
    setEnCours(false)
    if (error) {
      setErreur(messageEnvoi(error.code))
      return
    }
    setTypeCode('email')
    setEtape('code')
  }

  const validerCode = async () => {
    setErreur(null)
    setEnCours(true)
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: typeCode,
    })
    if (error) {
      setEnCours(false)
      setErreur(t('compte.erreurCode'))
      return
    }
    compter('compte_connexion', { methode: 'email' })
    // Back in an existing account: it already has a first name, so the app opens.
    if (typeCode === 'email' && (await prenomDuCompte())) {
      setEnCours(false)
      terminer()
      return
    }
    setEnCours(false)
    setEtape('prenom')
  }

  // Apple and Google: the system sheet, a token, a session. The first name comes with it when
  // the provider gives one, and the screen only asks for it when it did not.
  const continuerAvec = async (fournisseur: Fournisseur) => {
    setErreur(null)
    setFournisseurEnCours(fournisseur)
    try {
      const identite = await seConnecterAvec(fournisseur)
      compter('compte_connexion', { methode: fournisseur })
      const { data } = await supabase.auth.getSession()
      const id = data.session?.user.id
      if (id) {
        if (await prenomDuCompte()) {
          terminer()
          return
        }
        if (identite.prenom) {
          await supabase.from('profils').update({ prenom: identite.prenom }).eq('id', id)
          terminer()
          return
        }
      }
      setEtape('prenom')
    } catch (erreur) {
      if (erreur instanceof ErreurIdentite && erreur.raison === 'annule') return
      setErreur(
        erreur instanceof ErreurIdentite && erreur.raison === 'indisponible'
          ? t('compte.fournisseurIndisponible')
          : t('compte.fournisseurEchec', { fournisseur: NOMS[fournisseur] }),
      )
    } finally {
      setFournisseurEnCours(null)
    }
  }

  const enregistrerPrenom = async () => {
    const valide = PrenomSchema.safeParse(prenom)
    if (!valide.success) {
      setErreur(t('compte.prenomManquant'))
      return
    }
    setEnCours(true)
    const { data } = await supabase.auth.getSession()
    const id = data.session?.user.id
    if (id) await supabase.from('profils').update({ prenom: valide.data }).eq('id', id)
    setEnCours(false)
    terminer()
  }

  const champ = [
    styles.champ,
    { borderColor: theme.heroBordure, color: theme.heroTexte, backgroundColor: theme.heroCarte },
  ]
  const debit = mesures?.debit.mots_par_minute ?? null

  const portes = (
    <View style={styles.portes}>
      {fournisseurDisponible('apple') ? (
        <Bouton
          libelle={t('compte.apple')}
          variante="blanc"
          icone={<LogoApple couleur={couleurs.bleuNuit} />}
          chargement={fournisseurEnCours === 'apple'}
          desactive={fournisseurEnCours !== null}
          onPress={() => void continuerAvec('apple')}
        />
      ) : null}
      {fournisseurDisponible('google') ? (
        <Bouton
          libelle={t('compte.google')}
          variante="secondaire"
          surFondSombre
          icone={<LogoGoogle />}
          chargement={fournisseurEnCours === 'google'}
          desactive={fournisseurEnCours !== null}
          onPress={() => void continuerAvec('google')}
        />
      ) : null}
      <Bouton
        libelle={t('compte.email')}
        variante="texte"
        surFondSombre
        desactive={fournisseurEnCours !== null}
        onPress={() => setEtape('email')}
      />
    </View>
  )

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.hero }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.xxl, paddingBottom: insets.bottom + espaces.l },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.centre}>
          {etape === 'choix' ? (
            <>
              {mesures ? (
                <CarteProfil
                  etiquette={t('compte.surtitre')}
                  valeur={
                    debit === null
                      ? t('compte.badgeSansMesure')
                      : t('compte.badgeDebit', { n: Math.round(debit) })
                  }
                />
              ) : (
                <Bulle taille="moyenne" style={styles.bulle} />
              )}
              <View style={styles.titres}>
                <Text style={[styles.titre, { color: theme.heroTexte }]}>
                  {connexion ? t('compte.titreConnexion') : t('compte.titre')}
                </Text>
                <Text style={[styles.sousTitre, { color: theme.heroTexteSecondaire }]}>
                  {raison
                    ? t(`compte.raisons.${raison}`)
                    : connexion
                      ? t('compte.introConnexion')
                      : t('compte.intro')}
                </Text>
              </View>
              {portes}
            </>
          ) : null}

          {etape === 'email' ? (
            <>
              <Bulle taille="petite" style={styles.bulle} />
              <View style={styles.titres}>
                <Text style={[styles.titre, { color: theme.heroTexte }]}>
                  {t('compte.emailTitre')}
                </Text>
                <Text style={[styles.sousTitre, { color: theme.heroTexteSecondaire }]}>
                  {t('compte.emailIntro')}
                </Text>
              </View>
              <View style={styles.formulaire}>
                <Text style={[typographie.etiquette, { color: theme.heroTexteSecondaire }]}>
                  {t('compte.emailChamp')}
                </Text>
                <TextInput
                  keyboardAppearance="dark"
                  accessibilityLabel={t('compte.emailChamp')}
                  style={champ}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  autoFocus
                />
                <Bouton
                  libelle={t('compte.emailEnvoyer')}
                  onPress={() => void envoyerCode()}
                  chargement={enCours}
                />
                <Bouton
                  libelle={t('commun.retour')}
                  variante="texte"
                  surFondSombre
                  onPress={() => {
                    setErreur(null)
                    setEtape('choix')
                  }}
                />
              </View>
            </>
          ) : null}

          {etape === 'code' ? (
            <>
              <Bulle taille="petite" style={styles.bulle} />
              <View style={styles.titres}>
                <Text style={[styles.titre, { color: theme.heroTexte }]}>
                  {t('compte.codeTitre')}
                </Text>
                <Text style={[styles.sousTitre, { color: theme.heroTexteSecondaire }]}>
                  {t('compte.codeEnvoye', { email: email.trim() })}
                </Text>
              </View>
              <View style={styles.formulaire}>
                <Text style={[typographie.etiquette, { color: theme.heroTexteSecondaire }]}>
                  {t('compte.codeChamp')}
                </Text>
                <TextInput
                  keyboardAppearance="dark"
                  accessibilityLabel={t('compte.codeChamp')}
                  style={[champ, styles.champCode]}
                  value={code}
                  onChangeText={setCode}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  maxLength={8}
                  autoFocus
                />
                <Bouton
                  libelle={t('compte.codeValider')}
                  onPress={() => void validerCode()}
                  chargement={enCours}
                  desactive={code.trim().length < 6}
                />
                <Bouton
                  libelle={t('compte.autreAdresse')}
                  variante="texte"
                  surFondSombre
                  onPress={() => {
                    setErreur(null)
                    setCode('')
                    setEtape('email')
                  }}
                />
              </View>
            </>
          ) : null}

          {etape === 'prenom' ? (
            <>
              <Bulle taille="petite" style={styles.bulle} />
              <View style={styles.titres}>
                <Text style={[styles.titre, { color: theme.heroTexte }]}>
                  {t('compte.prenomTitre')}
                </Text>
                <Text style={[styles.sousTitre, { color: theme.heroTexteSecondaire }]}>
                  {t('compte.prenomAide')}
                </Text>
              </View>
              <View style={styles.formulaire}>
                <TextInput
                  keyboardAppearance="dark"
                  style={champ}
                  value={prenom}
                  onChangeText={setPrenom}
                  autoComplete="given-name"
                  textContentType="givenName"
                  placeholder={t('compte.prenomChamp')}
                  placeholderTextColor={theme.heroTexteSecondaire}
                  autoFocus
                />
                <Bouton
                  libelle={t('commun.continuer')}
                  onPress={() => void enregistrerPrenom()}
                  chargement={enCours}
                />
              </View>
            </>
          ) : null}

          {erreur ? (
            <Text style={[typographie.petit, styles.erreur, { color: themeSombre.erreur }]}>
              {erreur}
            </Text>
          ) : null}
        </View>

        {etape === 'choix' && connexion ? (
          <View style={styles.pied}>
            <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8}>
              <Text style={[styles.plusTard, { color: theme.voix }]}>{t('commun.retour')}</Text>
            </Pressable>
          </View>
        ) : etape === 'choix' ? (
          <View style={styles.pied}>
            <Pressable accessibilityRole="button" onPress={terminer} hitSlop={8}>
              <Text style={[styles.plusTard, { color: theme.voix }]}>{t('compte.plusTard')}</Text>
            </Pressable>
            <Text style={[styles.note, { color: theme.heroTexteSecondaire }]}>
              {t('compte.resteIci')}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/** The bleu nuit card of the mockup: Bulle, a label in gold, and what the person earned. */
function CarteProfil({ etiquette, valeur }: { etiquette: string; valeur: string }) {
  return (
    <View style={styles.carteProfil}>
      <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={rayons.xxl} id="nuit" />
      <Bulle taille="petite" calme visage="sourit" />
      <View>
        <Text style={styles.carteEtiquette}>{etiquette}</Text>
        <Text style={styles.carteValeur}>{valeur}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl },
  centre: { flex: 1, justifyContent: 'center', alignItems: 'stretch', gap: 22 },
  bulle: { alignSelf: 'center' },
  titres: { alignItems: 'center', gap: espaces.xs },
  titre: {
    fontFamily: polices.extraBold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.9,
    textAlign: 'center',
  },
  sousTitre: {
    fontFamily: polices.medium,
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 300,
    alignSelf: 'center',
  },
  portes: { gap: 10 },
  formulaire: { gap: espaces.s },
  champ: {
    borderWidth: 1.5,
    borderRadius: rayons.xl,
    paddingHorizontal: espaces.m,
    paddingVertical: espaces.m,
    fontSize: 17,
    fontFamily: polices.semiBold,
  },
  champCode: { textAlign: 'center', letterSpacing: 6, fontSize: 22 },
  erreur: { textAlign: 'center', fontFamily: polices.semiBold },
  pied: { alignItems: 'center', gap: 10, paddingTop: espaces.l },
  plusTard: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  note: { fontFamily: polices.semiBold, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  carteProfil: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: espaces.m,
    paddingHorizontal: 22,
    borderRadius: rayons.xxl,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: couleurs.bleu,
        shadowOpacity: 0.28,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 14 },
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  carteEtiquette: {
    textTransform: 'uppercase',
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    color: couleurs.or,
  },
  carteValeur: {
    fontFamily: polices.extraBold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.55,
    color: couleurs.blanc,
  },
})
