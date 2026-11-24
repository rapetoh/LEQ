import { estParlee, type Mecanique, type Rang } from '@leq/domaine'
import { useRouter } from 'expo-router'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { nombreEntier as formaterEntier } from '@/services/nombres'
import { AnneauProgression } from '@/components/AnneauProgression'
import { useEspaceBarreOnglets } from '@/components/BarreOnglets'
import { Bouton } from '@/components/ui/Bouton'
import { CarteRebeccaAccueil } from '@/components/CarteRebeccaAccueil'
import { useLienReservation } from '@/components/CarteTeteATete'
import { Carte } from '@/components/ui/Carte'
import { Os, Squelette } from '@/components/ui/Squelette'
import { Degrade } from '@/components/ui/Degrade'
import { Icone } from '@/components/ui/Icone'
import { PorteCompte } from '@/components/PorteCompte'
import { CarteCompetences } from '@/components/ville/CarteCompetences'
import { ICONES } from '@/components/ville/FicheLieu'
import { t } from '@/i18n/fr'
import { useActualisation } from '@/services/actualisation'
import { useEstAnonyme } from '@/services/compte'
import { jourDuSujet, useClassement, useMaPrise, useMesDuels, useSujet } from '@/services/arene'
import { useConfiguration, useDrapeaux } from '@/services/configuration'
import { duelAMettreEnAvant, ligneEtat, nomAdversaire } from '@/services/duelVue'
import { nomFormule, useFormules } from '@/services/formules'
import { useEtapeDuJour, useRetour, useCarte } from '@/services/parcours'
import { useDerniereMesure, useProfil } from '@/services/profil'
import { etatSemaine } from '@/services/pointsVue'
import { usePoints, useSerie } from '@/services/progres'
import { useAnnonces, useAteliers } from '@/services/rebecca'
import { useMaVille } from '@/services/ville/donnees'
import { nomNiveau } from '@/services/ville/niveaux'
import { scenesRestantes } from '@/services/ville/voixHaute'
import {
  etatAujourdhui,
  minutesDe,
  numeroActe,
  positionDefi,
  rythmeDeFormule,
} from '@/services/rythme'
import { useTheme } from '@/theme/ThemeProvider'
import { couleurs, espaces, polices, rayons, typographie } from '@/theme/tokens'

// B1 · Aujourd'hui, laid out as the mockup draws it: the greeting and the streak, the card of the
// day in orange; what to work on next beside the points; the week's subject with where the person
// stands in it; the duel that waits for them; and what Rebecca offers this month. With La Ville on,
// the card of the day is the city's scene of the day: Rebecca took the défis out of the app
// (2026-10-24), and a home that opened on a challenge contradicted the tabs below it. Without it,
// the card is the next step of the path. Under it, La Ville on, the last scene played (to replay
// it or move up a level) and the strongest skills (meeting with Rebecca, 2026-11-14: the home is a
// shortcut to where the person stands). Nothing on this screen is a placeholder: a card that has
// nothing to show is not shown.

function dateDuJour(): string {
  const brut = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return brut.charAt(0).toUpperCase() + brut.slice(1)
}

