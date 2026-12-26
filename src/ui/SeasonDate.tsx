import { useState } from 'react'
import type { Position, Watch } from '../data/types'
import { DateSheet, longDate } from './DateSheet'

type Props = {
  /** My watches of the season on screen. */
  watches: Watch[]
  airDate: (episode: number) => string | null
  onDate: (list: Position[], watchedAt: string | null) => void
}

/**
 * When the season was watched. One date can be given to what has none, or moved when all of it
 * was logged at once; days recorded one by one are only changed on their own episode.
 */
export function SeasonDate({ watches, airDate, onDate }: Props) {
  const [asking, setAsking] = useState(false)
  if (!watches.length) return <span />

  const undated = watches.filter((w) => !w.watchedAt)
  const days = watches.flatMap((w) => (w.watchedAt ? [w.watchedAt] : [])).sort()
  const together = !undated.length && new Set(days).size === 1
  const list = undated.length ? undated : together ? watches : []

  const first = days.length ? longDate(new Date(days[0])) : ''
  const last = days.length ? longDate(new Date(days.at(-1)!)) : ''
  const label = !days.length
    ? 'No date'
    : undated.length
      ? `${undated.length} without a date`
      : first === last
        ? first
        : `${first} – ${last}`

  if (!list.length) return <span>{label}</span>

  function set(watchedAt: string | null) {
    setAsking(false)
    onDate(list.map((w) => ({ season: w.season, episode: w.episode })), watchedAt)
  }

  return (
    <>
      <button aria-label={`Season date: ${label}`} onClick={() => setAsking(true)}>
        {label} <b aria-hidden="true">›</b>
      </button>
      {asking && (
        <DateSheet
          min={list.map((w) => airDate(w.episode) ?? '').sort().at(-1) || null}
          value={list[0].watchedAt}
          onPick={set}
          onForget={() => set(null)}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  )
}
