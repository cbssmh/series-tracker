import { describe, expect, it } from 'vitest'
import { recapOpen } from './recap'
import { additions } from './rows'
import type { Watch } from './types'

const w = (showId: number, episode: number, loggedAt?: string, watchedAt: string | null = null): Watch => ({
  showId, season: 1, episode, watchedAt, loggedAt,
})

describe('additions', () => {
  it('lists each undated show once, grouped by the day it was put in, newest first', () => {
    expect(
      additions([w(1, 2, '2026-12-20T12:00:05Z'), w(1, 1, '2026-12-20T12:00:00Z'), w(2, 1, '2026-12-20T12:30:00Z'), w(3, 1, '2026-12-24T12:00:00Z')]),
    ).toEqual([
      { at: '2026-12-24T12:00:00Z', showIds: [3] },
      { at: '2026-12-20T12:30:00Z', showIds: [2, 1] },
    ])
  })

  it('leaves out watches that have a date', () => {
    expect(additions([w(1, 1, undefined, '2026-12-20T12:00:00Z')])).toEqual([])
  })
})

describe('recapOpen', () => {
  it('is open in December and January only', () => {
    const open = Array.from({ length: 12 }, (_, m) => m).filter((m) => recapOpen(new Date(2026, m, 15)))
    expect(open).toEqual([0, 11])
  })
})
