// Diary and activity lines: episodes of one show watched on one day share a line.
import { diary, type Entry } from './progress'
import type { Watch } from './types'

export type Row = { day: Date; showId: number; season: number; label: string; entries: Entry[] }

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
      const key = String(e.showId)
      groups.set(key, [...(groups.get(key) ?? []), e])
    }
    return [...groups.values()].map((group) => ({
      day,
      showId: group[0].showId,
      season: group[0].season,
      label: [...new Set(group.map((e) => e.season))]
        .sort((a, b) => a - b)
        .map((s) => `S${s} ${episodeLabel(group.filter((e) => e.season === s).map((e) => e.episode))}`)
        .join(' · '),
      entries: group,
    }))
  })
}
