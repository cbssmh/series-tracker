import { checked, dated, dismissed, recommended, roundSet } from './optimistic'
import { everMine, utcDate } from './progress'
import type { Library, Show, Store, Watch } from './types'

// Made-up shows, kept in memory until the Supabase store exists.
const aired = utcDate(new Date(Date.now() - 400 * 86_400_000))
const later = '2999-01-01'
const TITLES = [
  'Low Tide', 'The Letter', 'Night Shift', 'Old Friends', 'Undertow', 'The Long Way Round', 'Signal Fire',
  'What She Left', 'Crossing', 'Homecoming', 'The Last Ferry',
]
const season = (number: number, count: number, unaired = 0) => ({
  number,
  episodes: Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    airDate: i < count - unaired ? aired : later,
    runtime: 48,
    name: TITLES[(number * 3 + i) % TITLES.length],
  })),
})

const shows: Show[] = [
  { id: 1, name: 'Harbor Lights', seasons: [season(1, 8), season(2, 10), season(3, 8), season(4, 8)] },
  { id: 2, name: 'The Night Archive', seasons: [season(1, 6), season(2, 6, 3)] },
  { id: 3, name: 'Paper Kingdom', seasons: [season(1, 10)] },
]
const extra: Show[] = [
  { id: 6, name: 'Salt Road', seasons: [season(1, 6)] },
  { id: 7, name: 'Winter Ferry', seasons: [season(1, 8)] },
]
const run = (showId: number, s: number, from: number, to: number, days: number): Watch[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    showId, season: s, episode: from + i, watchedAt: daysAgo(days + (to - from - i) * 0.001),
  }))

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

const facts: Record<number, Pick<Show, 'genres' | 'countries' | 'year'>> = {
  1: { genres: ['Drama', 'Mystery'], countries: ['US'], year: 2018 },
  2: { genres: ['Mystery', 'Crime'], countries: ['GB'], year: 2021 },
  3: { genres: ['Drama'], countries: ['KR'], year: 2016 },
  4: { genres: ['Drama'], countries: ['DE'], year: 2023 },
  5: { genres: ['Comedy'], countries: ['US'], year: 2009 },
}

