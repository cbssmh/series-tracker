import { describe, expect, it } from 'vitest'
import { badgeName, badges, showsFinishedIn } from './records'
import type { Library, Show, Watch } from './types'

const show = (id: number, episodes = 2): Show => ({
  id,
  name: `Show ${id}`,
  seasons: [{ number: 1, episodes: Array.from({ length: episodes }, (_, i) => ({ number: i + 1, airDate: '2020-01-01', runtime: 50 })) }],
})
const watched = (showId: number, watchedAt: string | null, episodes = [1, 2], round?: number): Watch[] =>
  episodes.map((episode) => ({ showId, season: 1, episode, watchedAt, ...(round && { round }) }))
const library = (part: Partial<Library>): Library => ({
  shows: [], mine: [], partner: [], reactions: [], reviews: [], locked: [], dropped: [], ...part,
})

describe('show goal', () => {
  const shows = [show(1), show(2), show(3)]
  it('counts shows finished in that year only', () => {
    const watches = [
      ...watched(1, '2026-05-01T12:00:00Z'),
      ...watched(2, '2025-05-01T12:00:00Z'),
      ...watched(3, '2026-05-01T12:00:00Z', [1]),
    ]
    expect(showsFinishedIn(shows, watches, 2026).length).toBe(1)
  })
  it('leaves out a show with no date, and counts a second viewing once', () => {
    const watches = [...watched(1, null), ...watched(2, '2026-02-01T12:00:00Z'), ...watched(2, '2026-08-01T12:00:00Z', [1, 2], 2)]
    expect(showsFinishedIn(shows, watches, 2026).length).toBe(1)
  })
  it('keeps a finished show when a season starts later, but not while one is airing', () => {
    const two = (second: (string | null)[]): Show => ({
      ...show(1),
      seasons: [...show(1).seasons, { number: 2, episodes: second.map((airDate, i) => ({ number: i + 1, airDate })) }],
    })
    const watches = watched(1, '2026-05-01T12:00:00Z')
    expect(showsFinishedIn([two(['2026-09-01'])], watches, 2026).length).toBe(1)
    expect(showsFinishedIn([two(['2026-04-01', '2026-06-01'])], watches, 2026).length).toBe(0)
  })
})

describe('show goal across seasons', () => {
  const two: Show = {
    ...show(1),
    seasons: [
      ...show(1).seasons,
      { number: 2, episodes: [{ number: 1, airDate: '2026-09-01' }, { number: 2, airDate: '2026-09-08' }] },
    ],
  }
  it('takes nothing back when the next season is begun the same year', () => {
    const watches = [...watched(1, '2026-03-01T12:00:00Z'), { showId: 1, season: 2, episode: 1, watchedAt: '2026-09-02T12:00:00Z' }]
    expect(showsFinishedIn([two], watches, 2026).length).toBe(1)
  })
  it('is not held up by an episode with no air date', () => {
    const listed: Show = {
      ...show(1),
      seasons: [{ number: 1, episodes: [...show(1).seasons[0].episodes, { number: 3, airDate: null }] }],
    }
    expect(showsFinishedIn([listed], watched(1, '2026-03-01T12:00:00Z'), 2026).length).toBe(1)
  })
})

describe('badges', () => {
  const shows = [1, 2, 3, 4, 5].map((id) => show(id))
  const mine = shows.flatMap((s) => watched(s.id, null))
  const facts = Object.fromEntries(shows.map((s) => [s.id, { countries: ['KR'], genres: ['Comedy', 'Drama'] }]))
  const person = { id: 9, name: 'Mina Park', role: 'June' }
  const casts = { 1: [person], 2: [person], 3: [person] }
  const all = badges(library({ shows, mine, partner: watched(1, null) }), '2026-12-27', facts, casts)
  const earned = all.filter((b) => b.have >= b.need).map((b) => b.id)

  it('are earned from what was finished', () => {
    expect(earned).toEqual(['together', 'kdrama', 'genre-Comedy', 'actor-9'])
  })
  it('gives a country and genre together its own name, and renames one worn earlier', () => {
    const anime = Object.fromEntries(shows.map((s) => [s.id, { countries: ['JP'], genres: ['Animation'] }]))
    const got = badges(library({ shows, mine }), '2026-12-27', anime, {}).filter((b) => b.have >= b.need)
    expect(got.map((b) => b.name)).toEqual(['J-Drama Lover', 'Cartoon Kid', 'Anime Otaku'])
    expect(badgeName('genre-Comedy', 'Comedy Fan')).toBe('Comedy Giggler')
    expect(badgeName('actor-9', 'Mina Park Fan')).toBe('Mina Park Fan')
  })
  it('names the actor and falls back to initials without a photo', () => {
    expect(all.find((b) => b.id === 'actor-9')).toMatchObject({ name: 'Mina Park Fan', icon: 'MP', have: 3 })
  })
  it('lists every badge there is to earn, begun or not', () => {
    expect(all.find((b) => b.id === 'genre-Western')).toMatchObject({ have: 0, need: 5 })
    expect(all.find((b) => b.id === 'combo-anime')).toMatchObject({ have: 0, need: 5 })
  })
  it('keeps one locked row for actors until one qualifies', () => {
    const none = badges(library({ shows, mine }), '2026-12-27', facts, { 1: [person] })
    expect(none.find((b) => b.id === 'actor')).toMatchObject({ have: 1, need: 3 })
  })
})
