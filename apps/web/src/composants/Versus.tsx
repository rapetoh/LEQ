import { useState } from 'react'

import { fr } from '../fr'
import { urlAvatar } from '../services/avatar'

// The two seats of a duel, as the app draws them: the person who sent the link, « VS » in orange,
// and the person reading the page. The reader's seat is a dashed gold ring until they have
// spoken, then a gold ring with a tick. After the verdict the gold and a trophy go to the winner.

export type Personne = { prenom: string | null; avatar: string | null }

type Props = {
  autre: Personne
  /** The reader's seat: still to take, or taken once they have spoken. */
  moi: 'place' | 'parle'
  gagnant?: 'autre' | 'moi' | null
}

export function Versus({ autre, moi, gagnant = null }: Props) {
  const autreGagne = gagnant === 'autre'
  return (
    <div className="versus">
      <div className={autreGagne ? 'siege siege-or' : 'siege'}>
        <Avatar personne={autre} />
        {autreGagne ? <Trophee /> : null}
      </div>
      <span className="vs" aria-hidden="true">
        {fr.duel.vs}
      </span>
      <div
        className={`siege ${moi === 'place' ? 'siege-place' : ''} ${autreGagne ? 'siege-eteint' : 'siege-or'}`}
        role="img"
        aria-label={fr.duel.toi}
      >
        {moi === 'parle' ? <IconeCoche /> : <IconeMicro />}
        {gagnant === 'moi' ? <Trophee /> : null}
      </div>
    </div>
  )
}

function Trophee() {
  return (
    <span className="trophee" aria-hidden="true">
      <svg width="15" height="15" viewBox="0 0 24 24">
        <path
          d="M7 3h10v5a5 5 0 0 1-10 0zM7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8M9 17h6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

/**
 * Their picture when they have one, else the first letter of their name on warm gold, else a
 * plain figure, as in the app. The letter is always drawn and the picture lies on top: a picture
 * that fails leaves it.
 */
function Avatar({ personne }: { personne: Personne }) {
  const [enEchec, setEnEchec] = useState(false)
  const lettre = personne.prenom?.trim().charAt(0).toUpperCase() ?? ''
  const url = enEchec ? null : urlAvatar(personne.avatar)
  return (
    <span className="avatar">
      <span className="avatar-lettre" aria-hidden="true">
        {lettre || <IconePersonne />}
      </span>
      {url ? <img src={url} alt="" onError={() => setEnEchec(true)} /> : null}
      <span className="visuellement-cache">{personne.prenom ?? ''}</span>
    </span>
  )
}

function IconePersonne() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="4" fill="currentColor" />
      <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="currentColor" />
    </svg>
  )
}

function IconeMicro() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path
        d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function IconeCoche() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
