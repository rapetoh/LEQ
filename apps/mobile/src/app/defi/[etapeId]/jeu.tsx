import {
  evaluerJeuTactile,
  type Jeu,
  type ReponsesJeu,
  type ResultatJeu as Resultat,
} from '@leq/domaine'
import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DefilementVerre } from '@/components/ui/DefilementVerre'
import { useBarreEtatClaire } from '@/components/BarreEtat'
import { EcranChargement, EcranErreur } from '@/components/EcransEtat'
import { BonOrdre } from '@/components/jeux/BonOrdre'
import { MotsTombants } from '@/components/jeux/MotsTombants'
import { PhraseATrou } from '@/components/jeux/PhraseATrou'
import { ResultatJeu } from '@/components/jeux/ResultatJeu'
import { Bouton } from '@/components/ui/Bouton'
import { t } from '@/i18n/fr'
import { envoyerPartie, nouvellePartie, useSuiviPartie, type PartieAEnvoyer } from '@/services/jeux'
import { CLE_CARTE, CLE_ETAPE_DU_JOUR, useBrief } from '@/services/parcours'
import { invaliderProgres } from '@/services/progres'
import { vibrerSucces } from '@/services/vibrations'
import { FondSombre } from '@/theme/FondSombre'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices } from '@/theme/tokens'
import { allerAOnglet } from '@/services/onglets'

// A game played by tapping, from the first word to the result. The result is computed here and
// shown at once; the game is sent as an attempt and the step moves when the server, scoring the
// same answers, says so. A step already validated can be played again for the pleasure of it:
// nothing is sent then.

export default function PartieJeu() {
  const params = useLocalSearchParams<{ etapeId?: string }>()
  const etapeId = typeof params.etapeId === 'string' ? params.etapeId : null
  const brief = useBrief(etapeId)
  const router = useRouter()
  // A new key replays the game from the start, shuffled again.
  const [manche, setManche] = useState(0)
  const [fin, setFin] = useState<{ resultat: Resultat; partie: PartieAEnvoyer | null } | null>(null)

  if (brief.isPending) return <EcranChargement />
  if (brief.isError || !brief.data || !brief.data.defi.jeu) {
    return (
      <EcranErreur
        message={brief.error?.message ?? t('defi.introuvable')}
        reessayer={() => void brief.refetch()}
      />
    )
  }
  const { defi, etape } = brief.data
  const jeu = defi.jeu as Jeu
  const entrainement = etape.statut === 'validee'
  const quitter = () => router.back()

  const terminer = (reponses: ReponsesJeu, dureeS: number) => {
    const resultat = evaluerJeuTactile(jeu, reponses)
    if (resultat.reussi) vibrerSucces()
    setFin({
      resultat,
      partie: entrainement ? null : nouvellePartie(etape.id, reponses, dureeS, new Date()),
    })
  }

  if (fin) {
    return (
      <Fin
        jeu={jeu}
        resultat={fin.resultat}
        partie={fin.partie}
        points={defi.points}
        onRejouer={() => {
          setFin(null)
          setManche((m) => m + 1)
        }}
        onContinuer={() => allerAOnglet('aujourdhui')}
      />
    )
  }

  switch (jeu.mecanique) {
    case 'mots_tombants':
      return <MotsTombants key={manche} jeu={jeu} onFin={terminer} onQuitter={quitter} />
    case 'phrase_a_trou':
      return <PhraseATrou key={manche} jeu={jeu} onFin={terminer} onQuitter={quitter} />
    case 'bon_ordre':
      return <BonOrdre key={manche} jeu={jeu} onFin={terminer} onQuitter={quitter} />
    default:
      // Played out loud: the recorder is the game.
      return <EcranErreur message={t('defi.introuvable')} reessayer={quitter} />
  }
}

