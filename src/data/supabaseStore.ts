import type { SupabaseClient } from '@supabase/supabase-js'
import type { Library, Position, Show, Store, Watch } from './types'

const PAGE = 1000 // PostgREST returns at most this many rows per request

async function all<Row>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    const batch = data as Row[]
    rows.push(...batch)
    if (batch.length < PAGE) return rows
  }
}

type ShowRow = { tmdb_id: number; name: string; poster_path: string | null }
type SeasonRow = { tmdb_id: number; season: number; poster_path: string | null }
type EpisodeRow = { tmdb_id: number; season: number; episode: number; air_date: string | null }
type WatchRow = { user_id: string; tmdb_id: number; season: number; episode: number; watched_at: string | null }

const IMAGES = 'https://image.tmdb.org/t/p/w500'
const poster = (path: string | null) => (path ? `${IMAGES}${path}` : undefined)
const posterPath = (url?: string) => (url ? url.slice(IMAGES.length) : null)

const STALE_AFTER = 24 * 60 * 60 * 1000

type RemoteShow = {
  id: number
  name: string
  posterPath: string | null
  seasons: { number: number; posterPath: string | null; episodes: Show['seasons'][number]['episodes'] }[]
}
type RemoteFound = { id: number; name: string; year: string | null; posterPath: string | null }

