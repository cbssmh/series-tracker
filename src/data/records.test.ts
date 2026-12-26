import { describe, expect, it } from 'vitest'
import { badges, seasonsIn } from './records'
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

describe('season goal', () => {
  const shows = [show(1), show(2), show(3)]
  it('counts whole seasons finished in that year only', () => {
    const watches = [
      ...watched(1, '2026-05-01T12:00:00Z'),
      ...watched(2, '2025-05-01T12:00:00Z'),
      ...watched(3, '2026-05-01T12:00:00Z', [1]),
    ]
    expect(seasonsIn(shows, watches, 2026)).toBe(1)
  })
  it('leaves out a season with no date, and counts a second viewing once', () => {
    const watches = [...watched(1, null), ...watched(2, '2026-02-01T12:00:00Z'), ...watched(2, '2026-08-01T12:00:00Z', [1, 2], 2)]
    expect(seasonsIn(shows, watches, 2026)).toBe(1)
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
  it('names the actor and falls back to initials without a photo', () => {
    expect(all.find((b) => b.id === 'actor-9')).toMatchObject({ name: 'Mina Park Fan', icon: 'MP', have: 3 })
  })
  it('keeps one locked row for actors until one qualifies', () => {
    const none = badges(library({ shows, mine }), '2026-12-27', facts, { 1: [person] })
    expect(none.find((b) => b.id === 'actor')).toMatchObject({ have: 1, need: 3 })
  })
})
