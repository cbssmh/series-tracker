import { describe, expect, it } from 'vitest'
import { checked, reacted, unchecked, dated } from './optimistic'
import type { Library } from './types'

const empty: Library = { shows: [], mine: [], partner: [], reactions: [], reviews: [], locked: [], dropped: [] }
const e1 = { season: 1, episode: 1 }
const e2 = { season: 1, episode: 2 }
const now = '2026-12-25T00:00:00Z'

describe('optimistic changes', () => {
  it('adds watches once, timing only the last of several', () => {
    const next = checked(checked(empty, 1, [e1, e2], now), 1, [e2], now)
    expect(next.mine.map((w) => w.watchedAt)).toEqual([null, now])
    expect(empty.mine).toEqual([])
  })
  it('removes only the one episode', () => {
    expect(unchecked(checked(empty, 1, [e1, e2], now), 1, e2).mine.map((w) => w.episode)).toEqual([1])
  })
  it('replaces and clears my reaction without touching theirs', () => {
    const theirs = { showId: 1, ...e1, emoji: '😂' as const, mine: false }
    const next = reacted(reacted({ ...empty, reactions: [theirs] }, 1, e1, '😍'), 1, e1, '😢')
    expect(next.reactions.map((r) => r.emoji)).toEqual(['😂', '😢'])
    expect(reacted(next, 1, e1, null).reactions).toEqual([theirs])
  })
})

describe('dated', () => {
  it('changes only the date of my episode', () => {
    const library = {
      mine: [
        { showId: 1, season: 1, episode: 1, watchedAt: null },
        { showId: 1, season: 1, episode: 2, watchedAt: null },
      ],
    } as unknown as Library
    const next = dated(library, 1, { season: 1, episode: 2 }, '2026-12-01T12:00:00.000Z')
    expect(next.mine.map((w) => w.watchedAt)).toEqual([null, '2026-12-01T12:00:00.000Z'])
  })
})