export default function Aujourdhui() {
  const theme = useTheme()
  const { enCours: actualisation, actualiser } = useActualisation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const drapeaux = useDrapeaux()
  const villeActive = drapeaux.data?.ville === true
  const areneActive = drapeaux.data?.arene === true
  const duelsActifs = drapeaux.data?.duels === true
  const sujet = useSujet(areneActive)
  const maPrise = useMaPrise(areneActive ? (sujet.data?.id ?? null) : null)
  const classement = useClassement()
  const duels = useMesDuels(duelsActifs)
  const configuration = useConfiguration()
  const joursSujet = configuration.data?.duree_sujet_arene_jours ?? 7
  const mienne = (classement.data?.classement ?? []).find((ligne) => ligne.moi) ?? null
  const enAvant = duelsActifs ? duelAMettreEnAvant(duels.data ?? []) : null
  const serie = useSerie()
  const points = usePoints()
  const semaine = etatSemaine(points.data)
  const ateliers = useAteliers()
  const prochainAtelier = ateliers.data?.[0] ?? null
  const annonces = useAnnonces()
  const lienReservation = useLienReservation()
  // What the Rebecca card leads with: her next workshop, else her latest announcement, else the
  // hour with her. With none of the three the card is not shown, since it would open on nothing.
  const accrocheRebecca = prochainAtelier
    ? [
        prochainAtelier.titre,
        prochainAtelier.places === null
          ? null
          : prochainAtelier.places === 1
            ? t('rebecca.place')
            : t('rebecca.places', { places: prochainAtelier.places }),
      ]
        .filter(Boolean)
        .join(' · ')
    : (annonces.data?.[0]?.titre ?? (lienReservation !== '' ? t('rebecca.individuelCourt') : null))
  const espaceBarre = useEspaceBarreOnglets()
  const profil = useProfil()
  const prenom = profil.data?.prenom?.trim()
  const derniere = useDerniereMesure()
  const retour = useRetour(derniere.data?.tentative_id ?? null)
  const axes = (retour.data?.evaluation?.axes_travail ?? [])
    .map((axe) => retour.data?.criteres[axe.critere] ?? null)
    .filter((nom): nom is string => nom !== null)
    .slice(0, 2)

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
      contentContainerStyle={[
        styles.contenu,
        { paddingTop: insets.top + espaces.m, paddingBottom: espaceBarre },
      ]}
    >
      <View style={styles.entete}>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[styles.date, { color: theme.texteSecondaire }]}>{dateDuJour()}</Text>
          <Text style={[styles.salut, { color: theme.texte }]} numberOfLines={1}>
            {prenom ? t('aujourdhui.salutation', { prenom }) : t('aujourdhui.salutationSansPrenom')}
          </Text>
        </View>
        <View style={styles.compteurs}>
          {points.data ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('aujourdhui.pointsTotal', {
                points: formaterEntier(points.data.solde),
              })}
              onPress={() => router.push('/recompenses')}
              style={({ pressed }) => [
                styles.compteur,
                { backgroundColor: theme.sombre ? theme.carteDouce : couleurs.bleuDoux },
                pressed && styles.presse,
              ]}
            >
              <Icone sf="bolt.fill" material="bolt" taille={15} couleur={theme.lien} />
              <Text style={[styles.compteurNombre, { color: theme.lien }]}>
                {formaterEntier(points.data.solde)}
              </Text>
            </Pressable>
          ) : null}
          {serie.data ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                serie.data.courante <= 1
                  ? t('aujourdhui.serieLibelleUn', { jours: serie.data.courante })
                  : t('aujourdhui.serieLibelle', { jours: serie.data.courante })
              }
              onPress={() => router.push('/(onglets)/progres')}
              style={({ pressed }) => [
                styles.compteur,
                {
                  backgroundColor:
                    serie.data.courante > 0
                      ? theme.sombre
                        ? theme.carteDouce
                        : couleurs.orangeDoux
                      : theme.carteDouce,
                },
                pressed && styles.presse,
              ]}
            >
              <Icone
                sf="flame.fill"
                material="local-fire-department"
                taille={16}
                couleur={serie.data.courante > 0 ? couleurs.orange : theme.texteTertiaire}
              />
              <Text
                style={[
                  styles.compteurNombre,
                  { color: serie.data.courante > 0 ? couleurs.rouge : theme.texteSecondaire },
                ]}
              >
                {t('aujourdhui.serieJours', { jours: serie.data.courante })}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {drapeaux.isPending ? (
        <Squelette>
          <Os hauteur={260} rayon={rayons.hero} />
        </Squelette>
      ) : villeActive ? (
        <>
          <CarteSceneDuJour />
          <CarteDerniereScene />
          <CompetencesAccueil onVoirTout={() => router.push('/(onglets)/progres')} />
        </>
      ) : (
        <CarteDuJour />
      )}

      {/* What to work on next, from the last feedback, beside the points. */}
      <View style={styles.rangee}>
        {axes.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              derniere.data ? router.push(`/retour/${derniere.data.tentative_id}`) : undefined
            }
            style={{ flex: 1 }}
          >
            <Carte style={styles.conseil}>
              <Text style={[styles.etiquetteBleue, { color: theme.lien }]}>{t('retour.axes')}</Text>
              <Text style={[styles.conseilTexte, { color: theme.texte }]}>{axes.join(' · ')}</Text>
            </Carte>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('aujourdhui.mesRecompenses')}
          onPress={() => router.push('/recompenses')}
          style={axes.length > 0 ? styles.tuilePoints : { flex: 1 }}
        >
          <Carte style={[styles.points, axes.length === 0 && styles.pointsLarge]}>
            <View style={[styles.disque, { backgroundColor: theme.voixDoux }]}>
              <Icone sf="bolt.fill" material="bolt" taille={17} couleur={couleurs.orange} />
            </View>
            {semaine === 'gain' && points.data ? (
              <>
                <Text style={[styles.pointsValeur, { color: theme.texte }]}>
                  {`+${formaterEntier(points.data.cette_semaine)}`}
                </Text>
                <Text style={[styles.pointsLibelle, { color: theme.texteSecondaire }]}>
                  {t('aujourdhui.cetteSemaine')}
                </Text>
              </>
            ) : (
              <Text
                style={[typographie.petit, styles.pointsVide, { color: theme.texteSecondaire }]}
              >
                {t(
                  semaine === 'vide'
                    ? 'aujourdhui.pointsSemaineVide'
                    : villeActive
                      ? 'aujourdhui.pointsAucunVille'
                      : 'aujourdhui.pointsAucun',
                )}
              </Text>
            )}
          </Carte>
        </Pressable>
      </View>

      {/* The week's subject, when there is one: with none, the card led to an Arena with nothing
          to speak on. */}
      {areneActive && sujet.data ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(onglets)/arene')}
          style={({ pressed }) => [styles.sujetOmbre, pressed && styles.presse]}
        >
          <View style={styles.sujet}>
            <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={rayons.hero} id="sujet" />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.etiquetteOr, { color: couleurs.or }]}>
                {sujet.data
                  ? `${t('aujourdhui.sujetSemaine')} · ${t('arene.jour', { jour: jourDuSujet(sujet.data, joursSujet), total: joursSujet })}`
                  : t('aujourdhui.sujetSemaine')}
              </Text>
              <Text style={styles.sujetTexte} numberOfLines={2}>
                {sujet.data ? `«\u202f${sujet.data.texte}\u202f»` : t('aujourdhui.aucunSujet')}
              </Text>
              {sujet.data ? (
                <Text style={[styles.sujetEtat, { color: couleurs.encre3 }]} numberOfLines={1}>
                  {maPrise.data && maPrise.data.statut !== 'retiree'
                    ? [
                        t('aujourdhui.sujetParle'),
                        mienne
                          ? mienne.votes === 1
                            ? t('aujourdhui.sujetVoteUn')
                            : t('aujourdhui.sujetVotes', { votes: mienne.votes })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : t('aujourdhui.sujetPasParle')}
                </Text>
              ) : null}
            </View>
            {sujet.data ? (
              <AnneauProgression
                progression={jourDuSujet(sujet.data, joursSujet) / joursSujet}
                diametre={48}
                epaisseur={5}
              >
                <Text style={styles.anneauTexte}>{jourDuSujet(sujet.data, joursSujet)}</Text>
              </AnneauProgression>
            ) : (
              <Icone
                sf="chevron.right"
                material="chevron-right"
                taille={16}
                couleur={couleurs.encre3}
              />
            )}
          </View>
        </Pressable>
      ) : null}

      {enAvant ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/duel/${enAvant.duel.id}`)}
          style={({ pressed }) => [pressed && styles.presse]}
        >
          <Carte teinte="sombre" style={styles.duel}>
            <View style={[styles.duelIcone, { backgroundColor: 'rgba(255, 189, 89, 0.18)' }]}>
              <Icone sf="waveform" material="graphic-eq" taille={18} couleur={couleurs.or} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.duelTitre, { color: couleurs.blanc }]} numberOfLines={1}>
                {enAvant.attention === 'a_toi'
                  ? enAvant.duel.adversaire?.prenom
                    ? t('aujourdhui.duelATonTour', { nom: nomAdversaire(enAvant.duel) })
                    : t('aujourdhui.duelATonTourSansNom')
                  : enAvant.attention === 'verdict'
                    ? t('aujourdhui.duelVerdict')
                    : t('aujourdhui.duelEnCours')}
              </Text>
              <Text style={[styles.duelDetail, { color: couleurs.encre3 }]} numberOfLines={1}>
                {enAvant.attention === 'a_toi'
                  ? t('aujourdhui.duelATonTourDetail')
                  : enAvant.attention === 'verdict'
                    ? t('aujourdhui.duelVerdictDetail', { nom: nomAdversaire(enAvant.duel) })
                    : ligneEtat(enAvant.duel)}
              </Text>
            </View>
            <Icone sf="arrow.right" material="arrow-forward" taille={18} couleur={couleurs.blanc} />
          </Carte>
        </Pressable>
      ) : null}

      {accrocheRebecca ? (
        <CarteRebeccaAccueil
          accroche={accrocheRebecca}
          onOuvrir={() => router.push('/aujourdhui/rebecca')}
        />
      ) : null}
    </ScrollView>
  )
}

/**
 * The orange card with La Ville: the city's scene of the day, the one its map shows, with its
 * place, what kind of scene it is, and one tap into it. The streak is said once it holds for the
 * day. When every open scene is won, the card says so and opens the city.
 */
export function CarteSceneDuJour() {
  const theme = useTheme()
  const router = useRouter()
  const ville = useMaVille()
  const serie = useSerie()

  if (ville.isPending) {
    return (
      <Squelette>
        <Os hauteur={260} rayon={rayons.hero} />
      </Squelette>
    )
  }

  if (!ville.data) {
    return (
      <Carte teinte="orange" style={styles.defiAttente}>
        <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
          {t('ville.carte.erreur')}
        </Text>
        <Bouton
          libelle={t('commun.reessayer')}
          variante="secondaire"
          onPress={() => void ville.refetch()}
        />
      </Carte>
    )
  }

  const scene = ville.data.affaire_du_jour
  if (!scene) {
    return (
      <Carte teinte="douce" style={styles.defiAttente}>
        <Text style={[typographie.titreCarte, { color: theme.texte }]}>
          {t('aujourdhui.toutGagne')}
        </Text>
        <Bouton
          libelle={t('aujourdhui.ouvrirVille')}
          variante="secondaire"
          onPress={() => router.push('/(onglets)/ville')}
        />
      </Carte>
    )
  }

  const lieu = ville.data.lieux.find((l) => l.cle === scene.lieu) ?? null
  const activite = ville.data.activites.find((a) => a.id === scene.activite_id) ?? null
  const mecanique = (activite?.mecanique ?? null) as Mecanique | null
  const icone = mecanique ? (ICONES[mecanique] ?? null) : null
  const parlee = mecanique ? estParlee(mecanique) : null
  const validee = serie.data?.validee_aujourdhui === true
  // The tier's spoken scenes are all played today: the scene waits for tomorrow, the city is open.
  const parJour = ville.data.voix_haute?.par_jour ?? 0
  const finie = parlee === true && scenesRestantes(ville.data.voix_haute) === 0

  return (
    <View style={styles.heroOmbre}>
      <View style={styles.hero}>
        <Degrade de={couleurs.orange} a={couleurs.orangeSombre} rayon={rayons.hero} id="feu" />
        <View style={styles.pilules}>
          <View style={styles.pilule}>
            <Text style={[styles.piluleTexte, { color: couleurs.blanc }]}>
              {t('ville.carte.affaireDuJour')}
            </Text>
          </View>
          {lieu ? (
            <View style={[styles.pilule, styles.piluleLieu]}>
              <Text style={[styles.piluleTexte, { color: couleurs.or }]} numberOfLines={1}>
                {lieu.nom}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.heroTitre}>{scene.titre}</Text>
        {scene.accroche ? (
          <Text style={[styles.accroche, { color: couleurs.orangeClair }]} numberOfLines={3}>
            {scene.accroche}
          </Text>
        ) : null}
        {activite ? (
          <View style={styles.genre}>
            {icone ? (
              <Icone sf={icone.sf} material={icone.material} taille={14} couleur={couleurs.blanc} />
            ) : null}
            <Text style={[styles.positionTexte, { color: couleurs.blanc }]} numberOfLines={1}>
              {[
                activite.titre,
                parlee === null
                  ? null
                  : t(parlee ? 'ville.scene.aVoixHaute' : 'ville.scene.sansParler'),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        ) : null}
        {finie ? (
          <>
            <View style={styles.bandeau}>
              <Icone sf="mic.fill" material="mic" taille={14} couleur={couleurs.or} />
              <Text style={[styles.bandeauTexte, { color: couleurs.encreClair, flex: 1 }]}>
                {parJour === 1
                  ? t('ville.voixHaute.epuiseeUne')
                  : t('ville.voixHaute.epuisees', { n: parJour })}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(onglets)/ville')}
              style={({ pressed }) => [styles.lancer, pressed && styles.presse]}
            >
              <Text style={styles.lancerTexte}>{t('aujourdhui.ouvrirVille')}</Text>
              <Icone
                sf="arrow.right"
                material="arrow-forward"
                taille={18}
                couleur={couleurs.rouge}
              />
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityHint={scene.titre}
            onPress={() =>
              router.push({ pathname: '/ville/scene/[id]', params: { id: scene.scenario_id } })
            }
            style={({ pressed }) => [styles.lancer, pressed && styles.presse]}
          >
            <Text style={styles.lancerTexte}>{t('aujourdhui.jeMeLance')}</Text>
            <Icone sf="arrow.right" material="arrow-forward" taille={18} couleur={couleurs.rouge} />
          </Pressable>
        )}
        {validee ? (
          <View style={styles.bandeau}>
            <Icone sf="checkmark" material="check" taille={14} couleur={couleurs.or} />
            <Text style={[styles.bandeauTexte, { color: couleurs.encreClair, flex: 1 }]}>
              {t('aujourdhui.serieValidee')}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  )
}

/**
 * The last scene played these three days, when it is not the scene of the day: replay it after a
 * loss, move up a level after a win. Not shown once it is won at every level, nor when it is a
 * spoken scene and the day's spoken scenes are played.
 */
function CarteDerniereScene() {
  const theme = useTheme()
  const router = useRouter()
  const ville = useMaVille()
  const r = ville.data?.reprendre ?? null
  if (!ville.data || !r) return null
  if (r.scenario_id === ville.data.affaire_du_jour?.scenario_id) return null
  const meilleur = r.meilleur_rang ?? 0
  if (r.issue === 'gagnee' && meilleur >= 4) return null
  const activite = ville.data.activites.find((a) => a.id === r.activite_id) ?? null
  const parlee = activite ? estParlee(activite.mecanique as Mecanique) : false
  if (parlee && scenesRestantes(ville.data.voix_haute) === 0) return null
  const lieu = ville.data.lieux.find((l) => l.cle === r.lieu)?.nom ?? null
  const etat =
    r.issue === 'perdue'
      ? t('aujourdhui.perdueEn', { niveau: nomNiveau(r.rang as Rang) })
      : t('ville.activite.gagneeEn', { niveau: nomNiveau(meilleur as Rang) })
  const action =
    r.issue === 'perdue'
      ? t('ville.resultat.rejouer')
      : t('ville.resultat.niveauSuivant', { niveau: nomNiveau((meilleur + 1) as Rang) })

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={action}
      onPress={() => router.push({ pathname: '/ville/scene/[id]', params: { id: r.scenario_id } })}
      style={({ pressed }) => [pressed && styles.presse]}
    >
      <Carte style={styles.reprendre}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.etiquetteBleue, { color: theme.lien }]}>
            {t('aujourdhui.derniereScene')}
          </Text>
          <Text style={[styles.reprendreTitre, { color: theme.texte }]} numberOfLines={1}>
            {r.titre}
          </Text>
          <Text
            style={[styles.reprendreDetail, { color: theme.texteSecondaire }]}
            numberOfLines={1}
          >
            {[lieu, etat].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <View style={[styles.reprendreAction, { backgroundColor: theme.carteDouce }]}>
          <Text style={[styles.reprendreActionTexte, { color: theme.lien }]} numberOfLines={1}>
            {action}
          </Text>
        </View>
      </Carte>
    </Pressable>
  )
}

/** The three strongest skills of La Ville, once a scene won has made one grow. */
function CompetencesAccueil({ onVoirTout }: { onVoirTout: () => void }) {
  const ville = useMaVille()
  const competences = ville.data?.competences ?? []
  if (!competences.some((c) => c.points > 0)) return null
  return <CarteCompetences competences={competences} limite={3} onVoirTout={onVoirTout} />
}

/** The orange card: the step of the day in its five states. */
export function CarteDuJour() {
  const theme = useTheme()
  const router = useRouter()
  const jour = useEtapeDuJour()
  const anonyme = useEstAnonyme()
  const carte = useCarte()
  const compteAttendu =
    anonyme && (carte.data ?? []).some((acte) => acte.etapes.some((e) => e.statut === 'validee'))
  const formules = useFormules()

  if (jour.isPending) {
    return (
      <Squelette>
        <Os hauteur={300} rayon={rayons.hero} />
      </Squelette>
    )
  }

  if (jour.isError || !jour.data) {
    return (
      <Carte teinte="orange" style={styles.defiAttente}>
        <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>
          {t('aujourdhui.erreurParcours')}
        </Text>
        <Bouton
          libelle={t('commun.reessayer')}
          variante="secondaire"
          onPress={() => void jour.refetch()}
        />
      </Carte>
    )
  }

  const donnees = jour.data
  const etat = etatAujourdhui(donnees)
  const rythme = t(`defi.${rythmeDeFormule(donnees.rythme.limite_etapes)}`)
  const formule = t('defi.formule', {
    formule: nomFormule(formules.data, donnees.formule),
    rythme,
  })
  const limitee = donnees.rythme.limite_etapes > 0

  if (etat.etat === 'defi' && donnees.etape && donnees.defi && donnees.acte) {
    const { etape, defi, acte } = donnees
    const position = positionDefi(
      { ...acte, numero: numeroActe(carte.data, acte.ordre) },
      etape.ordre,
      etape.nb_etapes_acte,
    )
    const cible = etat.rattrapage ? `/defi/${etape.id}/rattrapage` : `/defi/${etape.id}`
    const total = Math.min(etape.nb_etapes_acte, 12)
    return (
      <View style={styles.heroOmbre}>
        <View style={styles.hero}>
          <Degrade de={couleurs.orange} a={couleurs.orangeSombre} rayon={rayons.hero} id="feu" />
          <View style={styles.pilules}>
            <View style={styles.pilule}>
              <Text style={[styles.piluleTexte, { color: couleurs.blanc }]}>
                {defi.format === 'jeu'
                  ? t('jeux.jeuDuJour')
                  : t('aujourdhui.defiDuJour', { minutes: minutesDe(defi.duree_max_s) })}
              </Text>
            </View>
            <View style={styles.pilule}>
              <Text style={[styles.piluleTexte, { color: couleurs.or }]}>
                {t('aujourdhui.points', { points: defi.points })}
              </Text>
            </View>
          </View>
          <Text style={styles.heroTitre}>{defi.titre}</Text>
          <View style={styles.progression} accessibilityLabel={position.acte}>
            {total > 1 ? (
              <View style={styles.pointsActe}>
                {Array.from({ length: total }, (_v, i) => {
                  const ordre = i + 1
                  const courant = ordre === etape.ordre
                  const fait = ordre < etape.ordre
                  return (
                    <View
                      key={ordre}
                      style={[
                        styles.pointActe,
                        courant && styles.pointCourant,
                        {
                          backgroundColor: fait
                            ? couleurs.or
                            : courant
                              ? couleurs.blanc
                              : 'rgba(255, 255, 255, 0.35)',
                        },
                      ]}
                    />
                  )
                })}
              </View>
            ) : null}
            <Text style={[styles.positionTexte, { color: couleurs.orangeClair }]} numberOfLines={1}>
              {position.genre === 'derniere'
                ? t('defi.dernier', { acte: position.acte })
                : t('defi.positionCourte', position)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={defi.titre}
            onPress={() => router.push(cible)}
            style={({ pressed }) => [styles.lancer, pressed && styles.presse]}
          >
            <Text style={styles.lancerTexte}>{t('aujourdhui.jeMeLance')}</Text>
            <Icone sf="arrow.right" material="arrow-forward" taille={18} couleur={couleurs.rouge} />
          </Pressable>
          {compteAttendu ? <PorteCompte raison="parcours" surFondSombre /> : null}
          <View style={styles.bandeau}>
            <Text
              style={[styles.bandeauTexte, { color: couleurs.encreClair, flex: 1 }]}
              numberOfLines={1}
            >
              {formule}
            </Text>
            {limitee ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/defi/limite')}
                hitSlop={8}
              >
                <Text style={[styles.bandeauLien, { color: couleurs.or }]}>
                  {t('defi.enchainer')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    )
  }

  const textes = {
    limite_jour: { titre: t('defi.termine.titre'), corps: t('defi.termine.corps') },
    limite_essais: { titre: t('defi.essaisEpuises.titre'), corps: t('defi.essaisEpuises.corps') },
    parcours_termine: {
      titre: t('defi.parcoursTermine.titre'),
      corps: t('defi.parcoursTermine.corps'),
    },
    aucune_etape: { titre: t('defi.aucuneEtape.titre'), corps: t('defi.aucuneEtape.corps') },
  } as const
  const cle = etat.etat === 'defi' ? 'aucune_etape' : etat.etat
  const texte = textes[cle]

  // The day's step is done: the card celebrates it on bleu nuit, the way the app marks every
  // moment meant to be felt, and says when the next one opens.
  if (cle === 'limite_jour') {
    return (
      <View style={styles.faitOmbre}>
        <View style={styles.fait}>
          <Degrade de={couleurs.bleu} a={couleurs.bleuNuit} rayon={rayons.hero} id="fait" />
          <View style={styles.faitEntete}>
            <View style={styles.faitCoche}>
              <Icone sf="checkmark" material="check" taille={16} couleur={couleurs.bleuNuit} />
            </View>
            <Text style={[styles.etiquetteOr, { color: couleurs.or }]}>
              {t('aujourdhui.defiDuJourCourt')}
            </Text>
          </View>
          <Text style={styles.heroTitre}>{t('aujourdhui.defiFait')}</Text>
          <Text style={[styles.faitCorps, { color: couleurs.encre3 }]}>
            {t('aujourdhui.defiFaitDemain')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(onglets)/defis')}
            style={({ pressed }) => [styles.lancer, pressed && styles.presse]}
          >
            <Text style={[styles.lancerTexte, { color: couleurs.bleu }]}>
              {t('aujourdhui.voirCarte')}
            </Text>
            <Icone sf="arrow.right" material="arrow-forward" taille={18} couleur={couleurs.bleu} />
          </Pressable>
          <View style={[styles.bandeau, { backgroundColor: 'rgba(255, 255, 255, 0.1)' }]}>
            <Text
              style={[styles.bandeauTexte, { color: couleurs.encreClair, flex: 1 }]}
              numberOfLines={1}
            >
              {formule}
            </Text>
            {limitee ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/defi/limite')}
                hitSlop={8}
              >
                <Text style={[styles.bandeauLien, { color: couleurs.or }]}>
                  {t('defi.enchainer')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    )
  }

  return (
    <Carte teinte={cle === 'aucune_etape' ? 'douce' : 'orange'} style={styles.defiAttente}>
      <Text style={[typographie.titreCarte, { color: theme.texte }]}>{texte.titre}</Text>
      <Text style={[typographie.corps, { color: theme.texteSecondaire }]}>{texte.corps}</Text>
      {cle === 'limite_essais' ? (
        <Bouton
          libelle={t('aujourdhui.voirCarte')}
          variante="texte"
          onPress={() => router.push('/(onglets)/defis')}
        />
      ) : null}
      <Text style={[typographie.petit, { color: theme.texteTertiaire }]}>{formule}</Text>
    </Carte>
  )
}

const styles = StyleSheet.create({
  contenu: { paddingHorizontal: espaces.xl, gap: 12 },
  presse: { opacity: 0.85 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: espaces.s, marginBottom: 2 },
  date: { fontFamily: polices.semiBold, fontSize: 12, lineHeight: 16 },
  salut: { fontFamily: polices.extraBold, fontSize: 27, lineHeight: 32, letterSpacing: -0.75 },
  compteurs: { flexDirection: 'row', alignItems: 'center', gap: espaces.xs },
  compteur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: espaces.xs,
    borderRadius: rayons.pilule,
  },
  compteurNombre: { fontFamily: polices.extraBold, fontSize: 14, lineHeight: 18 },
  disque: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The hero card of the day.
  // The glow sits on an outer view: a clipped view clips its own shadow on iOS.
  heroOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.orange,
    shadowOpacity: 0.32,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  hero: {
    gap: 9,
    paddingVertical: 18,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.hero,
    overflow: 'hidden',
  },
  defiAttente: { gap: espaces.m },
  pilules: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  pilule: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.bleuNuit,
  },
  piluleLieu: { flexShrink: 1 },
  accroche: { fontFamily: polices.semiBold, fontSize: 14, lineHeight: 20 },
  genre: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  piluleTexte: {
    textTransform: 'uppercase',
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.95,
  },
  heroTitre: {
    fontFamily: polices.extraBold,
    fontSize: 25,
    lineHeight: 28,
    letterSpacing: -0.7,
    color: couleurs.blanc,
  },
  progression: { flexDirection: 'row', alignItems: 'center', gap: espaces.xs },
  pointsActe: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  pointActe: { width: 8, height: 8, borderRadius: 4 },
  pointCourant: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  positionTexte: { fontFamily: polices.extraBold, fontSize: 11.5, lineHeight: 16, flex: 1 },
  lancer: {
    height: 54,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.l,
    backgroundColor: couleurs.blanc,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lancerTexte: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 20,
    color: couleurs.rouge,
  },
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: espaces.xs,
    paddingHorizontal: espaces.s,
    borderRadius: rayons.s,
    backgroundColor: couleurs.bleuNuit,
  },
  bandeauTexte: { fontFamily: polices.bold, fontSize: 12, lineHeight: 16 },
  bandeauLien: { fontFamily: polices.extraBold, fontSize: 12, lineHeight: 16 },
  // The row under the card.
  rangee: { flexDirection: 'row', gap: 10 },
  conseil: { flex: 1, gap: 5, paddingVertical: 13, paddingHorizontal: 15, borderRadius: rayons.xl },
  etiquetteBleue: {
    textTransform: 'uppercase',
    fontFamily: polices.extraBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.8,
  },
  conseilTexte: { fontFamily: polices.semiBold, fontSize: 13, lineHeight: 18 },
  tuilePoints: { width: 96 },
  points: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 13,
    paddingHorizontal: espaces.xs,
    borderRadius: rayons.xl,
  },
  pointsLarge: { alignItems: 'flex-start', paddingHorizontal: espaces.m },
  pointsValeur: {
    fontFamily: polices.extraBold,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: -0.4,
  },
  pointsLibelle: {
    textTransform: 'uppercase',
    fontFamily: polices.bold,
    fontSize: 9.5,
    lineHeight: 12,
    letterSpacing: 0.76,
    textAlign: 'center',
  },
  pointsVide: { textAlign: 'center' },
  sujetOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.bleu,
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  sujet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.m,
    paddingVertical: espaces.m,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.hero,
    overflow: 'hidden',
  },
  etiquetteOr: {
    textTransform: 'uppercase',
    fontFamily: polices.extraBold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.95,
  },
  sujetTexte: {
    fontFamily: polices.extraBold,
    fontSize: 16,
    lineHeight: 21,
    color: couleurs.blanc,
  },
  sujetEtat: { fontFamily: polices.semiBold, fontSize: 12, lineHeight: 16 },
  anneauTexte: {
    fontFamily: polices.extraBold,
    fontSize: 15,
    lineHeight: 18,
    color: couleurs.blanc,
  },
  faitOmbre: {
    borderRadius: rayons.hero,
    shadowColor: couleurs.bleu,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  fait: {
    gap: 10,
    paddingVertical: 18,
    paddingHorizontal: espaces.l,
    borderRadius: rayons.hero,
    overflow: 'hidden',
  },
  faitEntete: { flexDirection: 'row', alignItems: 'center', gap: espaces.xs },
  faitCoche: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: couleurs.or,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faitCorps: { fontFamily: polices.medium, fontSize: 14, lineHeight: 21 },
  duel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: 14,
    paddingHorizontal: espaces.m,
  },
  duelIcone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duelTitre: { fontFamily: polices.extraBold, fontSize: 14, lineHeight: 18 },
  reprendre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaces.s,
    paddingVertical: 14,
    paddingHorizontal: espaces.l,
  },
  reprendreTitre: { fontFamily: polices.extraBold, fontSize: 15, lineHeight: 20 },
  reprendreDetail: { fontFamily: polices.semiBold, fontSize: 12, lineHeight: 16 },
  reprendreAction: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: rayons.pilule,
    maxWidth: 150,
  },
  reprendreActionTexte: { fontFamily: polices.extraBold, fontSize: 13 },
  duelDetail: { fontFamily: polices.semiBold, fontSize: 12, lineHeight: 16 },
})
