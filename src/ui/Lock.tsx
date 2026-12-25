import { useEffect, useState } from 'react'

/** Theirs, not watched that far yet: blurred like every other spoiler, and explained when tapped. */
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
        aria-label="Hidden spoiler"
        onClick={(event) => {
          event.stopPropagation()
          setOpen(!open)
        }}
      >
        <span className="spoil" aria-hidden="true">
          spoiler
        </span>
      </button>
      {open && (
        <span className="lock-note" role="status">
          Watch this far to see what {name} thought.
        </span>
      )}
    </span>
  )
}
