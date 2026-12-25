import { describe, expect, it } from 'vitest'
import { toCsv, type Backup } from './export'

const backup: Backup = {
  app: 'series-tracker', version: 1, exportedAt: '', me: 'a', members: [],
  shows: [{ tmdb_id: 1, name: 'One, "Two"' }, { tmdb_id: 2, name: 'Later' }],
  seasons: [], episodes: [],
  watches: [
    { user_id: 'a', tmdb_id: 1, season: 1, episode: 1, watched_at: '2026-12-25T00:00:00Z' },
    { user_id: 'b', tmdb_id: 1, season: 1, episode: 2, watched_at: null },
  ],
  show_status: [{ user_id: 'a', tmdb_id: 1, status: 'watching' }, { user_id: 'a', tmdb_id: 2, status: 'want' }],
  reactions: [{ user_id: 'a', tmdb_id: 1, season: 1, episode: 1, emoji: '😂' }],
  rewatches: [{ user_id: 'a', tmdb_id: 1, season: 1, episode: 1, round: 2, watched_at: '2027-01-01T00:00:00Z' }],
  season_reviews: [{ user_id: 'a', tmdb_id: 1, season: 1, rating: 4.5, body: '=HYPERLINK("x")' }],
}

describe('toCsv', () => {
  const lines = toCsv(backup).replace('\uFEFF', '').trim().split('\r\n')

  it('keeps only my records, including shows with nothing watched', () => {
    expect(lines).toHaveLength(5)
    expect(lines[1]).toBe('Later,want,,,,,,,')
    expect(lines[2]).toBe('"One, ""Two""",watching,1,1,2026-12-25T00:00:00Z,😂,,,1')
    expect(lines[3]).toBe('"One, ""Two""",watching,1,1,2027-01-01T00:00:00Z,😂,,,2')
  })

  it('does not let typed text run as a spreadsheet formula', () => {
    expect(lines[4]).toBe('"One, ""Two""",watching,1,,,,4.5,"\'=HYPERLINK(""x"")",')
  })
})
