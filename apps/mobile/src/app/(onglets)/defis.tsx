import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { CarteVide } from '@/components/CarteVide'
import { NoeudDefi } from '@/components/carte/NoeudDefi'
import { EnteteEcran } from '@/components/EnteteEcran'
import { Bouton } from '@/components/ui/Bouton'
import { Carte } from '@/components/ui/Carte'
import { Os, Squelette } from '@/components/ui/Squelette'
import { Degrade } from '@/components/ui/Degrade'
import { Icone } from '@/components/ui/Icone'
import { t } from '@/i18n/fr'
import {
  RAYON_COURANT,
  RAYON_NOEUD,
  disposerNoeuds,
  gaucheEtiquette,
  hauteurCarte,
  tracer,
} from '@/services/carteVue'
import { useActualisation } from '@/services/actualisation'
import { useCarte, useObjectifsActes, type ActeCarte, type EtapeCarte } from '@/services/parcours'
import { chiffreRomain, compterReleves, destinationNoeud } from '@/services/rythme'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, rayons, typographie } from '@/theme/tokens'

// H1 · Défis, the map of acts, as the mockup draws it: the mist on top (a bleu nuit banner
// with a lock), the current act as a land with a winding path and its nodes, the acts won
// folded at the bottom in "or". The orange node opens the brief; a folded act opens H4.

export default function Defis() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const espaceBarre = useEspaceBarreOnglets()
  const carte = useCarte()
  const releves = carte.data ? compterReleves(carte.data) : null
  // Top to bottom: the mist, the land, the acts won. Only the next act shows under the mist,
  // as the mockup draws it: a wall of locked banners is a wall, not a horizon.
  const tries = carte.data ? [...carte.data].sort((a, b) => b.ordre - a.ordre) : []
  const premierAVenir = [...tries].reverse().find((a) => a.statut === 'a_venir')
  const actes = tries.filter((a) => a.statut !== 'a_venir' || a.id === premierAVenir?.id)

  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={actualisation}
          onRefresh={() => void actualiser()}
          tintColor={theme.lien}
        />
      }
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[styles.contenu, { paddingBottom: espaceBarre }]}
    >
      <EnteteEcran
        titre={t('carte.titre')}
        droite={
          releves ? (
            <Text style={[typographie.etiquette, { color: theme.texteSecondaire }]}>
              {t(releves.faits <= 1 ? 'carte.releve' : 'carte.releves', releves)}
            </Text>
          ) : undefined
        }
      />
      <View style={styles.sections}>
        {carte.isPending ? (
          <Squelette style={styles.sections}>
            <Os hauteur={56} rayon={rayons.pilule} />
            <Os hauteur={560} rayon={rayons.hero} />
          </Squelette>
        ) : carte.isError ? (
          <Carte style={styles.bloc}>
            <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
              {t('erreurs.generique')}
            </Text>
            <Bouton
              libelle={t('commun.reessayer')}
              variante="secondaire"
              onPress={() => void carte.refetch()}
            />
          </Carte>
        ) : actes.length === 0 ? (
          <CarteVide phrase={t('carte.vide')} />
        ) : (
          actes.map((acte) =>
            acte.statut === 'a_venir' ? (
              <Brume key={acte.id} acte={acte} />
            ) : acte.statut === 'traverse' ? (
              <ActeTraverse key={acte.id} acte={acte} />
            ) : (
              <Contree key={acte.id} acte={acte} />
            ),
          )
        )}
      </View>
    </ScrollView>
  )
}

function Brume({ acte }: { acte: ActeCarte }) {
  return (
    <View style={[styles.bandeau, { backgroundColor: couleurs.bleuNuit }]}>
      <Icone sf="lock.fill" material="lock" taille={18} couleur="#5f7ba3" />
      <Text style={[typographie.etiquette, styles.bandeauTitre, { color: couleurs.blanc }]}>
        {t('carte.acte', { acte: chiffreRomain(acte.numero), titre: acte.titre })}
      </Text>
      <Text style={[typographie.etiquette, { color: couleurs.encre2 }]}>
        {t('carte.sousLaBrume')}
      </Text>
    </View>
  )
}