function Fin({
  jeu,
  resultat,
  partie,
  points,
  onRejouer,
  onContinuer,
}: {
  jeu: Jeu
  resultat: Resultat
  partie: PartieAEnvoyer | null
  points: number
  onRejouer: () => void
  onContinuer: () => void
}) {
  const theme = useTheme()
  useBarreEtatClaire()
  const insets = useSafeAreaInsets()
  const clientRequetes = useQueryClient()
  const [envoi, setEnvoi] = useState<'en_cours' | 'envoye' | 'echec'>(
    partie ? 'en_cours' : 'envoye',
  )
  const suivi = useSuiviPartie(partie?.id ?? null, envoi === 'envoye')

  // Sent once when the game ends; « Réessayer l'envoi » sends again.
  useEffect(() => {
    if (!partie) return
    envoyerPartie(partie).then(
      () => setEnvoi('envoye'),
      () => setEnvoi('echec'),
    )
  }, [partie])

  const reessayer = () => {
    if (!partie) return
    setEnvoi('en_cours')
    envoyerPartie(partie).then(
      () => setEnvoi('envoye'),
      () => setEnvoi('echec'),
    )
  }

  const termine = suivi.data?.termine === true
  useEffect(() => {
    if (!termine) return
    void clientRequetes.invalidateQueries({ queryKey: CLE_ETAPE_DU_JOUR })
    void clientRequetes.invalidateQueries({ queryKey: CLE_CARTE })
    invaliderProgres(clientRequetes)
  }, [termine, clientRequetes])

  const valide = suivi.data?.resultat === 'etape_validee'

  return (
    <FondSombre>
      <DefilementVerre
        nuit
        style={{ backgroundColor: theme.hero }}
        contentContainerStyle={[
          styles.contenu,
          { paddingTop: insets.top + espaces.xxl, paddingBottom: insets.bottom + espaces.xl },
        ]}
      >
        <View style={styles.milieu}>
          <View style={styles.haut}>
            <Text style={styles.nom}>{t(`jeux.noms.${jeu.mecanique}`)}</Text>
            <ResultatJeu
              mecanique={jeu.mecanique}
              resultat={resultat}
              {...(jeu.mecanique === 'mots_tombants' ? { vies: jeu.vies } : {})}
            />
          </View>

          <View style={styles.etat}>
            {!partie ? (
              <Text style={styles.etatTexte}>{t('jeux.entrainement')}</Text>
            ) : envoi === 'echec' ? (
              <>
                <Text style={styles.etatTexte}>{t('jeux.envoiEchoue')}</Text>
                <Bouton libelle={t('jeux.reessayer')} variante="secondaire" onPress={reessayer} />
              </>
            ) : !termine ? (
              <View style={styles.attente}>
                <ActivityIndicator color={couleurs.or} />
                <Text style={styles.etatTexte}>{t('jeux.enregistrement')}</Text>
              </View>
            ) : valide ? (
              <Text style={[styles.etatTexte, styles.valide]}>{t('jeux.valide', { points })}</Text>
            ) : (
              <Text style={styles.etatTexte}>{t('jeux.nonValide')}</Text>
            )}
          </View>
        </View>

        <View style={styles.actions}>
          <Bouton
            libelle={resultat.reussi ? t('jeux.continuer') : t('jeux.rejouer')}
            onPress={resultat.reussi ? onContinuer : onRejouer}
            desactive={!!partie && resultat.reussi && !termine && envoi !== 'echec'}
          />
          <Bouton
            libelle={resultat.reussi ? t('jeux.rejouer') : t('jeux.continuer')}
            variante="secondaire"
            onPress={resultat.reussi ? onRejouer : onContinuer}
          />
        </View>
      </DefilementVerre>
    </FondSombre>
  )
}

const styles = StyleSheet.create({
  contenu: { flexGrow: 1, paddingHorizontal: espaces.xl, gap: espaces.xl },
  milieu: { flex: 1, justifyContent: 'center', gap: espaces.xl },
  haut: { alignItems: 'center', gap: espaces.l },
  nom: {
    color: couleurs.or,
    fontFamily: polices.extraBold,
    fontSize: 12,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  etat: { alignItems: 'center', gap: espaces.s, minHeight: 48 },
  attente: { flexDirection: 'row', alignItems: 'center', gap: espaces.s },
  etatTexte: {
    color: couleurs.encre3,
    fontFamily: polices.semiBold,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  valide: { color: couleurs.or, fontFamily: polices.extraBold },
  actions: { gap: espaces.s },
})
