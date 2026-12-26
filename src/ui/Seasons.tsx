import { useLayoutEffect, useRef } from 'react'

/** Up to this many seasons share the width; more are swiped through. */
const FIT = 5
const WIDE = 64 // one season when swiped, as in styles.css

/** The season switch: a segmented control whose light tile slides to the chosen one. */
export function Seasons({ numbers, chosen, onPick }: { numbers: number[]; chosen: number; onPick: (season: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const at = Math.max(0, numbers.indexOf(chosen))
  const swiped = numbers.length > FIT

  // Opening on a late season brings it into view.
  useLayoutEffect(() => {
    const el = box.current
    if (el && swiped) el.scrollLeft = at * WIDE - (el.clientWidth - WIDE) / 2
    // Only on opening: a tap is on a season already in view.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (numbers.length < 2) return null
  return (
    <div className="seasons" aria-label="Season" ref={box}>
      <div style={{ width: swiped ? numbers.length * WIDE : '100%' }}>
        <i style={{ width: `${100 / numbers.length}%`, transform: `translateX(${at * 100}%)` }} />
        {numbers.map((n) => (
          <button key={n} aria-pressed={n === chosen} onClick={() => onPick(n)}>
            S{n}
          </button>
        ))}
      </div>
    </div>
  )
}
