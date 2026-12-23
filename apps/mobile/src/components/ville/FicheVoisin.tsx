// A neighbour's house, as its sheet shows it (docs/VILLE.md, « Le quartier »): who lives here,
// the title they hold and the scenes they won, their strongest skills, their last wins, and the
// duel with them. Signaler and Bloquer sit under the menu in the sheet's corner. The sheet is the
// place sheet's container (FeuilleVille) with the place sheet's head and shapes (FicheLieu).
import type { MotifSignalement, Rang } from '@leq/domaine'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  ActionSheetIOS,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native'

import { PorteCompte } from '@/components/PorteCompte'
import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { CarteCompetences } from '@/components/ville/CarteCompetences'
import { BoutonCoin, FeuilleVille } from '@/components/ville/FeuilleVille'
import { EnteteFiche, stylesFiche, titreDe } from '@/components/ville/FicheLieu'
import { t, tNombre } from '@/i18n/fr'
import { useEstAnonyme, versCompte } from '@/services/compte'
import type { MaVille } from '@/services/ville/donnees'
import { nomNiveau } from '@/services/ville/niveaux'
import {
  bloquerJoueur,
  libelleVoisin,
  signalerJoueur,
  texteAdresse,
  useMaMaison,
  type ManqueMaison,
  type VoisinVu,
} from '@/services/ville/quartier'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

/** The room the name leaves for the menu and the close button in the sheet's corner. */
const RESERVE_COIN = 72

type Message = { texte: string; erreur: boolean }

