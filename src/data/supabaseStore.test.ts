// @vitest-environment jsdom
// The real store and the real Supabase client, talking to a small in-memory server.
import { createClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it } from 'vitest'
import { forgetSuggestions, supabaseStore } from './supabaseStore'
import type { Show } from './types'

type Row = Record<string, unknown>
const me = 'me', them = 'them'

let db: Record<string, Row[]>
let broken: string | undefined
let remote: object

beforeEach(() => {
  localStorage.clear()
  broken = undefined
  const watch = (user_id: string, episode: number) => ({
    user_id, tmdb_id: 1, season: 1, episode, watched_at: `2026-03-0${episode}T12:00:00Z`, round: 1,
  })
  db = {
    allowed_users: [{ user_id: me, display_name: 'Me' }, { user_id: them, display_name: 'Them' }],
    show_status: [{ user_id: me, tmdb_id: 1, status: 'watching', round: 1, updated_at: '2026-01-01' }],
    shows: [{ tmdb_id: 1, name: 'Show', poster_path: null, cached_at: '2099-01-01' }],
    seasons: [{ tmdb_id: 1, season: 1, poster_path: null }],
    episodes: [1, 2, 3].map((episode) => ({
      tmdb_id: 1, season: 1, episode, air_date: '2020-01-01', runtime: 50, name: `Title ${episode}`,
    })),
    watches: [watch(me, 1), watch(me, 2), watch(them, 1)],
    rewatches: [], reactions: [], season_reviews: [], series_reviews: [], favorites: [], recommendations: [], year_picks: [], goals: [], worn_badges: [],
  }
})