export function sampleStore(): Store {
  const library: Library = {
    reactions: [
      { showId: 1, season: 2, episode: 4, emoji: '😱', mine: false },
      { showId: 2, season: 2, episode: 3, emoji: '😢', mine: false },
      { showId: 6, season: 1, episode: 6, emoji: '😍', mine: false },
      { showId: 1, season: 2, episode: 4, emoji: '😂', mine: true },
    ],
    reviews: [
      { showId: 1, season: 1, rating: 4, body: '', mine: true },
      { showId: 1, season: 1, rating: 4.5, body: '', mine: false },
      { showId: 6, season: 0, rating: 5, body: '', mine: false },
    ],
    locked: [],
    dropped: [],
    shows: [...shows],
    partnerShows: [...extra],
    partnerWatchlist: [{ id: 5, name: 'Second Tide', seasons: [] }],
    favorites: [1, 2],
    partnerGoal: 20,
    partnerBadge: { id: 'kdrama', label: 'Kdrama Lover', icon: '🇰🇷' },
    partnerFavorites: [6, 1, 7, 2],
    inbox: [{ id: 4, name: 'Glass Orchard', seasons: [] }],
    mine: [...upTo(1, 2, 3, 40), ...run(1, 2, 4, 4, 1), ...upTo(2, 2, 2, 2), ...run(3, 1, 7, 9, 5)],
    partner: [
      ...upTo(1, 2, 1, 40), ...run(1, 2, 2, 4, 3), ...run(2, 2, 1, 3, 1), ...upTo(2, 1, 6, 45),
      ...run(6, 1, 1, 6, 0), ...run(7, 1, 1, 8, 12), ...run(3, 1, 1, 5, 9),
    ],
  }
  const myName = 'me', partnerName = 'Alex'
  return {
    async load() {
      // The same lock the database applies: theirs stay hidden until you have watched that episode.
      const unseen = (r: (typeof library.reactions)[number]) =>
        !r.mine &&
        !everMine(library).some((w) => w.showId === r.showId && w.season === r.season && w.episode === r.episode)
      return {
        ...library,
        myName,
        partnerName,
        mine: [...library.mine],
        reactions: library.reactions.filter((r) => !unseen(r)),
        locked: library.reactions.filter(unseen).map(({ showId, season, episode }) => ({ showId, season, episode })),
      }
    },
    async check(showId, at) {
      Object.assign(library, checked(library, showId, [at], new Date().toISOString()))
    },
    async checkMany(showId, ats, watchedAt) {
      Object.assign(library, checked(library, showId, ats, watchedAt))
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
    async setDate(showId, ats, watchedAt) {
      for (const at of ats) Object.assign(library, dated(library, showId, at, watchedAt))
    },
    async want(show) {
      Object.assign(library, dismissed(library, show.id))
      library.watchlist = [{ ...show, seasons: [] }, ...(library.watchlist ?? []).filter((s) => s.id !== show.id)]
    },
    async setGoal(_year, seasons) {
      library.goal = seasons ?? undefined
    },
    async setBadge(badge) {
      library.badge = badge ?? undefined
    },
    async setYearPicks(_year, showIds) {
      library.picks = showIds
    },
    async recommend(show) {
      Object.assign(library, recommended(library, show.id))
    },
    async dismissRecommendation(showId) {
      Object.assign(library, dismissed(library, showId))
    },
    async unwant(showId) {
      library.watchlist = library.watchlist?.filter((s) => s.id !== showId)
    },
    async setRound(showId, round) {
      Object.assign(library, roundSet(library, showId, round))
    },
    async setFavorites(showIds) {
      library.favorites = showIds
    },
    async remove(showId) {
      library.favorites = library.favorites?.filter((id) => id !== showId)
      library.shows = library.shows.filter((s) => s.id !== showId)
      library.mine = library.mine.filter((w) => w.showId !== showId)
      library.past = library.past?.filter((w) => w.showId !== showId)
      library.rounds = { ...library.rounds, [showId]: 1 }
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
      return [...shows, ...extra, ...catalog]
        .filter((s) => s.name.toLowerCase().includes(q))
        .map((s) => ({ id: s.id, name: s.name, year: null }))
    },
    async ratings(showId) {
      const found = [...shows, ...extra, ...catalog].find((s) => s.id === showId)
      return {
        show: 4.2,
        episodes: Object.fromEntries(
          (found?.seasons ?? []).flatMap((s) => s.episodes.map((e) => [`${s.number}/${e.number}`, 3.6 + ((s.number + e.number) % 10) / 10])),
        ),
      }
    },
    async discover() {
      const names = (list: Show[]) => list.map((s) => ({ id: s.id, name: s.name, year: null }))
      return { forYou: names(catalog), popular: names([...catalog, ...extra].reverse()) }
    },
    async cast() {
      return [
        { id: 101, name: 'Mina Park', role: 'June' },
        { id: 102, name: 'Leo Hart', role: 'Sam' },
        { id: 103, name: 'Ada Weiss', role: 'Ruth' },
        { id: 104, name: 'Ken Ito', role: 'Noah' },
        { id: 105, name: 'Iris Vale', role: null },
      ]
    },
    async credits() {
      return [...shows, ...catalog].map((s) => ({ id: s.id, name: s.name, year: null }))
    },
    async about(showIds) {
      return Object.fromEntries(showIds.flatMap((id) => (facts[id] ? [[id, facts[id]]] : [])))
    },
    async details(showId) {
      const found = [...shows, ...extra, ...catalog].find((s) => s.id === showId)!
      return { ...found, ...facts[showId] }
    },
    async providers() {
      const at = { stream: ['Netflix', 'Netflix Standard with Ads', 'TVING'], rent: ['Apple TV'] }
      return { KR: at, DE: { ...at, stream: ['Disney Plus'] } }
    },
    async refresh() {
      return false
    },
    async add(show, seen, watchedAt) {
      Object.assign(library, dismissed(library, show.id))
      library.watchlist = library.watchlist?.filter((s) => s.id !== show.id)
      library.dropped = library.dropped.filter((id) => id !== show.id)
      library.shows = [show, ...library.shows.filter((s) => s.id !== show.id)]
      Object.assign(library, checked(library, show.id, seen, watchedAt))
    },
    async uncheck(showId, at) {
      library.mine = library.mine.filter(
        (w) => !(w.showId === showId && w.season === at.season && w.episode === at.episode),
      )
    },
  }
}
