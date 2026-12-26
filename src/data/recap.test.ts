import { describe, expect, it } from 'vitest'
import { recapStats, recapYear, together, watchedIn } from './recap'
import type { Library, Show } from './types'

const show = (id: number, extra: Partial<Show> = {}): Show => ({
  id, name: `Show ${id}`,
  seasons: [{ number: 1, episodes: [1, 2].map((number) => ({ number, airDate: '2020-01-01', runtime: 30 })) }],
  ...extra,
})
const watch = (showId: number, episode: number, watchedAt: string | null = null) => ({ showId, season: 1, episode, watchedAt })
const library: Library = {
  shows: [show(1), show(2)], mine: [watch(1, 1, '2026-05-01T12:00:00Z'), watch(1, 2), watch(2, 1, '2025-05-01T12:00:00Z')],
  partner: [watch(1, 1)], reactions: [], locked: [], dropped: [],
  reviews: [{ showId: 1, season: 1, rating: 5, body: '', mine: true }, { showId: 2, season: 0, rating: 4, body: '', mine: true }],
}

describe('recap', () => {
  it('looks back on this year only in December', () => {
    expect(recapYear(new Date(2026, 11, 1))).toBe(2026)
    expect(recapYear(new Date(2027, 0, 5))).toBe(2026)
  })

  it('ticks everything that is not dated to another year', () => {
    expect(watchedIn(library.mine, 2026)).toEqual([1]) // show 2 is dated 2025
    expect(watchedIn([watch(3, 1)], 2026)).toEqual([3])
  })

  it('counts countries, decades, time, five-star and finished shows', () => {
    const s = recapStats(library, [show(1, { countries: ['US'], genres: ['Drama'], year: 2016 }), show(2, { countries: ['US'], year: 1998 })], '2026-12-26', 2026)
    expect(s.minutes).toBe(60) // the 2025 watch is left out
    expect(s.countries).toEqual([{ name: 'US', n: 2 }])
    expect(s.decades.map((d) => d.n)).toEqual([1, 0, 1, 0])
    expect(s.five.map((x) => x.id)).toEqual([1])
    expect(s.finished.map((x) => x.id)).toEqual([1])
  })

  it('finds what we both watched, from their picks or their undated watches', () => {
    expect(together(library, [1, 2], 2026).map((s) => s.id)).toEqual([1])
    expect(together({ ...library, partnerPicks: [2] }, [1, 2], 2026).map((s) => s.id)).toEqual([2])
    expect(together(library, [2], 2026)).toEqual([])
  })
})
