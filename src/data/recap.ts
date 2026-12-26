// The numbers behind the year-end recap. Pure, so they can be tested without a screen.
import { airedEpisodes, everMine, everPartner, minutes } from './progress'
import type { Library, Show, Watch } from './types'

/** December looks back on its own year; the rest of the time on the last one finished. */
export const recapYear = (now: Date) => (now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1)

/** The way in is there while people look back: December and January. */
export const recapOpen = (now: Date) => now.getMonth() === 11 || now.getMonth() === 0

/** A watch dated in another year is not this year's. Undated ones count: their show was picked. */
const inYear = (year: number) => (w: Watch) => !w.watchedAt || new Date(w.watchedAt).getFullYear() === year

/**
 * Shows to tick for a year: anything not dated to another one. Many are added with no date
 * at all, and ticking the odd one off is easier than ticking all of them on.
 */
export function watchedIn(watches: Watch[], year: number): number[] {
  return [...new Set(watches.filter(inYear(year)).map((w) => w.showId))]
}

function tally(values: string[]): { name: string; n: number }[] {
  const count = new Map<string, number>()
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1)
  return [...count].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
}

export function recapStats(library: Library, shows: Show[], today: string, year: number) {
  const ids = new Set(shows.map((s) => s.id))
  const watched = everMine(library).filter((w) => ids.has(w.showId))
  const seen = new Set(watched.map((w) => `${w.showId}/${w.season}/${w.episode}`))

  const decades = tally(shows.flatMap((s) => (s.year ? [String(Math.floor(s.year / 10) * 10)] : [])))
  const from = Math.min(1990, ...decades.map((d) => Number(d.name)))
  const to = Math.max(2020, ...decades.map((d) => Number(d.name)))

  const mine = library.reviews.filter((r) => r.mine)
  const five = shows.filter((s) => {
    const whole = mine.find((r) => r.showId === s.id && r.season === 0 && r.rating)
    // A rating for the whole series decides; without one, any season counts.
    return whole ? whole.rating === 5 : mine.some((r) => r.showId === s.id && r.rating === 5)
  })
  const finished = shows.filter((s) => {
    const aired = airedEpisodes(s, today)
    return aired.length > 0 && aired.every((a) => seen.has(`${s.id}/${a.season}/${a.episode}`))
  })

  return {
    shows: shows.length,
    minutes: minutes(watched.filter(inYear(year)), shows),
    countries: tally(shows.flatMap((s) => s.countries ?? [])),
    genres: tally(shows.flatMap((s) => s.genres ?? [])).slice(0, 3),
    decades: decades.length
      ? Array.from({ length: (to - from) / 10 + 1 }, (_, i) => {
          const year = from + i * 10
          return { year, n: decades.find((d) => Number(d.name) === year)?.n ?? 0 }
        })
      : [],
    five,
    finished,
  }
}

export type Recap = ReturnType<typeof recapStats>

/** The shows we both watched that year. No times or ratings: this is not a contest. */
export function together(library: Library, picks: number[], year: number): Show[] {
  const theirs = new Set(library.partnerPicks?.length ? library.partnerPicks : watchedIn(everPartner(library), year))
  const shows = [...library.shows, ...(library.partnerShows ?? [])]
  return shows.filter((s, i) => theirs.has(s.id) && picks.includes(s.id) && shows.findIndex((o) => o.id === s.id) === i)
}
