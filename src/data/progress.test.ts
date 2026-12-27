import { describe, expect, it } from 'vitest'
import { airedEpisodes, currentSeason, nextEpisode, timeAgo, dayLabel, diary, finishedSeasons, homeOrder, upcomingDate, allAired } from './progress'
import type { Show, Watch } from './types'

const show: Show = {
  id: 1,
  name: 'Show',
  seasons: [
    { number: 1, episodes: [1, 2].map((number) => ({ number, airDate: '2020-01-01' })) },
    { number: 2, episodes: [{ number: 1, airDate: '2021-01-01' }, { number: 2, airDate: '2999-01-01' }] },
  ],
}
const seen = (...at: [number, number][]): Watch[] =>
  at.map(([season, episode]) => ({ showId: 1, season, episode, watchedAt: null }))
const today = '2026-12-25'

describe('progress', () => {
  it('starts at the first episode', () => {
    expect(nextEpisode(show, [], today)).toEqual({ season: 1, episode: 1 })
  })
  it('moves on to the next season', () => {
    expect(nextEpisode(show, seen([1, 1], [1, 2]), today)).toEqual({ season: 2, episode: 1 })
    expect(currentSeason(show, seen([1, 1], [1, 2]), today).number).toBe(2)
  })
  it('never offers an unaired episode', () => {
    expect(nextEpisode(show, seen([1, 1], [1, 2], [2, 1]), today)).toBeNull()
  })
  it('knows when the next episode is due', () => {
    expect(upcomingDate(show, seen([1, 1], [1, 2], [2, 1]), today)).toBe('2999-01-01')
    expect(upcomingDate(show, [], today)).toBeNull()
    expect(upcomingDate(show, seen([2, 2]), today)).toBeNull()
  })
  it('says nothing for bulk-checked episodes', () => {
    expect(timeAgo(null, new Date())).toBe('')
    expect(timeAgo('2026-12-04T00:00:00Z', new Date('2026-12-25T00:00:00Z'))).toBe('3 weeks ago')
  })
})

describe('airedEpisodes', () => {
  it('lists aired episodes in order and skips unaired or undated ones', () => {
    const s: Show = {
      id: 9,
      name: 'X',
      seasons: [
        { number: 1, episodes: [{ number: 1, airDate: '2020-01-01' }] },
        { number: 2, episodes: [{ number: 1, airDate: '2020-02-01' }, { number: 2, airDate: null }, { number: 3, airDate: '2999-01-01' }] },
      ],
    }
    expect(airedEpisodes(s, '2026-01-01')).toEqual([{ season: 1, episode: 1 }, { season: 2, episode: 1 }])
  })
})

describe('My screen', () => {
  const show = {
    id: 9, name: 'X',
    seasons: [
      { number: 1, episodes: [{ number: 1, airDate: '2020-01-01' }, { number: 2, airDate: '2020-01-01' }] },
      { number: 2, episodes: [] },
    ],
  }
  const watch = (episode: number, watchedAt: string | null) => ({ showId: 9, season: 1, episode, watchedAt })

  it('shelves only seasons watched in full, never empty ones', () => {
    expect(finishedSeasons([show], [watch(1, null)])).toEqual([])
    expect(finishedSeasons([show], [watch(1, null), watch(2, null)]).map((f) => f.season.number)).toEqual([1])
  })

  it('lists dated watches newest first and leaves undated ones out', () => {
    const days = diary([watch(1, '2026-12-20T12:00:00Z'), watch(2, '2026-12-25T12:00:00Z'), watch(3, null)])
    expect(days.map((d) => d.entries.map((e) => e.episode))).toEqual([[2], [1]])
    expect(dayLabel(days[0].day, new Date('2026-12-25T13:00:00Z'))).toBe('Today')
    expect(dayLabel(days[1].day, new Date('2026-12-25T13:00:00Z'))).toBe('Dec 20')
  })
})

describe('homeOrder', () => {
  const show = (id: number, episodes: number) => ({
    id, name: '', seasons: [{ number: 1, episodes: Array.from({ length: episodes }, (_, i) => ({ number: i + 1, airDate: '2000-01-01' })) }],
  })
  const seen = (showId: number, watchedAt: string | null) => ({ showId, season: 1, episode: 1, watchedAt })

  it('puts the latest watch date first, undated history after it, caught-up shows last', () => {
    const shows = [show(1, 3), show(2, 3), show(3, 1), show(4, 3)]
    const watches = [seen(1, '2026-12-01T00:00:00Z'), seen(2, '2026-12-20T00:00:00Z'), seen(3, '2026-12-25T00:00:00Z'), seen(4, null)]
    const since = { 1: '2026-11-01T00:00:00Z', 4: '2026-12-22T00:00:00Z' }
    expect(homeOrder(shows, watches, since, '2026-12-25')).toEqual([2, 1, 4, 3])
  })

  it('counts when a show was added only while nothing of it has been seen', () => {
    const watches = [seen(1, '2026-12-20T00:00:00Z')]
    const since = { 1: '2026-12-20T00:00:00Z', 2: '2026-12-22T00:00:00Z' }
    expect(homeOrder([show(1, 3), show(2, 3)], watches, since, '2026-12-25')).toEqual([2, 1])
  })
})

describe('allAired', () => {
  const show = (date: string) => ({ id: 1, name: 'x', seasons: [{ number: 1, episodes: [{ number: 1, airDate: date }] }] })
  it('is false while an episode is still to come', () => {
    expect(allAired(show('2020-01-01'), '2026-01-01')).toBe(true)
    expect(allAired(show('2999-01-01'), '2026-01-01')).toBe(false)
  })
})
