import { describe, expect, it } from 'vitest'
import { episodeLabel, rows } from './rows'

describe('rows', () => {
  it('joins runs of episodes', () => {
    expect(episodeLabel([5, 3, 4])).toBe('E3–E5')
    expect(episodeLabel([1, 4])).toBe('E1, E4')
  })
  it('puts one day of one show on one line', () => {
    const w = (episode: number, watchedAt: string) => ({ showId: 1, season: 1, episode, watchedAt })
    const lines = rows([w(1, '2026-12-20T12:00:00'), w(2, '2026-12-21T12:00:00'), w(3, '2026-12-21T13:00:00')])
    expect(lines.map((r) => r.label)).toEqual(['S1 E2–E3', 'S1 E1'])
    const two = rows([w(8, '2026-12-21T12:00:00'), { ...w(1, '2026-12-21T13:00:00'), season: 2 }])
    expect(two.map((r) => r.label)).toEqual(['S1 E8 · S2 E1'])
  })
  it('names whole seasons without their episodes', () => {
    const season = (number: number) => ({ number, episodes: [{ number: 1, airDate: null }, { number: 2, airDate: null }] })
    const show = { id: 1, name: 'A', seasons: [1, 2, 3, 4].map(season) }
    const w = (s: number, episode: number) => ({ showId: 1, season: s, episode, watchedAt: '2026-12-20T12:00:00' })
    const label = (...list: ReturnType<typeof w>[]) => rows(list, [show])[0].label
    expect(label(w(1, 1), w(1, 2))).toBe('S1')
    expect(label(w(1, 1), w(1, 2), w(2, 1), w(2, 2), w(4, 1), w(4, 2))).toBe('S1–S2 · S4')
    expect(label(w(1, 1), w(1, 2), w(2, 1))).toBe('S1 · S2 E1')
  })
})
