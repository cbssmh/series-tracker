// Diary and activity lines: episodes of one show watched on one day share a line.
import { diary, type Entry } from './progress'
import type { Position, Review, Show, Watch } from './types'

export type Row = {
  day: Date
  showId: number
  season: number
  label: string
  /** Watched before: a later viewing. */
  again: boolean
  entries: Entry[]
}

/** "E3", "E3–E5" for a run, "E1, E4" otherwise. */
export function episodeLabel(numbers: number[]): string {
  const runs: number[][] = []
  for (const n of [...numbers].sort((a, b) => a - b)) {
    const run = runs.at(-1)
    if (run && n === run[run.length - 1] + 1) run.push(n)
    else runs.push([n])
  }
  return runs.map((r) => (r.length > 1 ? `E${r[0]}–E${r.at(-1)}` : `E${r[0]}`)).join(', ')
}

/** "S1 E1–E8 · S2 E1". A season with every episode in is just "S1", and a run of them "S1–S9". */
function seasonsLabel(watches: Position[], show?: Show): string {
  const parts: string[] = []
  let run: number[] = []
  const flush = () => {
    if (run.length) parts.push(run.length > 1 ? `S${run[0]}–S${run.at(-1)}` : `S${run[0]}`)
    run = []
  }
  for (const number of [...new Set(watches.map((w) => w.season))].sort((a, b) => a - b)) {
    const seen = watches.filter((w) => w.season === number).map((w) => w.episode)
    const listed = show?.seasons.find((s) => s.number === number)?.episodes
    if (listed?.length && listed.every((e) => seen.includes(e.number))) {
      if (run.length && number !== run[run.length - 1] + 1) flush()
      run.push(number)
    } else {
      flush()
      parts.push(`S${number} ${episodeLabel(seen)}`)
    }
  }
  flush()
  return parts.join(' · ')
}

export function rows(watches: Watch[], shows: Show[] = []): Row[] {
  return diary(watches).flatMap(({ day, entries }) => {
    const groups = new Map<string, Entry[]>()
    for (const e of entries) {
      const key = `${e.showId}/${e.round ?? 1}`
      groups.set(key, [...(groups.get(key) ?? []), e])
    }
    return [...groups.values()].map((group) => ({
      day,
      showId: group[0].showId,
      season: group[0].season,
      again: (group[0].round ?? 1) > 1,
      label: seasonsLabel(group, shows.find((show) => show.id === group[0].showId)),
      entries: group,
    }))
  })
}

/** The other person's ratings that belong on a line: the season it finished, and on the newest line the series. */
export function theirRatings(row: Row, lines: Row[], shows: Show[], reviews: Review[], mine = false): Review[] {
  const of = (season: number) => reviews.find((r) => r.mine === mine && r.showId === row.showId && r.season === season)
  const newest = lines.find((l) => l.showId === row.showId) === row
  return [newest ? of(0) : undefined, ...finales(row, shows).map(of)].filter((r): r is Review => !!r)
}

/** Seasons whose last episode is on this line. */
export function finales(row: Row, shows: Show[]): number[] {
  const show = shows.find((s) => s.id === row.showId)
  return (show?.seasons ?? [])
    .filter((s) => row.entries.some((e) => e.season === s.number && e.episode === s.episodes.at(-1)?.number))
    .map((s) => s.number)
}

/** Shows recorded with no watch date, by the day they were put in; each show once. */
export function additions(watches: Watch[]): { at: string; showIds: number[] }[] {
  const first = new Map<number, string>()
  for (const w of watches) {
    if (w.watchedAt || !w.loggedAt) continue
    const known = first.get(w.showId)
    if (!known || Date.parse(w.loggedAt) < Date.parse(known)) first.set(w.showId, w.loggedAt)
  }
  const days = new Map<string, { at: string; showIds: number[] }>()
  for (const [showId, at] of [...first].sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]) || a[0] - b[0])) {
    const day = new Date(at).toDateString()
    const group = days.get(day)
    if (group) group.showIds.push(showId)
    else days.set(day, { at, showIds: [showId] })
  }
  return [...days.values()]
}
