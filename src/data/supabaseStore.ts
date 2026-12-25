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

const poster = (path: string | null) => (path ? `https://image.tmdb.org/t/p/w500${path}` : undefined)

export function supabaseStore(db: SupabaseClient, userId: string): Store {
  return {
    async load(): Promise<Library> {
      const members = await all<{ user_id: string }>((a, b) =>
        db.from('allowed_users').select('user_id').order('user_id').range(a, b),
      )
      if (!members.some((m) => m.user_id === userId)) throw new Error('not-allowed')

      const watching = await all<{ tmdb_id: number }>((a, b) =>
        db.from('show_status').select('tmdb_id').eq('user_id', userId).eq('status', 'watching')
          .order('updated_at', { ascending: false }).order('tmdb_id').range(a, b),
      )
      const ids = watching.map((w) => w.tmdb_id)
      if (!ids.length) return { shows: [], mine: [], partner: [] }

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

    async uncheck(showId: number, at: Position) {
      const { error } = await db.from('watches').delete()
        .match({ user_id: userId, tmdb_id: showId, season: at.season, episode: at.episode })
      if (error) throw error
    },
  }
}