/** Understands the filters and write styles the store uses, nothing more. */
async function server(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(String(input))
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  if (url.pathname.includes('/functions/')) return reply(remote)
  const table = url.pathname.split('/rest/v1/')[1]
  if (table === broken) return reply({ message: 'boom' }, 500)
  if (table === 'rpc/partner_reacted') return reply([])

  const matches = (row: Row) =>
    [...url.searchParams].every(([column, value]) => {
      if (value.startsWith('eq.')) return String(row[column]) === value.slice(3)
      if (!value.startsWith('in.')) return true
      return value.slice(4, -1).split(',').map((v) => v.replace(/"/g, '')).includes(String(row[column]))
    })
  const method = init?.method ?? 'GET'
  const body = init?.body ? JSON.parse(String(init.body)) : undefined
  const rows = db[table]
  if (!rows) return reply({ code: 'PGRST205', message: 'no such table' }, 404)
  if (method === 'GET') {
    const from = Number(url.searchParams.get('offset') ?? 0)
    return reply(rows.filter(matches).slice(from, from + Number(url.searchParams.get('limit') ?? 1000)))
  }
  if (method === 'PATCH') rows.filter(matches).forEach((row) => Object.assign(row, body))
  if (method === 'DELETE') db[table] = rows.filter((row) => !matches(row))
  if (method === 'POST') {
    const keys = url.searchParams.get('on_conflict')!.split(',')
    const keep = new Headers(init?.headers).get('prefer')?.includes('ignore-duplicates')
    for (const added of [body].flat() as Row[]) {
      const old = rows.find((row) => keys.every((k) => String(row[k]) === String(added[k])))
      if (!old) rows.push({ round: 1, ...added })
      else if (!keep) Object.assign(old, added)
    }
  }
  return reply([], 201)
}

const store = () =>
  supabaseStore(
    createClient('http://db.test', 'key', { auth: { persistSession: false }, global: { fetch: server } }),
    me,
  )
const mine = (table: string) => db[table].filter((r) => r.user_id === me)
const at = (episode: number) => ({ season: 1, episode })
const now = '2026-12-25T10:00:00.000Z'

describe('loading', () => {
  it('opens before the goal and badge tables exist', async () => {
    delete db.goals
    delete db.worn_badges
    const library = await store().load()
    expect(library.goal).toBeUndefined()
    expect(library.shows).toHaveLength(1)
  })

  it('reads my goal and their badge', async () => {
    db.goals = [{ user_id: me, year: new Date().getFullYear(), shows: 30 }]
    db.worn_badges = [{ user_id: them, badge: 'critic', label: 'Critic', icon: '⭐' }]
    const library = await store().load()
    expect(library.goal).toBe(30)
    expect(library.partnerBadge).toEqual({ id: 'critic', label: 'Critic', icon: '⭐' })
  })

  it('keeps my records and theirs apart', async () => {
    const library = await store().load()
    expect(library.mine.map((w) => w.episode)).toEqual([1, 2])
    expect(library.partner.map((w) => w.episode)).toEqual([1])
    expect(library.shows[0].seasons[0].episodes[0]).toMatchObject({ name: 'Title 1', runtime: 50 })
  })

  it.each(['watches', 'rewatches', 'series_reviews', 'favorites', 'recommendations', 'year_picks', 'rpc/partner_reacted'])(
    'fails as a whole when %s cannot be read',
    async (table) => {
      broken = table
      await expect(store().load()).rejects.toBeTruthy()
    },
  )
})

describe('watching', () => {
  it('records a first viewing once, keeping its date', async () => {
    await store().checkMany(1, [at(2), at(3)], now)
    expect(mine('watches').map((w) => w.watched_at)).toEqual([
      '2026-03-01T12:00:00Z', '2026-03-02T12:00:00Z', now,
    ])
    expect(db.rewatches).toHaveLength(0)
  })

  it('keeps a second viewing apart from the first, through date changes and undo', async () => {
    const s = store()
    const first = JSON.stringify(mine('watches'))
    await s.setRound(1, 2)
    await s.checkMany(1, [at(1), at(2)], now)
    expect(db.rewatches).toHaveLength(2)

    await s.setDate(1, [at(1), at(2)], '2026-12-20T12:00:00.000Z')
    expect(db.rewatches.map((w) => w.watched_at)).toEqual(Array(2).fill('2026-12-20T12:00:00.000Z'))

    await s.uncheck(1, at(2))
    expect(db.rewatches.map((w) => w.episode)).toEqual([1])
    expect(JSON.stringify(mine('watches'))).toBe(first)

    const library = await s.load()
    expect(library.mine).toMatchObject([{ episode: 1, round: 2 }])
    expect(library.past?.map((w) => w.episode)).toEqual([1, 2])
  })

  it('counts an episode first seen during a second viewing as part of it', async () => {
    const s = store()
    await s.setRound(1, 2)
    await s.check(1, at(3))
    expect(db.rewatches).toHaveLength(0)
    expect((await s.load()).mine.map((w) => w.episode)).toEqual([3])
    await s.uncheck(1, at(3))
    expect(mine('watches').map((w) => w.episode)).toEqual([1, 2])
  })

  it('changes only the dates asked for, and never theirs', async () => {
    await store().setDate(1, [at(1)], now)
    expect(db.watches.map((w) => w.watched_at)).toEqual([now, '2026-03-02T12:00:00Z', '2026-03-01T12:00:00Z'])
  })
})

describe('lists', () => {
  it('saves for later, and keeps a watched show listed when unsaved', async () => {
    const s = store()
    await s.want({ id: 1, name: 'Show', seasons: [] })
    expect(mine('show_status')[0].status).toBe('want')
    await s.unwant(1)
    expect(mine('show_status')[0].status).toBe('watching')
  })

  it('removes everything of mine and leaves theirs', async () => {
    await store().remove(1)
    expect(db.watches.map((w) => w.user_id)).toEqual([them])
    expect(db.show_status).toHaveLength(0)
  })

  it('saves titles and lengths, and does not wipe them when the search sends none', async () => {
    const show = (await store().load()).shows[0] as Show
    const bare: Show = {
      ...show,
      seasons: show.seasons.map((x) => ({
        ...x, episodes: x.episodes.map(({ number, airDate }) => ({ number, airDate })),
      })),
    }
    await store().add(bare, [], null)
    expect(db.episodes[0]).toMatchObject({ name: 'Title 1', runtime: 50 })
    remote = { id: 9, name: 'New', posterPath: null, seasons: [{ number: 1, posterPath: null, episodes: [
      { number: 1, airDate: '2020-01-01', runtime: 42, name: 'Pilot' },
    ] }] }
    await store().add(await store().details(9), [], null)
    expect(db.episodes.at(-1)).toMatchObject({ tmdb_id: 9, name: 'Pilot', runtime: 42 })
  })
})

describe('recommendations', () => {
  const sent = () => ({ from_user: them, tmdb_id: 1, created_at: '2026-12-26', opened_at: null })

  it('never turns a show being watched into a saved one', async () => {
    db.recommendations = [sent()]
    expect((await store().load()).inbox?.map((s) => s.id)).toEqual([1])
    await store().dismissRecommendation(1)
    expect(mine('show_status')[0].status).toBe('watching')
    expect((await store().load()).inbox).toEqual([])
  })

})

describe('recap facts', () => {
  it('comes in one answer, and a show the server does not know is left out', async () => {
    remote = [{ id: 1, genres: ['Drama'], countries: ['KR'], year: 2016 }]
    expect(await store().about([1, 2])).toEqual({ 1: { genres: ['Drama'], countries: ['KR'], year: 2016 } })
  })
})

describe('suggestions', () => {
  const found = (id: number) => ({ id, name: `Show ${id}`, posterPath: null })
  const settle = () => new Promise((done) => setTimeout(done, 20))
  const popular = async (s: ReturnType<typeof store>) => (await s.discover([1])).popular.map((x) => x.id)

  it('shows the list from last time at once and the new one at the next look', async () => {
    remote = { forYou: [], popular: [found(2)] }
    expect(await popular(store())).toEqual([2])
    remote = { forYou: [], popular: [found(3)] }
    const reopened = store()
    expect(await popular(reopened)).toEqual([2])
    await settle()
    expect(await popular(reopened)).toEqual([3])
  })

  it('keeps no list after signing out', async () => {
    remote = { forYou: [], popular: [found(2)] }
    await store().discover([1])
    forgetSuggestions()
    remote = { forYou: [], popular: [found(3)] }
    expect(await popular(store())).toEqual([3])
  })
})
