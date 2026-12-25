import { describe, expect, it } from 'vitest'
import { airedEpisodes, currentSeason, nextEpisode, seasonState, timeAgo } from './progress'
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
  it('marks season states', () => {
    const watches = seen([1, 1], [1, 2])
    expect(seasonState(show, show.seasons[0], watches, today)).toBe('finished')
    expect(seasonState(show, show.seasons[1], watches, today)).toBe('current')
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
