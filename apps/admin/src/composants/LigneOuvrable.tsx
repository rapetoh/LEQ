import type { ReactNode } from 'react'

/**
 * The title of a row that opens on a click anywhere on it. The button is the title itself,
 * stretched over the row by `.ligne-ouvrir::after`; the row carries `.ligne-ouvrable`. A switch
 * or a link inside the row stays on top of it and keeps its own click.
 *
 * It replaced a « Modifier » button on every row: thirteen identical buttons down the subjects of
 * the Arène said nothing the row could not say by opening.
 */
export function Ouvrir({
  onClick,
  children,
  className = '',
}: {
  onClick: () => void
  children: ReactNode
  className?: string | undefined
}) {
  return (
    <button type="button" className={`ligne-ouvrir ${className}`} onClick={onClick}>
      {children}
    </button>
  )
}

/** The arrow at the end of a row that opens. */
export function Chevron() {
  return (
    <svg className="ligne-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M9 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
