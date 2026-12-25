import { utcDate } from './progress'
import type { Library, Show, Store, Watch } from './types'

// Made-up shows, kept in memory until the Supabase store exists.
const aired = utcDate(new Date(Date.now() - 400 * 86_400_000))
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

const catalog: Show[] = [
  { id: 4, name: 'Glass Orchard', seasons: [season(1, 8), season(2, 8, 2)] },
  { id: 5, name: 'Second Tide', seasons: [season(1, 10), season(2, 10), season(3, 10)] },
]

export function sampleStore(): Store {
  const library: Library = {
    reactions: [
      { showId: 1, season: 2, episode: 2, emoji: '😱', mine: false },
      { showId: 1, season: 2, episode: 5, emoji: '😢', mine: false },
    ],
    reviews: [],
    locked: [],
    dropped: [],
    shows: [...shows],
    mine: [...upTo(1, 2, 4, 21), ...upTo(2, 2, 2, 2), ...upTo(3, 1, 9, 6)],
    partner: [...upTo(1, 2, 2, 25), ...upTo(2, 2, 3, 1), ...upTo(3, 1, 5, 9)],
  }
  return {
    async load() {
      // The same lock the database applies: theirs stay hidden until you have watched that episode.
      const unseen = (r: (typeof library.reactions)[number]) =>
        !r.mine &&
        !library.mine.some((w) => w.showId === r.showId && w.season === r.season && w.episode === r.episode)
      return {
        ...library,
        mine: [...library.mine],
        reactions: library.reactions.filter((r) => !unseen(r)),
        locked: library.reactions.filter(unseen).map(({ showId, season, episode }) => ({ showId, season, episode })),
      }
    },
    async check(showId, at) {
      const exists = library.mine.some(
        (w) => w.showId === showId && w.season === at.season && w.episode === at.episode,
      )
      if (!exists) library.mine.push({ showId, ...at, watchedAt: new Date().toISOString() })
    },
    async checkMany(showId, ats) {
      for (const [i, at] of ats.entries()) {
        const exists = library.mine.some(
          (w) => w.showId === showId && w.season === at.season && w.episode === at.episode,
        )
        if (!exists) {
          library.mine.push({ showId, ...at, watchedAt: i === ats.length - 1 ? new Date().toISOString() : null })
        }
      }
    },
    async react(showId, at, emoji) {
      library.reactions = library.reactions.filter(
        (r) => !(r.mine && r.showId === showId && r.season === at.season && r.episode === at.episode),
      )
      if (emoji) library.reactions = [...library.reactions, { showId, ...at, emoji, mine: true }]
    },
    async review(showId, season, rating, body) {
      library.reviews = [
        ...library.reviews.filter((r) => !(r.mine && r.showId === showId && r.season === season)),
        { showId, season, rating, body, mine: true },
      ]
    },
    async setDate(showId, at, watchedAt) {
      library.mine = library.mine.map((w) =>
        w.showId === showId && w.season === at.season && w.episode === at.episode ? { ...w, watchedAt } : w,
      )
    },
    async dateMissing(showId, season, watchedAt) {
      library.mine = library.mine.map((w) =>
        w.showId === showId && w.watchedAt === null && (season === null || w.season === season) ? { ...w, watchedAt } : w,
      )
    },
    async want(show) {
      library.watchlist = [{ ...show, seasons: [] }, ...(library.watchlist ?? []).filter((s) => s.id !== show.id)]
    },
    async unwant(showId) {
      library.watchlist = library.watchlist?.filter((s) => s.id !== showId)
    },
    async setFavorites(showIds) {
      library.favorites = showIds
    },
    async remove(showId) {
      library.favorites = library.favorites?.filter((id) => id !== showId)
      library.shows = library.shows.filter((s) => s.id !== showId)
      library.mine = library.mine.filter((w) => w.showId !== showId)
      library.reactions = library.reactions.filter((r) => !(r.mine && r.showId === showId))
      library.reviews = library.reviews.filter((r) => !(r.mine && r.showId === showId))
      library.dropped = library.dropped.filter((id) => id !== showId)
    },
    async setDropped(showId, dropped) {
      library.dropped = dropped
        ? [...library.dropped, showId]
        : library.dropped.filter((id) => id !== showId)
    },
    async export() {
      const me = (mine: boolean) => (mine ? 'me' : 'partner')
      return {
        app: 'series-tracker', version: 1, exportedAt: new Date().toISOString(), me: 'me', members: [],
        shows: library.shows.map((s) => ({ tmdb_id: s.id, name: s.name })),
        seasons: [], episodes: [],
        watches: library.mine.map((w) => ({
          user_id: 'me', tmdb_id: w.showId, season: w.season, episode: w.episode, watched_at: w.watchedAt,
        })),
        show_status: library.shows.map((s) => ({
          user_id: 'me', tmdb_id: s.id, status: library.dropped.includes(s.id) ? 'dropped' : 'watching',
        })),
        reactions: library.reactions.filter((r) => r.mine).map((r) => ({
          user_id: me(r.mine), tmdb_id: r.showId, season: r.season, episode: r.episode, emoji: r.emoji,
        })),
        favorites: [{ user_id: 'me', show_ids: library.favorites ?? [] }],
        series_reviews: library.reviews.filter((r) => r.mine && r.season === 0).map((r) => ({
          user_id: 'me', tmdb_id: r.showId, rating: r.rating, body: r.body,
        })),
        season_reviews: library.reviews.filter((r) => r.mine && r.season !== 0).map((r) => ({
          user_id: me(r.mine), tmdb_id: r.showId, season: r.season, rating: r.rating, body: r.body,
        })),
      }
    },
    async search(query) {
      const q = query.trim().toLowerCase()
      return [...shows, ...catalog]
        .filter((s) => s.name.toLowerCase().includes(q))
        .map((s) => ({ id: s.id, name: s.name, year: null }))
    },
    async details(showId) {
      return [...shows, ...catalog].find((s) => s.id === showId)!
    },
    async refresh() {
      return false
    },
    async add(show, seen) {
      library.watchlist = library.watchlist?.filter((s) => s.id !== show.id)
      library.dropped = library.dropped.filter((id) => id !== show.id)
      library.shows = [show, ...library.shows.filter((s) => s.id !== show.id)]
      for (const at of seen) {
        const exists = library.mine.some(
          (w) => w.showId === show.id && w.season === at.season && w.episode === at.episode,
        )
        if (!exists) library.mine.push({ showId: show.id, ...at, watchedAt: null })
      }
    },
    async uncheck(showId, at) {
      library.mine = library.mine.filter(
        (w) => !(w.showId === showId && w.season === at.season && w.episode === at.episode),
      )
    },
  }
}
