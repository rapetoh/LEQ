import type { JeuDe, QuestionTrou, ReponsesJeu } from '@leq/domaine'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { Bouton } from '@/components/ui/Bouton'
import { Icone } from '@/components/ui/Icone'
import { useMinuteries } from '@/hooks/useMinuteries'
import { t } from '@/i18n/fr'
import { melanger } from '@/services/jeux'
import { vibrerErreur, vibrerLeger } from '@/services/vibrations'
import { couleurs, espaces, polices, rayons } from '@/theme/tokens'

import { CadreJeu } from './CadreJeu'

// La phrase à trou: a sentence with a word missing, two to four words to choose from. The word
// chosen goes into the gap; right, it turns green; wrong, it shakes and the right one shows. One
// sentence on why that word, then the next. With a clock, the gap fills itself when time is up.

type Choix = number | null

export function PhraseATrou({
  jeu,
  onFin,
  onQuitter,
}: {
  jeu: JeuDe<'phrase_a_trou'>
  onFin: (reponses: ReponsesJeu, dureeS: number) => void
  onQuitter: () => void
}) {
  // The order of the choices is shuffled once per game; the answer keeps its original index.
  const [ordres] = useState(() => jeu.questions.map((q) => melanger(q.choix.map((_c, i) => i))))
  const minuteries = useMinuteries()
  const [debut] = useState(() => Date.now())
  const [index, setIndex] = useState(0)
  const [choix, setChoix] = useState<Choix[]>([])
  // The clock: when the sentence appeared, and the last tick. What is left is computed from both.
  const [debutQuestion, setDebutQuestion] = useState(() => Date.now())
  const [maintenant, setMaintenant] = useState(() => Date.now())
  const question = jeu.questions[index] as QuestionTrou
  const repondu = choix.length > index
  const choisi = choix[index]
  const chrono = jeu.secondes_par_question > 0
  const restant = Math.max(0, jeu.secondes_par_question - (maintenant - debutQuestion) / 1000)

  // When the clock runs out, the sentence counts as missed.
  useEffect(() => {
    if (!chrono || repondu) return
    const annuler = minuteries.chaque(100, () => {
      const instant = Date.now()
      setMaintenant(instant)
      if (instant - debutQuestion >= jeu.secondes_par_question * 1000) {
        annuler()
        vibrerErreur()
        setChoix((c) => (c.length > index ? c : [...c, null]))
      }
    })
    return annuler
  }, [index, chrono, repondu, debutQuestion, jeu.secondes_par_question, minuteries])

  const repondre = (k: number) => {
    if (repondu) return
    if (k === question.bonne) vibrerLeger()
    else vibrerErreur()
    setChoix((c) => [...c, k])
  }

  const suivante = () => {
    if (index + 1 < jeu.questions.length) {
      const instant = Date.now()
      setDebutQuestion(instant)
      setMaintenant(instant)
      setIndex(index + 1)
      return
    }
    onFin({ mecanique: 'phrase_a_trou', choix }, (Date.now() - debut) / 1000)
  }

  const [avant, apres] = coupe(question.phrase)
  const motDansLeTrou =
    repondu && choisi !== null && choisi !== undefined ? (question.choix[choisi] ?? null) : null
  const juste = repondu && choisi === question.bonne

  return (
    <CadreJeu
      nom={t('jeux.noms.phrase_a_trou')}
      progression={chrono && !repondu ? restant / jeu.secondes_par_question : undefined}
      droite={
        <Text style={styles.position}>
          {t('jeux.question', { n: index + 1, total: jeu.questions.length })}
        </Text>
      }
      onQuitter={onQuitter}
    >
      <View style={styles.contenu}>
        <View style={styles.pastilles} accessibilityElementsHidden>
          {jeu.questions.map((q, i) => (
            <View
              key={i}
              style={[
                styles.pastille,
                i < choix.length && {
                  backgroundColor:
                    choix[i] === q.bonne ? couleurs.vertSurNuit : couleurs.orangeSurNuit,
                },
                i === index && !repondu && styles.pastilleCourante,
              ]}
            />
          ))}
        </View>

        <Phrase
          key={index}
          avant={avant}
          apres={apres}
          mot={motDansLeTrou}
          etat={!repondu ? 'attente' : juste ? 'juste' : 'faux'}
        />

        {repondu ? (
          <View style={styles.explication}>
            <View style={styles.explicationTete}>
              <Icone
                sf={juste ? 'checkmark.circle.fill' : 'arrow.uturn.backward.circle.fill'}
                material={juste ? 'check-circle' : 'undo'}
                taille={18}
                couleur={juste ? couleurs.vertSurNuit : couleurs.orangeSurNuit}
              />
              <Text
                style={[
                  styles.verdict,
                  { color: juste ? couleurs.vertSurNuit : couleurs.orangeSurNuit },
                ]}
              >
                {juste
                  ? question.choix[question.bonne]
                  : choisi === null
                    ? t('jeux.tempsEcouleReponse', { mot: question.choix[question.bonne] ?? '' })
                    : question.choix[question.bonne]}
              </Text>
            </View>
            <Text style={styles.explicationTexte}>{question.explication}</Text>
          </View>
        ) : null}

        <View style={styles.choix}>
          {(ordres[index] ?? []).map((k) => {
            const estBonne = k === question.bonne
            const estChoisi = choisi === k
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityState={{ disabled: repondu, selected: estChoisi }}
                disabled={repondu}
                onPress={() => repondre(k)}
                style={({ pressed }) => [
                  styles.option,
                  pressed && styles.optionPressee,
                  repondu && estBonne && styles.optionJuste,
                  repondu && estChoisi && !estBonne && styles.optionFausse,
                  repondu && !estBonne && !estChoisi && styles.optionEteinte,
                ]}
              >
                <Text
                  style={[
                    styles.optionTexte,
                    repondu && (estBonne || estChoisi) && { color: couleurs.blanc },
                  ]}
                >
                  {question.choix[k]}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {repondu ? (
          <Bouton
            libelle={index + 1 < jeu.questions.length ? t('jeux.suivante') : t('jeux.terminer')}
            onPress={suivante}
            relief
          />
        ) : null}
      </View>
    </CadreJeu>
  )
}

/** The sentence around its gap. A sentence with no gap marker keeps it at the end. */
function coupe(phrase: string): [string, string] {
  const i = phrase.indexOf('___')
  if (i < 0) return [phrase + ' ', '']
  return [phrase.slice(0, i), phrase.slice(i + 3)]
}

/** The sentence and its gap; the chosen word drops into it, a wrong one shakes the card. */
function Phrase({
  avant,
  apres,
  mot,
  etat,
}: {
  avant: string
  apres: string
  mot: string | null
  etat: 'attente' | 'juste' | 'faux'
}) {
  const secousse = useSharedValue(0)
  useEffect(() => {
    if (etat !== 'faux') return
    secousse.set(
      withSequence(
        withTiming(8, { duration: 55 }),
        withTiming(-8, { duration: 55 }),
        withTiming(5, { duration: 55 }),
        withTiming(-5, { duration: 55 }),
        withTiming(0, { duration: 55 }),
      ),
    )
  }, [etat, secousse])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: secousse.get() }] }))

  const couleurTrou =
    etat === 'juste' ? couleurs.vertSurNuit : etat === 'faux' ? couleurs.orangeSurNuit : couleurs.or

  return (
    <Animated.View style={[styles.carte, style]}>
      <Text style={styles.phrase}>
        {avant}
        <Text style={[styles.trou, { color: couleurTrou }]}>{mot ?? '______'}</Text>
        {apres}
      </Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  contenu: { flex: 1, paddingHorizontal: espaces.xl, paddingTop: espaces.l, gap: espaces.l },
  position: { color: couleurs.encre3, fontFamily: polices.bold, fontSize: 12 },
  pastilles: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  pastille: {
    width: 22,
    height: 6,
    borderRadius: 3,
    backgroundColor: couleurs.voile,
  },
  pastilleCourante: { backgroundColor: couleurs.or },
  carte: {
    borderRadius: rayons.xxl,
    padding: espaces.xl,
    backgroundColor: couleurs.voileClair,
    borderWidth: 1,
    borderColor: couleurs.voile,
  },
  phrase: { color: couleurs.blanc, fontFamily: polices.bold, fontSize: 22, lineHeight: 32 },
  trou: { fontFamily: polices.extraBold },
  explication: { gap: 4 },
  explicationTete: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verdict: { fontFamily: polices.extraBold, fontSize: 15 },
  explicationTexte: {
    color: couleurs.encre3,
    fontFamily: polices.medium,
    fontSize: 15,
    lineHeight: 21,
  },
  choix: { gap: espaces.s, marginTop: 'auto' },
  // White keys, like the falling words: they sink a little under the thumb.
  option: {
    minHeight: 60,
    borderRadius: rayons.xl,
    paddingHorizontal: espaces.l,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.blanc,
    borderBottomWidth: 6,
    borderBottomColor: couleurs.socleTouche,
  },
  optionJuste: { backgroundColor: couleurs.vertJeu, borderBottomColor: couleurs.vertJeuSombre },
  optionFausse: { backgroundColor: couleurs.orange, borderBottomColor: couleurs.orangeSocle },
  optionEteinte: { opacity: 0.35 },
  optionPressee: { borderBottomWidth: 2, transform: [{ translateY: 4 }] },
  optionTexte: { color: couleurs.bleuNuit, fontFamily: polices.extraBold, fontSize: 18 },
})