function ActeTraverse({ acte }: { acte: ActeCarte }) {
  const router = useRouter()
  const faits = acte.etapes.filter((e) => e.statut === 'validee').length
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('carte.acte', { acte: chiffreRomain(acte.numero), titre: acte.titre })}
      onPress={() => router.push(`/acte/${acte.id}`)}
    >
      <View style={[styles.bandeau, { backgroundColor: couleurs.or }]}>
        <View style={styles.coche}>
          <Icone sf="checkmark" material="check" taille={12} couleur={couleurs.or} />
        </View>
        <Text style={[typographie.etiquette, styles.bandeauTitre, { color: couleurs.bleuNuit }]}>
          {t('carte.acte', { acte: chiffreRomain(acte.numero), titre: acte.titre })}
        </Text>
        <Text style={[typographie.etiquette, { color: '#7a4d00' }]}>
          {t('carte.traverse', { faits, total: acte.etapes.length })}
        </Text>
      </View>
    </Pressable>
  )
}

/** The current act: a land with the winding path and one node per step. */
function Contree({ acte }: { acte: ActeCarte }) {
  const router = useRouter()
  const [largeur, setLargeur] = useState(0)
  const objectifs = useObjectifsActes()
  const objectif = objectifs.data?.get(acte.ordre) ?? null
  // One more point than steps: the end of the act, its reward, waits at the end of the road.
  const indexCourant = acte.etapes.findIndex((e) => e.statut === 'disponible')
  const points = disposerNoeuds(acte.etapes.length + 1, largeur, indexCourant)
  const finFait = indexCourant === -1 ? points.length : indexCourant + 1
  const hauteur = hauteurCarte(acte.etapes.length + 1, indexCourant > 0)
  const faits = acte.etapes.filter((e) => e.statut === 'validee').length
  const total = acte.etapes.length

  return (
    <View
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      style={[styles.contree, { height: hauteur }]}
    >
      <Degrade de={couleurs.bleuDoux} a={couleurs.bleuDouxClair} rayon={rayons.hero} id="contree" />
      <View
        style={[
          styles.rond,
          {
            width: 160,
            height: 160,
            top: -30,
            right: -40,
            backgroundColor: 'rgba(255, 189, 89, 0.18)',
          },
        ]}
      />
      <View
        style={[
          styles.rond,
          {
            width: 180,
            height: 180,
            bottom: -50,
            left: -30,
            backgroundColor: 'rgba(17, 77, 168, 0.08)',
          },
        ]}
      />
      {/* The act's own page: every challenge of it, with what each take measured. */}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/acte/${acte.id}`)}
        style={styles.contreeTitres}
      >
        <Text style={[typographie.etiquette, styles.majuscules, { color: '#4a7fd4' }]}>
          {t('carte.enCoursMajuscules', { acte: chiffreRomain(acte.numero) })}
        </Text>
        <View style={styles.titreActe}>
          <Text style={[typographie.titreCarte, { color: couleurs.bleu }]}>
            {acte.sous_titre ?? acte.titre}
          </Text>
          <Icone sf="chevron.right" material="chevron-right" taille={16} couleur={couleurs.bleu} />
        </View>
        {objectif ? (
          <Text style={[typographie.petit, { color: couleurs.bleu }]}>{objectif}</Text>
        ) : null}
        {total > 0 ? (
          <View style={styles.progression}>
            <View style={styles.piste}>
              <View
                style={[styles.remplissage, { width: `${Math.round((faits / total) * 100)}%` }]}
              />
            </View>
            <Text style={[typographie.etiquette, { color: couleurs.bleu }]}>
              {t('carte.progression', { faits, total })}
            </Text>
          </View>
        ) : null}
      </Pressable>
      {largeur > 0 && points.length > 0 ? (
        <>
          <Svg
            width={largeur}
            height={hauteur}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <Path
              d={tracer(points)}
              stroke="#c3d3ec"
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray="1 16"
              fill="none"
            />
            <Path
              d={tracer(points.slice(0, finFait))}
              stroke={couleurs.or}
              strokeWidth={8}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
          {acte.etapes.map((etape, i) => {
            const p = points[i]
            return p ? (
              <Noeud key={etape.id} etape={etape} x={p.x} y={p.y} largeur={largeur} />
            ) : null
          })}
          {points[total] ? (
            <FinActe
              x={points[total].x}
              y={points[total].y}
              largeur={largeur}
              atteinte={total > 0 && faits === total}
            />
          ) : null}
        </>
      ) : acte.etapes.length === 0 ? (
        <Text style={[typographie.corps, styles.vide, { color: couleurs.encre }]}>
          {t('carte.vide')}
        </Text>
      ) : null}
    </View>
  )
}

function Noeud({
  etape,
  x,
  y,
  largeur,
}: {
  etape: EtapeCarte
  x: number
  y: number
  largeur: number
}) {
  const router = useRouter()
  const destination = destinationNoeud(etape)
  const courant = etape.statut === 'disponible'
  const fait = etape.statut === 'validee'
  const rayon = courant ? RAYON_COURANT : RAYON_NOEUD
  // A challenge already done opens its feedback: the map was the one place it could not be
  // found again.
  // A game opens its brief instead: one played by tapping has no feedback to show, and the
  // brief offers to play it again.
  const retour =
    fait && etape.tentative_validante_id && etape.defi.format !== 'jeu'
      ? etape.tentative_validante_id
      : null
  const ouvrable =
    destination !== 'aucune' || retour !== null || (fait && etape.defi.format === 'jeu')
  const ouvrir = () => {
    if (retour) router.push(`/retour/${retour}`)
    else if (fait && etape.defi.format === 'jeu') router.push(`/defi/${etape.id}`)
    else if (destination !== 'aucune')
      router.push(
        destination === 'rattrapage' ? `/defi/${etape.id}/rattrapage` : `/defi/${etape.id}`,
      )
  }
  return (
    <View style={[styles.noeud, { left: gaucheEtiquette(x, largeur, 220), top: y - rayon }]}>
      <NoeudDefi etape={etape} ouvrable={ouvrable} onOuvrir={ouvrir} />
    </View>
  )
}

/** The end of the act: a trophy at the end of the road, gold once every step is done. */
function FinActe({
  x,
  y,
  largeur,
  atteinte,
}: {
  x: number
  y: number
  largeur: number
  atteinte: boolean
}) {
  return (
    <View
      style={[styles.noeud, { left: gaucheEtiquette(x, largeur, 220), top: y - RAYON_NOEUD }]}
      accessibilityLabel={t(atteinte ? 'carte.finActeAtteinte' : 'carte.finActe')}
    >
      <View style={[styles.coffreSocle, atteinte && { backgroundColor: '#d99b32' }]} />
      <View style={[styles.coffre, atteinte && { backgroundColor: couleurs.or }]}>
        <Icone
          sf="trophy.fill"
          material="emoji-events"
          taille={30}
          couleur={atteinte ? couleurs.bleuNuit : '#b3c0d6'}
        />
      </View>
      <View style={styles.etiquette}>
        <Text
          style={[typographie.etiquette, { color: atteinte ? couleurs.bleuNuit : couleurs.encre2 }]}
        >
          {t(atteinte ? 'carte.finActeAtteinte' : 'carte.finActe')}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  titreActe: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  contenu: {},
  sections: { paddingHorizontal: espaces.xl, gap: espaces.s },
  bloc: { gap: espaces.m },
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: rayons.xxl,
  },
  bandeauTitre: { flex: 1, fontSize: 13.5, letterSpacing: 0 },
  coche: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: couleurs.bleuNuit,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contree: { borderRadius: 24, overflow: 'hidden' },
  rond: { position: 'absolute', borderRadius: 100 },
  contreeTitres: { position: 'absolute', top: 14, left: 18, gap: 2 },
  majuscules: { textTransform: 'uppercase', letterSpacing: 1 },
  vide: { padding: espaces.l, paddingTop: 64 },
  noeud: { position: 'absolute', alignItems: 'center', width: 220 },
  progression: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  piste: {
    width: 120,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(17, 77, 168, 0.12)',
    overflow: 'hidden',
  },
  remplissage: { height: '100%', borderRadius: 5, backgroundColor: couleurs.or },
  coffreSocle: {
    position: 'absolute',
    top: 6,
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: '#c9d4e6',
  },
  coffre: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: '#e6ecf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  etiquette: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.blanc,
    maxWidth: 170,
    shadowColor: couleurs.bleuNuit,
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
})
