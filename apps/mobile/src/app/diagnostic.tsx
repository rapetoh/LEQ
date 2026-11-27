import { randomUUID } from 'expo-crypto'
import { File } from 'expo-file-system'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Titre } from '@/components/ui/Titre'
import { useMinuteries } from '@/hooks/useMinuteries'
import { usePorteMicro } from '@/hooks/usePorteMicro'
import { AudioDebat } from '@/services/debatAudio'
import { MicroJeu } from '@/services/microJeu'
import { LeqEcoute } from '../../modules/leq-ecoute'
import { SuiviMots } from '@/services/mots'
import { enregistrement } from '@/services/enregistrement'
import { demanderMicro, lireEtatMicro } from '@/services/micro'
import { supabase } from '@/services/supabase'
import {
  demanderRetour,
  jugerPhrase,
  repliquer,
  tourDebat,
  voixDeLigne,
} from '@/services/ville/donnees'
import { useTheme } from '@/theme/ThemeProvider'
import { espaces, typographie } from '@/theme/tokens'

// Development-only screen (EXPO_PUBLIC_ECRAN_INITIAL=/diagnostic): runs the whole recording
// chain and prints what each step answers, on screen and in the Metro log. It found the iOS
// encoder refusing 16 kHz on 2026-09-11. No route links to it.

const DUREE_TEST_MS = 3000
const DUREE_JEU_MS = 15000
// 2400 samples of 16-bit silence, one chunk of Rétor's voice at 24 kHz.
const SILENCE_BASE64 = btoa(String.fromCharCode(...new Uint8Array(4800)))

