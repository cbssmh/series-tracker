import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const HEIGHT = 40 // one row of a wheel, as in styles.css
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (d: Date) => d.toLocaleDateString('en-CA') // YYYY-MM-DD on this phone's clock
export const longDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

type Props = {
  /** Nothing can have been watched before it aired. */
  min: string | null
  onPick: (watchedAt: string) => void
}

/** When something was watched, without typing. */
export function DateChoice({ min, onPick }: Props) {
  const [earlier, setEarlier] = useState(false)
  // The wheels open downwards, so bring the button under them into view.
  const save = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (earlier) save.current?.scrollIntoView?.({ block: 'nearest' })
  }, [earlier])
  const now = new Date()
  const yesterday = new Date(now.getTime() - 86_400_000)
  const [at, setAt] = useState({ y: now.getFullYear(), m: now.getMonth(), d: now.getDate() })

  const first = min ? Number(min.slice(0, 4)) : 1950
  const years = Array.from({ length: now.getFullYear() - first + 1 }, (_, i) => first + i)
  const length = new Date(at.y, at.m + 1, 0).getDate()
  const days = Array.from({ length }, (_, i) => i + 1)
  const d = Math.min(at.d, length)
  const chosen = day(new Date(at.y, at.m, d, 12))
  // Outside what is possible, the nearest possible day is taken, and the button says which.
  const limited = min && chosen < min ? min : chosen > day(now) ? day(now) : chosen
  // Noon, so the day stays the same in either time zone.
  const noon = new Date(`${limited}T12:00:00`)

  return (
    <div className="date-choice">
      <div className="quick">
        <button onClick={() => onPick(now.toISOString())}>Today</button>
        <button disabled={!!min && day(yesterday) < min} onClick={() => onPick(yesterday.toISOString())}>
          Yesterday
        </button>
        <button aria-expanded={earlier} onClick={() => setEarlier(!earlier)}>
          Earlier
        </button>
      </div>
      {earlier && (
        <>
          <div className="wheels">
            <Wheel label="Month" items={MONTHS} index={at.m} onIndex={(m) => setAt({ ...at, m })} />
            <Wheel label="Day" items={days} index={d - 1} onIndex={(i) => setAt({ ...at, d: i + 1 })} />
            <Wheel
              label="Year"
              items={years}
              index={years.indexOf(at.y)}
              onIndex={(i) => setAt({ ...at, y: years[i] })}
            />
          </div>
          {limited !== chosen && min === limited && <p className="hint">It aired on {longDate(noon)}</p>}
          <button className="watched" ref={save} onClick={() => onPick(noon.toISOString())}>
            Save · {longDate(noon)}
          </button>
        </>
      )}
    </div>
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
