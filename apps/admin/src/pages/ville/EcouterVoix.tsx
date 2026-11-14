import { useEffect, useRef, useState } from 'react'

import { fr } from '../../fr'
import { ecouterVoix } from '../../services/ville'
import styles from './Ville.module.css'

const t = fr.ville.personnages.ecoute

type Etat = 'repos' | 'chargement' | 'lecture' | 'erreur'

/**
 * The voice chosen in the select, heard before it is saved: one line in that voice. Each voice is
 * fetched once per dialog, so hearing it again, or going back to it, is instant.
 */
export function EcouterVoix({ voix, texte }: { voix: string; texte: string }) {
  // The state belongs to the voice it was reached with: another voice in the select starts at rest.
  const [lu, setLu] = useState<{ voix: string; etat: Etat }>({ voix, etat: 'repos' })
  const etat: Etat = lu.voix === voix ? lu.etat : 'repos'
  const setEtat = (e: Etat) => setLu({ voix, etat: e })
  const lecteur = useRef<HTMLAudioElement | null>(null)
  const sons = useRef(new Map<string, string>())

  // A new voice in the select stops the one still playing.
  useEffect(() => {
    lecteur.current?.pause()
  }, [voix])

  useEffect(() => {
    const cache = sons.current
    return () => {
      lecteur.current?.pause()
      for (const url of cache.values()) URL.revokeObjectURL(url)
    }
  }, [])

  async function jouer() {
    if (etat === 'lecture') {
      lecteur.current?.pause()
      setEtat('repos')
      return
    }
    const cle = `${voix}|${texte}`
    try {
      let url = sons.current.get(cle)
      if (!url) {
        setEtat('chargement')
        url = URL.createObjectURL(await ecouterVoix(voix, texte))
        sons.current.set(cle, url)
      }
      lecteur.current?.pause()
      const audio = new Audio(url)
      lecteur.current = audio
      audio.onended = () => setEtat('repos')
      await audio.play()
      setEtat('lecture')
    } catch {
      setEtat('erreur')
    }
  }

  return (
    <>
      <button
        type="button"
        className={`bouton bouton-secondaire ${styles.ecouter}`}
        disabled={etat === 'chargement'}
        aria-busy={etat === 'chargement'}
        onClick={() => void jouer()}
      >
        {etat === 'lecture' ? <Carre /> : <HautParleur />}
        {etat === 'lecture' ? t.arreter : t.ecouter}
      </button>
      {etat === 'erreur' ? (
        <p className={`erreur-champ ${styles.ecouteErreur}`} role="alert">
          {t.erreur}
        </p>
      ) : null}
    </>
  )
}

function HautParleur() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Carre() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
    </svg>
  )
}