export function FicheVoisin({
  voisin,
  ville,
  duels,
  onFermer,
  onLayout,
}: {
  voisin: VoisinVu
  ville: MaVille
  /** The `duels` flag: without it the sheet offers no duel. */
  duels: boolean
  onFermer: () => void
  onLayout?: ((e: LayoutChangeEvent) => void) | undefined
}) {
  const theme = useTheme()
  const router = useRouter()
  const client = useQueryClient()
  // A guest is challenged and answers like anyone, but opening a duel needs an account, as in
  // the Arena: the button says so before it is tapped and leads to the account screen.
  const anonyme = useEstAnonyme()
  // Nobody is challenged from a house by someone whose own house is not in the neighbourhood:
  // the button says what is missing before it is tapped. Unknown (still loading, or unread),
  // the button stays on and the database's refusal says it.
  const maMaison = useMaMaison()
  const manque = anonyme ? null : (maMaison.data ?? null)
  const [enCours, setEnCours] = useState<'bloquer' | 'signaler' | null>(null)
  const [message, setMessage] = useState<Message | null>(null)
  const [signale, setSignale] = useState(false)

  const libelle = libelleVoisin(voisin)
  const prenom = voisin.prenom?.trim() || null
  // In a question (« Bloquer Camille ? »): the first name, or « cette personne » for an address.
  const nom = prenom ?? t('ville.quartier.cettePersonne')

  const envoyerSignalement = async (motif: MotifSignalement, detail?: string) => {
    setEnCours('signaler')
    setMessage(null)
    try {
      await signalerJoueur({ joueur: voisin.id, motif, detail: detail ?? null })
      setSignale(true)
      setMessage({ texte: t('ville.quartier.signale'), erreur: false })
    } catch (erreur) {
      console.warn('quartier: signalement refusé', erreur)
      setMessage({ texte: t('ville.quartier.signalerErreur'), erreur: true })
    } finally {
      setEnCours(null)
    }
  }

  const bloquer = async () => {
    setEnCours('bloquer')
    setMessage(null)
    try {
      await bloquerJoueur(voisin.id, client)
      onFermer()
    } catch (erreur) {
      console.warn('quartier: blocage refusé', erreur)
      setMessage({ texte: t('ville.quartier.bloquerErreur'), erreur: true })
      setEnCours(null)
    }
  }

  const confirmerSignalement = (motif: MotifSignalement) => {
    const titre = t('ville.quartier.signalerTitre', { nom })
    const annuler = { text: t('commun.annuler'), style: 'cancel' as const }
    // « Autre raison » asks what is going on, in a field of the same alert, on iOS.
    if (motif === 'autre' && Platform.OS === 'ios') {
      Alert.prompt(
        titre,
        t('ville.quartier.signalerDetail'),
        [
          annuler,
          {
            text: t('ville.quartier.signaler'),
            style: 'destructive',
            onPress: (detail?: string) => void envoyerSignalement(motif, detail),
          },
        ],
        'plain-text',
      )
      return
    }
    Alert.alert(titre, t('ville.quartier.signalerCorps'), [
      annuler,
      {
        text: t('ville.quartier.signaler'),
        style: 'destructive',
        onPress: () => void envoyerSignalement(motif),
      },
    ])
  }

  const choisirMotif = () => {
    // A name can only be reported when the house shows one.
    const motifs: MotifSignalement[] = prenom
      ? ['nom', 'harcelement', 'autre']
      : ['harcelement', 'autre']
    const libelles = motifs.map((m) => t(`ville.quartier.motifs.${m}`))
    const titre = t('ville.quartier.motifTitre', { nom })
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: titre,
          options: [...libelles, t('commun.annuler')],
          cancelButtonIndex: motifs.length,
        },
        (i) => {
          const motif = motifs[i]
          if (motif) confirmerSignalement(motif)
        },
      )
      return
    }
    Alert.alert(
      titre,
      undefined,
      motifs.map((motif, i) => ({
        text: libelles[i]!,
        onPress: () => confirmerSignalement(motif),
      })),
      { cancelable: true },
    )
  }

  const confirmerBlocage = () => {
    // A block ends the duel open between the two: said before it happens.
    const corps = voisin.duel_en_cours
      ? t('ville.quartier.bloquerCorpsDuel')
      : t('ville.quartier.bloquerCorps')
    Alert.alert(t('ville.quartier.bloquerTitre', { nom }), corps, [
      { text: t('commun.annuler'), style: 'cancel' },
      { text: t('ville.quartier.bloquer'), style: 'destructive', onPress: () => void bloquer() },
    ])
  }

  const ouvrirMenu = () => {
    // Once reported from this sheet, the report stands: the menu keeps only the block.
    const actions = [
      ...(signale ? [] : [{ libelle: t('ville.quartier.signaler'), faire: choisirMotif }]),
      { libelle: t('ville.quartier.bloquer'), faire: confirmerBlocage, destructive: true },
    ]
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: libelle,
          options: [...actions.map((a) => a.libelle), t('commun.annuler')],
          destructiveButtonIndex: actions.findIndex((a) => a.destructive),
          cancelButtonIndex: actions.length,
        },
        (i) => actions[i]?.faire(),
      )
      return
    }
    Alert.alert(libelle, undefined, [
      ...actions.map((a) => ({
        text: a.libelle,
        style: a.destructive ? ('destructive' as const) : ('default' as const),
        onPress: a.faire,
      })),
      { text: t('commun.annuler'), style: 'cancel' as const },
    ])
  }

  return (
    <FeuilleVille
      onFermer={onFermer}
      onLayout={onLayout}
      actions={
        <BoutonCoin
          sf="ellipsis"
          material="more-horiz"
          libelle={t('ville.quartier.options')}
          onPress={ouvrirMenu}
          desactive={enCours !== null}
        />
      }
    >
      <View style={stylesFiche.fiche}>
        <EnteteFiche
          titre={libelle}
          sousTitre={prenom ? texteAdresse(voisin.adresse) : null}
          reserve={RESERVE_COIN}
        />
        <Statut voisin={voisin} ville={ville} />
        {voisin.competences.length > 0 ? (
          <CarteCompetences
            titre={t('ville.quartier.competences')}
            competences={voisin.competences.map((c) => ({ ...c, scenes: 0 }))}
            limite={3}
          />
        ) : null}
        {voisin.recentes.length > 0 ? <Recentes voisin={voisin} ville={ville} /> : null}
        {message ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[
              typographie.petit,
              styles.message,
              { color: message.erreur ? theme.erreur : theme.texteSecondaire },
            ]}
          >
            {message.texte}
          </Text>
        ) : null}
        {duels && voisin.duel_en_cours ? (
          <Bouton
            libelle={t('ville.quartier.voirDuel')}
            variante="nuit"
            desactive={enCours !== null}
            onPress={() => router.push(`/duel/${voisin.duel_en_cours}`)}
          />
        ) : duels ? (
          <View style={styles.defier}>
            <Bouton
              libelle={t('ville.quartier.defier')}
              desactive={enCours !== null || manque !== null}
              onPress={() =>
                router.push(
                  anonyme
                    ? versCompte('duel')
                    : {
                        pathname: '/duel/nouveau',
                        params: { adversaire: voisin.id, nom: libelle },
                      },
                )
              }
            />
            {anonyme ? (
              <PorteCompte raison="duel" />
            ) : manque ? (
              <SansMaison manque={manque} onReglages={() => router.push('/reglages')} />
            ) : null}
          </View>
        ) : null}
      </View>
    </FeuilleVille>
  )
}

