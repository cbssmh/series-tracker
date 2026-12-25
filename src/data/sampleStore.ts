import { localDate } from './progress'
import type { Library, Show, Store, Watch } from './types'

// Made-up shows, kept in memory until the Supabase store exists.
const aired = localDate(new Date(Date.now() - 400 * 86_400_000))
const later = '2999-01-01'
const season = (number: number, count: number, unaired = 0) => ({
  number,
  episodes: Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    airDate: i < count - unaired ? aired : later,
  })),
})

const shows: Show[] = [
  { id: 1, name: 'Harbor Lights', seasons: [season(1, 8), season(2, 10), season(3, 8), season(4, 8)] },
  { id: 2, name: 'The Night Archive', seasons: [season(1, 6), season(2, 6, 3)] },
  { id: 3, name: 'Paper Kingdom', seasons: [season(1, 10)] },
]

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const upTo = (showId: number, s: number, e: number, days: number): Watch[] =>
  shows
    .find((x) => x.id === showId)!
    .seasons.filter((x) => x.number <= s)
    .flatMap((x) =>
      x.episodes
        .filter((ep) => x.number < s || ep.number <= e)
        .map((ep) => ({
          showId,
          season: x.number,
          episode: ep.number,
          watchedAt: x.number === s && ep.number === e ? daysAgo(days) : null,
        })),
    )

export function sampleStore(): Store {
  const library: Library = {
    shows,
    mine: [...upTo(1, 2, 4, 21), ...upTo(2, 2, 2, 2), ...upTo(3, 1, 9, 6)],
    partner: [...upTo(1, 2, 2, 25), ...upTo(2, 2, 3, 1), ...upTo(3, 1, 5, 9)],
  }
  return {
    async load() {
      return { ...library, mine: [...library.mine] }
    },
    async check(showId, at) {
      const exists = library.mine.some(
        (w) => w.showId === showId && w.season === at.season && w.episode === at.episode,
      )
      if (!exists) library.mine.push({ showId, ...at, watchedAt: new Date().toISOString() })
    },
    async uncheck(showId, at) {
      library.mine = library.mine.filter(
        (w) => !(w.showId === showId && w.season === at.season && w.episode === at.episode),
      )
    },
  }
}