export function supabaseStore(db: SupabaseClient, userId: string): Store {
  async function tmdb<T>(body: object): Promise<T> {
    const { data, error } = await db.functions.invoke('tmdb', { body })
    if (error) throw error
    return data as T
  }

  async function write(table: string, rows: object[], onConflict: string, ignoreDuplicates = false) {
    for (let i = 0; i < rows.length; i += PAGE) {
      const { error } = await db.from(table).upsert(rows.slice(i, i + PAGE), { onConflict, ignoreDuplicates })
      if (error) throw error
    }
  }

  async function details(showId: number): Promise<Show> {
    const show = await tmdb<RemoteShow>({ action: 'show', id: showId })
    return {
      id: show.id,
      name: show.name,
      posterUrl: poster(show.posterPath),
      seasons: show.seasons.map((s) => ({ number: s.number, posterUrl: poster(s.posterPath), episodes: s.episodes })),
    }
  }

  const saveShow = (show: Show, cached_at: string) =>
    write('shows',
      [{ tmdb_id: show.id, name: show.name, poster_path: posterPath(show.posterUrl), cached_at }],
      'tmdb_id')

  async function saveEpisodes(show: Show, cached_at: string) {
    await write('seasons',
      show.seasons.map((s) => ({
        tmdb_id: show.id, season: s.number, poster_path: posterPath(s.posterUrl), cached_at,
      })),
      'tmdb_id,season')
    await write('episodes',
      show.seasons.flatMap((s) =>
        s.episodes.map((e) => ({ tmdb_id: show.id, season: s.number, episode: e.number, air_date: e.airDate })),
      ),
      'tmdb_id,season,episode')
  }

  return {
    async load(): Promise<Library> {
      // `*` so the app keeps working before the greeting column exists.
      const members = await all<{ user_id: string; display_name: string; greeting?: string | null }>((a, b) =>
        db.from('allowed_users').select('*').order('user_id').range(a, b),
      )
      const me = members.find((m) => m.user_id === userId)
      if (!me) throw new Error('not-allowed')
      const other = members.find((m) => m.user_id !== userId)

      const watching = await all<{ tmdb_id: number }>((a, b) =>
        db.from('show_status').select('tmdb_id').eq('user_id', userId).eq('status', 'watching')
          .order('updated_at', { ascending: false }).order('tmdb_id').range(a, b),
      )
      const ids = watching.map((w) => w.tmdb_id)

      const theirs = other
        ? await all<{ tmdb_id: number }>((a, b) =>
            db.from('show_status').select('tmdb_id').eq('user_id', other.user_id).eq('status', 'watching')
              .order('updated_at', { ascending: false }).order('tmdb_id').range(a, b),
          )
        : []
      const theirIds = theirs.map((w) => w.tmdb_id).filter((id) => !ids.includes(id))
      const theirRows = theirIds.length
        ? await all<ShowRow>((a, b) => db.from('shows').select('*').in('tmdb_id', theirIds).order('tmdb_id').range(a, b))
        : []
      const names = {
        myName: me.display_name,
        partnerName: other?.display_name,
        greeting: me.greeting ?? undefined,
        partnerShows: theirIds.flatMap((id) =>
          theirRows
            .filter((s) => s.tmdb_id === id)
            .map((s) => ({ id, name: s.name, posterUrl: poster(s.poster_path) })),
        ),
      }
      if (!ids.length) return { shows: [], mine: [], partner: [], ...names }

      const [shows, seasons, episodes, watches] = await Promise.all([
        all<ShowRow>((a, b) => db.from('shows').select('*').in('tmdb_id', ids).order('tmdb_id').range(a, b)),
        all<SeasonRow>((a, b) =>
          db.from('seasons').select('*').in('tmdb_id', ids).order('tmdb_id').order('season').range(a, b),
        ),
        all<EpisodeRow>((a, b) =>
          db.from('episodes').select('*').in('tmdb_id', ids)
            .order('tmdb_id').order('season').order('episode').range(a, b),
        ),
        all<WatchRow>((a, b) =>
          db.from('watches').select('*').in('tmdb_id', ids)
            .order('user_id').order('tmdb_id').order('season').order('episode').range(a, b),
        ),
      ])

      const byId = new Map(shows.map((s) => [s.tmdb_id, s]))
      const toShow = (id: number): Show => {
        const show = byId.get(id)!
        return {
          id,
          name: show.name,
          posterUrl: poster(show.poster_path),
          seasons: seasons
            .filter((s) => s.tmdb_id === id)
            .map((s) => ({
              number: s.season,
              posterUrl: poster(s.poster_path),
              episodes: episodes
                .filter((e) => e.tmdb_id === id && e.season === s.season)
                .map((e) => ({ number: e.episode, airDate: e.air_date })),
            })),
        }
      }
      const toWatch = (w: WatchRow): Watch => ({
        showId: w.tmdb_id, season: w.season, episode: w.episode, watchedAt: w.watched_at,
      })
      return {
        ...names,
        shows: ids.filter((id) => byId.has(id)).map(toShow).filter((s) => s.seasons.length),
        mine: watches.filter((w) => w.user_id === userId).map(toWatch),
        partner: watches.filter((w) => w.user_id !== userId).map(toWatch),
      }
    },

    async check(showId: number, at: Position) {
      const { error } = await db.from('watches').upsert(
        { user_id: userId, tmdb_id: showId, ...at, watched_at: new Date().toISOString() },
        { onConflict: 'user_id,tmdb_id,season,episode', ignoreDuplicates: true },
      )
      if (error) throw error
    },

    async search(query) {
      const found = await tmdb<RemoteFound[]>({ action: 'search', query })
      return found.map((f) => ({ id: f.id, name: f.name, year: f.year, posterUrl: poster(f.posterPath) }))
    },

    details,

    async refresh() {
      // Shows either person is watching whose cached data is more than a day old.
      const watching = await all<{ tmdb_id: number }>((a, b) =>
        db.from('show_status').select('tmdb_id').eq('status', 'watching')
          .order('user_id').order('tmdb_id').range(a, b),
      )
      const ids = [...new Set(watching.map((w) => w.tmdb_id))]
      if (!ids.length) return false
      const cutoff = new Date(Date.now() - STALE_AFTER).toISOString()
      const stale = await all<{ tmdb_id: number }>((a, b) =>
        db.from('shows').select('tmdb_id').in('tmdb_id', ids).lt('cached_at', cutoff).order('tmdb_id').range(a, b),
      )
      let saved = false
      for (const { tmdb_id } of stale) {
        try {
          const show = await details(tmdb_id)
          const cached_at = new Date().toISOString()
          // The show row goes last: its time marks the whole refresh as done.
          await saveEpisodes(show, cached_at)
          await saveShow(show, cached_at)
          saved = true
        } catch {
          // Keep the old data and try again next time.
        }
      }
      return saved
    },

    // Order matters: each table refers to the one saved before it.
    async add(show, seen) {
      const cached_at = new Date().toISOString()
      await saveShow(show, cached_at)
      await saveEpisodes(show, cached_at)
      await write('watches',
        seen.map((at) => ({ user_id: userId, tmdb_id: show.id, ...at, watched_at: null })),
        'user_id,tmdb_id,season,episode', true)
      await write('show_status',
        [{ user_id: userId, tmdb_id: show.id, status: 'watching', updated_at: cached_at }],
        'user_id,tmdb_id')
    },

    async uncheck(showId: number, at: Position) {
      const { error } = await db.from('watches').delete()
        .match({ user_id: userId, tmdb_id: showId, season: at.season, episode: at.episode })
      if (error) throw error
    },
  }
}