export default function Diagnostic() {
  const theme = useTheme()
  usePorteMicro()
  const minuteries = useMinuteries()
  const insets = useSafeAreaInsets()
  const [lignes, setLignes] = useState<string[]>([])

  useEffect(() => {
    let actif = true
    // What the sequence holds open, so leaving the screen hands it back: its waits stop for good.
    let debat: AudioDebat | null = null
    let micro: MicroJeu | null = null
    const dire = (texte: string) => {
      console.log(`[diagnostic] ${texte}`)
      if (actif) setLignes((courantes) => [...courantes, texte])
    }
    void (async () => {
      try {
        // La Ville's server (2026-11-01): the judge of phrases, a character's reply, a debate
        // turn and a written line spoken, with this session, against the deployed server.
        const { data: scenes } = await supabase
          .from('scenarios')
          .select('id, cle')
          .in('cle', ['coq', 'marchander_fauteuil', 'debat_bus_gratuits'])
        const idScene = (cle: string) =>
          scenes?.find((x) => x.cle === cle)?.id as string | undefined
        const mesurer = async <T,>(nom: string, f: () => Promise<T>) => {
          const t0 = Date.now()
          try {
            const r = await f()
            dire(`ville : ${nom} en ${Date.now() - t0} ms : ${JSON.stringify(r).slice(0, 220)}`)
          } catch (e) {
            dire(`ÉCHEC ville : ${nom} : ${e instanceof Error ? e.message : String(e)}`)
          }
        }
        const coq = idScene('coq')
        if (coq) {
          await mesurer('juge, pièce dite', () =>
            jugerPhrase({
              scenarioId: coq,
              etape: 1,
              contexte: [],
              phrase:
                'monsieur le président fernand chante tous les matins depuis deux mille quinze',
            }),
          )
          await mesurer('juge, rien de cité', () =>
            jugerPhrase({
              scenarioId: coq,
              etape: 1,
              contexte: [],
              phrase: 'et puis franchement ce coq est très gentil',
            }),
          )
          await mesurer('voix', () => voixDeLigne('retor', 'Objection ! Monsieur le président.'))
          // The written retour of a scene (2026-11-12): a plea that cites one piece, hesitates and
          // wanders, against the deployed server. The answer is printed whole.
          const t0 = Date.now()
          try {
            const r = await demanderRetour({
              scenario_id: coq,
              rang: 1,
              issue: 'perdue',
              lignes: [
                { texte: 'Citée : Fernand chante depuis 2015', ok: true },
                { texte: 'Manquée : Le règlement du lotissement', ok: false },
              ],
              etapes: [
                {
                  index: 1,
                  mecanique: 'plaider',
                  gagnee: false,
                  phrases: [
                    { t: 2, texte: 'monsieur le président mon client fernand est un coq' },
                    { t: 7, texte: 'du coup il chante tous les matins depuis deux mille quinze' },
                    { t: 14, texte: 'les voisins sont arrivés en deux mille vingt et un' },
                    { t: 23, texte: 'et puis franchement ce coq est très gentil' },
                    { t: 29, texte: 'je vous demande de le laisser chanter' },
                  ],
                  cites: ['depuis_2015'],
                  tirage: [],
                  parole_s: 25,
                  mots_par_minute: 120,
                  silences: [{ t: 18.5, duree: 4.2 }],
                  bequilles: [{ t: 7, mot: 'du coup' }],
                },
              ],
            })
            dire(`ville : retour en ${Date.now() - t0} ms`)
            dire(`bilan : ${r.bilan}`)
            for (const m of [...r.forces, ...r.a_reprendre])
              dire(`moment ${m.t} s : ${m.titre} « ${m.citation} » ${m.explication}`)
            if (r.levier) dire(`levier : ${r.levier.titre}. ${r.levier.conseil}`)
          } catch (e) {
            dire(`ÉCHEC ville : retour : ${e instanceof Error ? e.message : String(e)}`)
          }
          // « Le ton juste » (2026-11-05): the same words in two tones must not sound alike. The
          // addresses go to the log, where their length and loudness are compared.
          for (const ton of [
            'Voix forte et aiguë, débit rapide, agacée, presque criée, sans aucune pause.',
            'Voix grave et posée, volume moyen, débit lent, une pause nette après chaque phrase.',
          ]) {
            const t0 = Date.now()
            try {
              const url = await voixDeLigne(
                'retor',
                "On s'assoit, on sort le cahier rouge. Je compte jusqu'à trois.",
                ton,
              )
              console.log(`[diagnostic] ton ${ton.slice(0, 12)} : ${url}`)
              dire(`ville : ton « ${ton.slice(0, 18)} » en ${Date.now() - t0} ms`)
            } catch (e) {
              dire(`ÉCHEC ville : ton : ${e instanceof Error ? e.message : String(e)}`)
            }
          }
        } else dire('ÉCHEC ville : scène coq introuvable')
        const fauteuil = idScene('marchander_fauteuil')
        if (fauteuil)
          await mesurer('réplique', async () => {
            const r = await repliquer({
              scenarioId: fauteuil,
              etape: 0,
              historique: [],
              phrase:
                "il est joli mais l'assise est usée et il faudra le retapisser, je vous en propose cent dix euros",
              dernier: false,
            })
            return { ...r, audio: r.audio ? `${r.audio.length} car.` : null }
          })
        const bus = idScene('debat_bus_gratuits')
        if (bus)
          await mesurer('débat', async () => {
            const r = await tourDebat({
              scenarioId: bus,
              etape: 0,
              historique: [],
              phrase:
                'les bus gratuits rendent la ville à tout le monde, et les autres villes qui l’ont fait ont vu la fréquentation doubler',
            })
            return { ...r, audio: r.audio ? `${r.audio.length} car.` : null }
          })

        dire(`état du micro : ${await lireEtatMicro()}`)
        const etat = await demanderMicro()
        dire(`après demande : ${etat}`)
        if (etat !== 'accorde') return dire('ARRÊT : micro refusé')

        const id = randomUUID()
        let niveaux = 0
        await enregistrement.demarrer(
          id,
          () => {
            niveaux += 1
          },
          () => dire('interruption reçue'),
        )
        dire('démarré')
        await minuteries.attendre(DUREE_TEST_MS)
        dire(`durée vue : ${enregistrement.duree().toFixed(2)} s, ${niveaux} trames de niveau`)

        const prise = await enregistrement.arreter()
        const fichier = new File(prise.chemin)
        const taille = fichier.exists ? fichier.size : 0
        dire(`arrêté : ${prise.duree_s.toFixed(2)} s, ${taille} octets`)
        if (fichier.exists) fichier.delete()
        dire(taille > 0 ? 'OK : la chaîne d’enregistrement fonctionne' : 'ÉCHEC : fichier vide')

        // The face-à-face's own audio: session claim, voice context, queue source, microphone
        // frames, one chunk of silence queued as Rétor's voice, then everything handed back.
        // Added 2026-09-17 after the queue source's `start()` threw on every phone.
        debat = new AudioDebat()
        let trames = 0
        await debat.demarrer(
          () => {
            trames += 1
          },
          (etat) => dire(`face-à-face : interruption ${etat}`),
        )
        dire('face-à-face : audio démarré')
        debat.ecouter(true)
        debat.jouer(SILENCE_BASE64)
        await minuteries.attendre(1500)
        await debat.arreter()
        dire(`face-à-face : ${trames} trames de micro en 1,5 s`)
        dire(
          trames > 0 ? 'OK : l’audio du face-à-face fonctionne' : 'ÉCHEC : aucune trame de micro',
        )

        // The voice games' listening (2026-10-24): the engine on the microphone's frames, and
        // the words when the phone can recognise them. Speak, or play a recording near the Mac.
        dire(`jeu : module de mots ${LeqEcoute ? 'présent' : 'absent'}`)
        if (LeqEcoute) dire(`jeu : français disponible ${String(await LeqEcoute.disponible())}`)
        if (LeqEcoute) dire(`jeu : ${await LeqEcoute.etat()}`)
        micro = new MicroJeu()
        const suivi = new SuiviMots()
        micro.ecoute.surEvenement((e) => {
          if (e.type !== 'syllabe') dire(`jeu : ${e.type} à ${e.t.toFixed(2)} s`)
        })
        await micro.demarrer({ mots: true, surTexte: (texte) => suivi.recevoir(texte) })
        dire(`jeu : écoute démarrée, mots ${micro.motsDisponibles ? 'oui' : 'non'}`)
        await minuteries.attendre(DUREE_JEU_MS)
        const voix = micro.ecoute.etat()
        await micro.arreter()
        dire(
          `jeu : parole ${voix.paroleS.toFixed(1)} s, niveau ${voix.volumeParoleDb?.toFixed(0) ?? '?'} dB, mélodie ${voix.melodieDemiTons?.toFixed(1) ?? '?'}`,
        )
        dire(`jeu : mots « ${suivi.texte()} »`)
      } catch (erreur) {
        dire(`ÉCHEC : ${erreur instanceof Error ? erreur.message : String(erreur)}`)
        await enregistrement.annuler().catch(() => undefined)
      }
    })()
    return () => {
      actif = false
      void enregistrement.annuler().catch(() => undefined)
      void debat?.arreter()
      void micro?.arreter()
    }
  }, [minuteries])

  return (
    <ScrollView
      style={{ backgroundColor: theme.fond }}
      contentContainerStyle={[styles.contenu, { paddingTop: insets.top + espaces.xl }]}
    >
      <Titre niveau="ecran">Diagnostic</Titre>
      {lignes.map((ligne, i) => (
        <Text key={`${i}-${ligne}`} style={[typographie.corps, { color: theme.texte }]}>
          {ligne}
        </Text>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  contenu: { paddingHorizontal: espaces.xl, paddingBottom: espaces.xxl, gap: espaces.xs },
})
