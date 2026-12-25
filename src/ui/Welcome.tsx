import { useState } from 'react'

const SEEN = 'welcome-seen'
function seen() {
  try {
    return localStorage.getItem(SEEN) !== null
  } catch {
    return false
  }
}

/** Shown once, over everything, the first time the app is opened. First line of the note is the headline. */
export function Welcome({ note }: { note: string }) {
  const [open, setOpen] = useState(() => !seen())
  if (!open) return null
  const [title, ...rest] = note.split('\n')

  function close() {
    try {
      localStorage.setItem(SEEN, '1')
    } catch {
      /* it will simply show again */
    }
    setOpen(false)
  }

  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-label={title}>
      <h2>{title}</h2>
      {rest.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <button onClick={close}>open</button>
    </div>
  )
}
