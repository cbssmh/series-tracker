import { useEffect, useState } from 'react'

/** A lock is only an icon until it is tapped. */
export function Lock({ name }: { name: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setOpen(false), 3000)
    return () => clearTimeout(timer)
  }, [open])
  return (
    <span className="lock">
      <button
        aria-label="Locked"
        onClick={(event) => {
          event.stopPropagation()
          setOpen(!open)
        }}
      >
        🔒
      </button>
      {open && (
        <span className="lock-note" role="status">
          Watch this far to see what {name} thought.
        </span>
      )}
    </span>
  )
}
