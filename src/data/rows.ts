// Diary and activity lines: episodes of one show watched on one day share a line.
import { diary, type Entry } from './progress'
import type { Review, Show, Watch } from './types'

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

export function rows(watches: Watch[]): Row[] {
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
      label: [...new Set(group.map((e) => e.season))]
        .sort((a, b) => a - b)
        .map((s) => `S${s} ${episodeLabel(group.filter((e) => e.season === s).map((e) => e.episode))}`)
        .join(' · '),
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
