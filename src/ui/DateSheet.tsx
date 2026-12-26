import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const HEIGHT = 40 // one row of a wheel, as in styles.css
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (d: Date) => d.toLocaleDateString('en-CA') // YYYY-MM-DD on this phone's clock
export const longDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

type Props = {
  /** Nothing can have been watched before it aired. */
  min: string | null
  /** The date it has now; today when there is none. */
  value?: string | null
  /** Others logged at the same moment, which can move along with this one. */
  together?: { all: string; one: string; min: string | null; onlyOne?: boolean }
  onPick: (watchedAt: string, all: boolean) => void
  /** The day is not known: nothing is made up in its place. */
  onForget?: (all: boolean) => void
  onClose: () => void
}

/** When something was watched: a sheet from the bottom with three wheels, today already chosen. */
export function DateSheet({ min, value, together, onPick, onForget, onClose }: Props) {
  const now = new Date()
  const [at, setAt] = useState(() => {
    const d = value ? new Date(value) : new Date()
    return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() }
  })
  const [all, setAll] = useState(!!together && !together.onlyOne)

  const least = all && together ? together.min : min
  const first = least ? Number(least.slice(0, 4)) : 1950
  const years = Array.from({ length: now.getFullYear() - first + 1 }, (_, i) => first + i)
  // The wheels stop at today: nothing has been watched tomorrow.
  const months = at.y === now.getFullYear() ? MONTHS.slice(0, now.getMonth() + 1) : MONTHS
  const m = Math.min(at.m, months.length - 1)
  const current = at.y === now.getFullYear() && m === now.getMonth()
  const length = current ? now.getDate() : new Date(at.y, m + 1, 0).getDate()
  const days = Array.from({ length }, (_, i) => i + 1)
  const d = Math.min(at.d, length)
  const chosen = day(new Date(at.y, m, d, 12))
  // Outside what is possible, the nearest possible day is taken, and the button says which.
  const limited = least && chosen < least ? least : chosen > day(now) ? day(now) : chosen
  const today = limited === day(now)
  // Noon, so the day stays the same in either time zone. Today keeps the time it is.
  const picked = today ? now : new Date(`${limited}T12:00:00`)

  return createPortal(
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="When did you watch?" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-top">
          <button onClick={onClose}>Cancel</button>
          <strong>When did you watch?</strong>
          <button className="confirm" onClick={() => onPick(picked.toISOString(), all)}>
            Save
          </button>
        </div>
        {together && (
          <div className="segmented">
            <button aria-pressed={all} onClick={() => setAll(true)}>
              {together.all}
            </button>
            <button aria-pressed={!all} onClick={() => setAll(false)}>
              {together.one}
            </button>
          </div>
        )}
        <div className="wheels">
          <Wheel label="Month" items={months} index={m} onIndex={(m) => setAt({ ...at, m })} />
          <Wheel label="Day" items={days} index={d - 1} onIndex={(i) => setAt({ ...at, d: i + 1 })} />
          <Wheel
            label="Year"
            items={years}
            index={Math.max(0, years.indexOf(at.y))}
            onIndex={(i) => setAt({ ...at, y: years[i] })}
          />
        </div>
        <p className="sheet-note">
          {least && chosen < least ? `It aired on ${longDate(picked)}` : today ? 'Today' : longDate(picked)}
        </p>
        {onForget && (
          <button className="forget" onClick={() => onForget(all)}>
            Don’t remember
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}

type WheelProps = { label: string; items: (string | number)[]; index: number; onIndex: (index: number) => void }

function Wheel({ label, items, index, onIndex }: WheelProps) {
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = list.current!
    if (Math.round(el.scrollTop / HEIGHT) !== index) el.scrollTop = index * HEIGHT
  }, [index, items.length])
  return (
    <div
      className="wheel"
      role="listbox"
      aria-label={label}
      ref={list}
      onScroll={(event) => {
        const next = Math.max(0, Math.min(items.length - 1, Math.round(event.currentTarget.scrollTop / HEIGHT)))
        if (next !== index) onIndex(next)
      }}
    >
      {items.map((item, i) => (
        <button key={item} role="option" aria-selected={i === index} onClick={() => onIndex(i)}>
          {item}
        </button>
      ))}
    </div>
  )
}