/**
 * Under « Défier », what the person's own house still needs. A hidden house opens Réglages,
 * where its switch is; the first scene is played from the city itself.
 */
function SansMaison({ manque, onReglages }: { manque: ManqueMaison; onReglages: () => void }) {
  const theme = useTheme()
  if (manque === 'cachee') {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={onReglages}
        hitSlop={8}
        style={({ pressed }) => [pressed && { opacity: 0.7 }]}
      >
        <Text style={[typographie.petit, styles.manque, { color: theme.lien }]}>
          {t('ville.quartier.maisonCachee')}
        </Text>
      </Pressable>
    )
  }
  return (
    <Text style={[typographie.petit, styles.manque, { color: theme.texteSecondaire }]}>
      {t('ville.quartier.sansMaison')}
    </Text>
  )
}

/**
 * Where they stand: their best title and the place of its career with the scenes won, the
 * scenes won alone when they hold no title yet, or that they are starting out.
 */
function Statut({ voisin, ville }: { voisin: VoisinVu; ville: MaVille }) {
  const theme = useTheme()
  const carriere = voisin.carriere
    ? ville.carrieres.find((c) => c.cle === voisin.carriere!.cle)
    : undefined
  const titre = carriere ? titreDe(carriere, voisin.accord, voisin.carriere!.rang) : null
  const lieu = carriere ? (ville.lieux.find((l) => l.cle === carriere.lieu)?.nom ?? null) : null
  const victoires =
    voisin.victoires > 0
      ? tNombre(voisin.victoires, 'ville.quartier.victoire', 'ville.quartier.victoires')
      : null
  const ligne = titre ?? victoires ?? t('ville.quartier.debute')
  const detail = titre ? [lieu, victoires].filter(Boolean).join(' · ') || null : null
  const debutant = !titre && !victoires
  return (
    <View style={[stylesFiche.carriere, styles.statut, { backgroundColor: theme.carteDouce }]}>
      <View style={[styles.pastille, { backgroundColor: theme.fond }]}>
        <Icone
          sf={debutant ? 'sparkles' : 'trophy.fill'}
          material={debutant ? 'auto-awesome' : 'emoji-events'}
          taille={16}
          couleur={debutant ? theme.lien : couleurs.or}
        />
      </View>
      <View style={styles.statutCorps}>
        <Text style={[styles.statutTitre, { color: theme.texte }]}>{ligne}</Text>
        {detail ? (
          <Text style={[typographie.petit, { color: theme.texteSecondaire }]}>{detail}</Text>
        ) : null}
      </View>
    </View>
  )
}

/** Their last three wins: the scene, its place and the difficulty it was won at. */
function Recentes({ voisin, ville }: { voisin: VoisinVu; ville: MaVille }) {
  const theme = useTheme()
  return (
    <View style={styles.recentes}>
      <Text style={[styles.etiquette, { color: theme.texteSecondaire }]}>
        {voisin.recentes.length === 1 ? t('ville.quartier.recente') : t('ville.quartier.recentes')}
      </Text>
      {voisin.recentes.map((r) => {
        // The place as its key or as its name: either reads back the name the city gives it.
        const lieu = ville.lieux.find((l) => l.cle === r.lieu || l.nom === r.lieu)?.nom ?? null
        const rang = Math.min(4, Math.max(1, Math.round(r.rang))) as Rang
        return (
          <View
            key={`${r.scenario_id}:${r.joue_le}`}
            style={[styles.recente, { backgroundColor: theme.carte, borderColor: theme.bordure }]}
          >
            <Icone sf="trophy.fill" material="emoji-events" taille={14} couleur={couleurs.or} />
            <View style={styles.recenteCorps}>
              <Text style={[styles.recenteTitre, { color: theme.texte }]} numberOfLines={2}>
                {r.titre}
              </Text>
              <Text style={[typographie.petit, { color: theme.texteSecondaire }]}>
                {[lieu, nomNiveau(rang)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  statut: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  pastille: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statutCorps: { flex: 1, gap: 2 },
  statutTitre: { fontFamily: polices.extraBold, fontSize: 16, lineHeight: 21 },
  recentes: { gap: espaces.xs },
  etiquette: {
    fontFamily: polices.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  recente: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    borderRadius: rayons.l,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  recenteCorps: { flex: 1, gap: 1 },
  recenteTitre: { fontFamily: polices.bold, fontSize: 15, lineHeight: 20 },
  message: { textAlign: 'center' },
  defier: { gap: espaces.xs },
  manque: { textAlign: 'center', paddingHorizontal: espaces.m, paddingVertical: 4 },
})
