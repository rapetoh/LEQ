import type { Jeu, ReponsesJeu } from '@leq/domaine'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { EcranChargement, EcranErreur } from '@/components/EcransEtat'
import { EcranPrise } from '@/components/EcranPrise'
import { Vies } from '@/components/jeux/CadreJeu'
import { t } from '@/i18n/fr'
import { useConfiguration } from '@/services/configuration'
import { useBrief } from '@/services/parcours'
import { surtitreFormat } from '@/services/rythme'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

// B4 · L'enregistrement d'un défi: the diagnostic recorder, parameterised by the défi.
// The text format shows its text first, the long format runs its preparation. A game played out
// loud draws its subject here, shows it with the lives or the three words, and sends what was
// drawn with the take so the analysis can score the game.
export default function PriseDefi() {
  const params = useLocalSearchParams<{ etapeId?: string }>()
  const etapeId = typeof params.etapeId === 'string' ? params.etapeId : null
  const brief = useBrief(etapeId)
  const configuration = useConfiguration()
  const router = useRouter()
  // Drawn once per visit: leaving and coming back draws again.
  const [tirage] = useState(() => Math.random())

  if (brief.isPending) return <EcranChargement />
  if (brief.isError || !brief.data) {
    return (
      <EcranErreur
        message={brief.error?.message ?? t('defi.introuvable')}
        reessayer={() => void brief.refetch()}
      />
    )
  }
  const { defi, etape } = brief.data
  const dureeMin = Math.min(configuration.data?.duree_etape_min_s ?? 20, defi.duree_max_s)
  const jeu = defi.format === 'jeu' ? defi.jeu : null

  if (jeu && (jeu.mecanique === 'sans_euh' || jeu.mecanique === 'mots_imposes')) {
    const partie = preparerPartie(jeu, tirage)
    return (
      <EcranPrise
        type="etape"
        etapeId={etape.id}
        surtitre={t('jeux.surtitre', { nom: t(`jeux.noms.${jeu.mecanique}`) })}
        titre={defi.titre}
        consigne=""
        dureeMin={Math.round(jeu.duree_s * 0.8)}
        dureeMax={jeu.duree_s + 10}
        jeu={partie.reponses}
        enTete={<EnTeteVocal jeu={jeu} sujet={partie.sujet} mots={partie.mots} />}
        onTerminee={(id) => router.replace(`/analyse/${id}`)}
        onAnnuler={() => router.back()}
      />
    )
  }

  return (
    <EcranPrise
      type="etape"
      etapeId={etape.id}
      surtitre={surtitreFormat(defi.format, defi.duree_max_s)}
      titre={defi.titre}
      consigne={defi.consigne}
      encouragement={t('prise.ecouteCalme')}
      dureeMin={dureeMin}
      dureeMax={defi.duree_max_s}
      texteALire={defi.format === 'texte' ? defi.texte_a_lire : null}
      preparationS={defi.format === 'long' ? defi.duree_preparation_s : null}
      plan={defi.plan}
      onTerminee={(id) => router.replace(`/analyse/${id}`)}
      onAnnuler={() => router.back()}
    />
  )
}

function preparerPartie(
  jeu: Extract<Jeu, { mecanique: 'sans_euh' | 'mots_imposes' }>,
  tirage: number,
): { reponses: ReponsesJeu; sujet: string; mots: readonly string[] } {
  if (jeu.mecanique === 'sans_euh') {
    const sujet = Math.min(jeu.sujets.length - 1, Math.floor(tirage * jeu.sujets.length))
    return { reponses: { mecanique: 'sans_euh', sujet }, sujet: jeu.sujets[sujet] ?? '', mots: [] }
  }
  const serie = Math.min(jeu.series.length - 1, Math.floor(tirage * jeu.series.length))
  const tiree = jeu.series[serie]
  return {
    reponses: { mecanique: 'mots_imposes', serie },
    sujet: tiree?.sujet ?? '',
    mots: tiree?.mots ?? [],
  }
}

/** The subject drawn, big, then the lives or the three words. */
function EnTeteVocal({
  jeu,
  sujet,
  mots,
}: {
  jeu: Extract<Jeu, { mecanique: 'sans_euh' | 'mots_imposes' }>
  sujet: string
  mots: readonly string[]
}) {
  return (
    <View style={styles.carte}>
      <Text style={styles.etiquette}>{t('jeux.tonSujet')}</Text>
      <Text style={styles.sujet}>{sujet}</Text>
      {jeu.mecanique === 'sans_euh' ? (
        <View style={styles.ligne}>
          <Vies restantes={jeu.vies} total={jeu.vies} />
          <Text style={styles.rappel}>{t('jeux.rappelVies')}</Text>
        </View>
      ) : (
        <>
          <Text style={[styles.etiquette, styles.espace]}>{t('jeux.motsAPlacer')}</Text>
          <View style={styles.mots}>
            {mots.map((mot) => (
              <View key={mot} style={styles.mot}>
                <Text style={styles.motTexte}>{mot}</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  carte: {
    borderRadius: rayons.xxl,
    padding: espaces.l,
    gap: espaces.xs,
    backgroundColor: couleurs.voileClair,
    borderWidth: 1,
    borderColor: couleurs.voile,
    marginHorizontal: espaces.xs,
  },
  etiquette: {
    color: couleurs.or,
    fontFamily: polices.extraBold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  espace: { marginTop: espaces.xs },
  sujet: { color: couleurs.blanc, fontFamily: polices.extraBold, fontSize: 21, lineHeight: 27 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: espaces.s, marginTop: espaces.xs },
  rappel: {
    flex: 1,
    color: couleurs.encre3,
    fontFamily: polices.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  mots: { flexDirection: 'row', flexWrap: 'wrap', gap: espaces.xs },
  mot: {
    borderRadius: rayons.pilule,
    paddingHorizontal: espaces.m,
    paddingVertical: 6,
    backgroundColor: couleurs.voile,
    borderWidth: 1.5,
    borderColor: couleurs.or,
  },
  motTexte: { color: couleurs.blanc, fontFamily: polices.extraBold, fontSize: 16 },
})
