import { useEffect, useRef, useState } from 'react'

// The browser's microphone, for Rebecca's dictation. Opus in WebM where the browser has it
// (Chrome, Firefox), AAC in MP4 otherwise (Safari); the server's transcription reads both.

/** Five minutes is far more than a dictation needs, and keeps the upload small. */
const DUREE_MAX_S = 300

export type EtatEnregistreur = 'repos' | 'enCours' | 'pret' | 'refuse'

function typeMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) =>
    MediaRecorder.isTypeSupported(t),
  )
}

export function useEnregistreur() {
  const [etat, setEtat] = useState<EtatEnregistreur>('repos')
  const [duree, setDuree] = useState(0)
  const [audio, setAudio] = useState<Blob | null>(null)
  const enregistreur = useRef<MediaRecorder | null>(null)
  const minuteur = useRef<ReturnType<typeof setInterval> | null>(null)

  function liberer() {
    if (minuteur.current) clearInterval(minuteur.current)
    minuteur.current = null
    enregistreur.current?.stream.getTracks().forEach((piste) => piste.stop())
  }

  useEffect(() => () => liberer(), [])

  async function demarrer() {
    let flux: MediaStream
    try {
      flux = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setEtat('refuse')
      return
    }
    const mime = typeMime()
    const media = new MediaRecorder(flux, mime ? { mimeType: mime } : undefined)
    const morceaux: Blob[] = []
    media.ondataavailable = (e) => {
      if (e.data.size > 0) morceaux.push(e.data)
    }
    media.onstop = () => {
      liberer()
      setAudio(new Blob(morceaux, { type: media.mimeType || mime || 'audio/webm' }))
      setEtat('pret')
    }
    enregistreur.current = media
    setAudio(null)
    setDuree(0)
    media.start()
    setEtat('enCours')
    const debut = Date.now()
    minuteur.current = setInterval(() => {
      const ecoule = Math.floor((Date.now() - debut) / 1000)
      setDuree(ecoule)
      if (ecoule >= DUREE_MAX_S) media.stop()
    }, 250)
  }

  function arreter() {
    if (enregistreur.current?.state === 'recording') enregistreur.current.stop()
  }

  function effacer() {
    setAudio(null)
    setDuree(0)
    setEtat('repos')
  }

  return { etat, duree, audio, demarrer, arreter, effacer }
}

/** 0:07, 1:24: the clock of a recording. */
export function horloge(secondes: number): string {
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`
}
