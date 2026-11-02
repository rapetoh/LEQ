import { lireEvenement, type Commande } from '@leq/ville/protocole'
import { useEffect, useRef, useState } from 'react'

import { fr } from '../../fr'
import styles from './ApercuVille.module.css'

/**
 * The city's 3D page in an iframe: the very page the phones draw (`@leq/ville/page`), so what
 * Rebecca previews is what people see. It weighs about a megabyte, so it is fetched only on the
 * pages that show it. The page says when it is ready, then draws each command it is given; a
 * command given earlier waits for it. The frame runs scripts and nothing else: the page cannot
 * reach the admin, only post its events back.
 */
export function ApercuVille({
  commande,
  titre,
  portrait = false,
}: {
  /** The scene to draw; a new object draws it again, so callers keep it stable. */
  commande: Commande | null
  /** What the frame shows, for a screen reader. */
  titre: string
  portrait?: boolean
}) {
  const cadre = useRef<HTMLIFrameElement>(null)
  const [page, setPage] = useState<string | null>(null)
  const [pret, setPret] = useState(false)
  const [affiche, setAffiche] = useState(false)
  const [echec, setEchec] = useState(false)
  const afficheRef = useRef(false)

  useEffect(() => {
    let vivant = true
    import('@leq/ville/page')
      .then((module) => {
        if (vivant) setPage(module.default)
      })
      .catch(() => {
        if (vivant) setEchec(true)
      })
    return () => {
      vivant = false
    }
  }, [])

  useEffect(() => {
    const surMessage = (e: MessageEvent) => {
      if (!cadre.current || e.source !== cadre.current.contentWindow) return
      const evenement = lireEvenement(e.data)
      if (!evenement) return
      if (evenement.type === 'pret') setPret(true)
      else if (evenement.type === 'decorPret') {
        afficheRef.current = true
        setAffiche(true)
      }
      // A page that fails before drawing anything shows nothing: say so. Once a decor is drawn,
      // a later error (a font, a texture) leaves it on screen and is not worth a message.
      else if (evenement.type === 'erreur' && !afficheRef.current) setEchec(true)
    }
    window.addEventListener('message', surMessage)
    return () => window.removeEventListener('message', surMessage)
  }, [])

  useEffect(() => {
    if (pret && commande) cadre.current?.contentWindow?.postMessage(commande, '*')
  }, [pret, commande])

  return (
    <div className={`${styles.cadre} ${portrait ? styles.portrait : ''}`}>
      {page && !echec ? (
        <iframe
          ref={cadre}
          className={styles.page}
          title={titre}
          srcDoc={page}
          sandbox="allow-scripts"
        />
      ) : null}
      {echec ? (
        <div className={`${styles.etat} ${styles.erreur}`} role="alert">
          {fr.ville.apercu.erreur}
        </div>
      ) : !affiche ? (
        <div className={styles.etat} role="status">
          <span className={styles.pulsation} aria-hidden="true" />
          {fr.ville.apercu.chargement}
        </div>
      ) : null}
    </div>
  )
}
