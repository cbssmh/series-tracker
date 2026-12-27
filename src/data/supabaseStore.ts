import type { SupabaseClient } from '@supabase/supabase-js'
import type { Backup, Row } from './export'
import { recapYear } from './recap'
import type { Providers } from './providers'
import { ratingsOf } from './ratings'
import type { About, Discovery, Emoji, Found, Library, Person, Position, Ratings, Show, Store, Watch } from './types'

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

/** The app goes out before the database change is approved: a table not there yet reads as empty. */
const optional = <T,>(rows: Promise<T[]>): Promise<T[]> =>
  rows.catch((error) => {
    if (error?.code === 'PGRST205' || error?.code === '42P01') return []
    throw error
  })

function inGroups<T>(list: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const list = groups.get(key(row))
    if (list) list.push(row)
    else groups.set(key(row), [row])
  }
  return groups
}

type ShowRow = { tmdb_id: number; name: string; poster_path: string | null }
type SeasonRow = { tmdb_id: number; season: number; poster_path: string | null }
type EpisodeRow = { tmdb_id: number; season: number; episode: number; air_date: string | null; runtime?: number | null; name?: string | null }
type StatusRow = { tmdb_id: number; status: string; updated_at: string; round?: number }
type KeyRow = { tmdb_id: number; season: number; episode: number }
type SentRow = { from_user: string; tmdb_id: number; created_at: string; opened_at: string | null }
type ReactionRow = KeyRow & { user_id: string; emoji: Emoji }
type ReviewRow = { user_id: string; tmdb_id: number; season: number; rating: number | null; body: string | null }
type WatchRow = {
  user_id: string
  tmdb_id: number
  season: number
  episode: number
  watched_at: string | null
  created_at?: string
  round?: number
}

const IMAGES = 'https://image.tmdb.org/t/p/w500'
const poster = (path: string | null) => (path ? `${IMAGES}${path}` : undefined)
const posterPath = (url?: string) => (url ? url.slice(IMAGES.length) : null)

const STALE_AFTER = 24 * 60 * 60 * 1000

type RemoteShow = {
  id: number
  name: string
  posterPath: string | null
  seasons: { number: number; posterPath: string | null; episodes: Show['seasons'][number]['episodes'] }[]
  genres?: string[]
  countries?: string[]
  year?: number | null
  rating?: number | null
}
type RemotePerson = { id: number; name: string; role: string | null; photoPath: string | null }
type RemoteFound = { id: number; name: string; year: string | null; posterPath: string | null }

const SUGGESTED = 'kiki-suggested:'
/** TMDB's terms allow keeping its data for six months; a month is plenty for a list of what is popular. */
const MONTH = 30 * 24 * 60 * 60 * 1000

// Storage can be missing or full; the list is then simply fetched as before.
function lastSuggestions(userId: string): Discovery | undefined {
  try {
    const { at, answer } = JSON.parse(localStorage.getItem(SUGGESTED + userId) ?? 'null') ?? {}
    return Date.now() - at < MONTH && answer.forYou && answer.popular ? answer : undefined
  } catch {
    return undefined
  }
}
function keepSuggestions(userId: string, answer: Discovery) {
  try {
    localStorage.setItem(SUGGESTED + userId, JSON.stringify({ at: Date.now(), answer }))
  } catch {
    /* fetched again next time */
  }
}
/** Signing out leaves no list behind on the phone. */
export function forgetSuggestions() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(SUGGESTED)) localStorage.removeItem(key)
  } catch {
    /* nothing was kept */
  }
}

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

  const key = (showId: number, at: Position) => ({ user_id: userId, tmdb_id: showId, season: at.season, episode: at.episode })

  /** Which viewing of the show I am on. Read each time, so another phone cannot leave it out of date. */
  async function roundOf(showId: number): Promise<number> {
    const { data, error } = await db.from('show_status').select('*').match({ user_id: userId, tmdb_id: showId })
    if (error) throw error
    return (data?.[0] as StatusRow | undefined)?.round ?? 1
  }

  /** Episodes seen for the first time go to `watches`, ones seen before to `rewatches`. */
  async function markWatched(showId: number, ats: Position[], watchedAt: string | null) {
    const round = await roundOf(showId)
    const rows = (list: Position[], extra: object) => list.map((at) => ({ ...key(showId, at), watched_at: watchedAt, ...extra }))
    if (round === 1) return write('watches', rows(ats, {}), 'user_id,tmdb_id,season,episode', true)
    const before = await all<WatchRow>((a, b) =>
      db.from('watches').select('*').match({ user_id: userId, tmdb_id: showId })
        .order('season').order('episode').range(a, b),
    )
    const seen = (at: Position) => before.find((w) => w.season === at.season && w.episode === at.episode)
    await write('watches', rows(ats.filter((at) => !seen(at)), { round }), 'user_id,tmdb_id,season,episode', true)
    // Ones first watched during this very viewing are already counted.
    const again = ats.filter((at) => seen(at) && seen(at)!.round !== round)
    await write('rewatches', rows(again, { round }), 'user_id,tmdb_id,season,episode,round', true)
  }

  const offers = new Map<string, Providers>()
  async function providers(showId: number, season: number): Promise<Providers> {
    const key = `${showId}/${season}`
    const data = offers.get(key) ?? (await tmdb<Providers>({ action: 'providers', id: showId, season }))
    offers.set(key, data)
    return data
  }

  async function details(showId: number): Promise<Show> {
    const show = await tmdb<RemoteShow>({ action: 'show', id: showId })
    return {
      id: show.id,
      name: show.name,
      posterUrl: poster(show.posterPath),
      genres: show.genres,
      countries: show.countries,
      year: show.year,
      rating: show.rating,
      seasons: show.seasons.map((s) => ({ number: s.number, posterUrl: poster(s.posterPath), episodes: s.episodes })),
    }
  }

  /** Asked once per visit; a failure is asked again. */
  function kept<T>(load: (id: number) => Promise<T>) {
    const held = new Map<number, Promise<T>>()
    return (id: number) => {
      let answer = held.get(id)
      if (!answer) {
        held.set(id, (answer = load(id)))
        answer.catch(() => held.delete(id))
      }
      return answer
    }
  }
  const toFound = ({ posterPath, ...rest }: RemoteFound): Found => ({ ...rest, posterUrl: poster(posterPath) })
  const ratings = kept<Ratings>((id) => details(id).then(ratingsOf))
  const cast = kept<Person[]>(async (id) =>
    (await tmdb<RemotePerson[]>({ action: 'cast', id })).map(({ photoPath, ...rest }) => ({
      ...rest,
      photoUrl: photoPath ? `https://image.tmdb.org/t/p/w185${photoPath}` : undefined,
    })),
  )
  const credits = kept<Found[]>(async (id) => (await tmdb<RemoteFound[]>({ action: 'credits', id })).map(toFound))

  const suggestions = new Map<string, Discovery>()
  async function ask(likedIds: number[]): Promise<Discovery> {
    const data = await tmdb<{ forYou: RemoteFound[]; popular: RemoteFound[] }>({ action: 'discover', ids: likedIds })
    const answer = { forYou: data.forYou.map(toFound), popular: data.popular.map(toFound) }
    suggestions.set(likedIds.join(), answer)
    keepSuggestions(userId, answer)
    return answer
  }
  async function discover(likedIds: number[]): Promise<Discovery> {
    const key = likedIds.join()
    const held = suggestions.get(key)
    if (held) return held
    const last = lastSuggestions(userId)
    if (!last) return ask(likedIds)
    // The list from last time shows at once. The new one waits for the next look, so nothing moves under a finger.
    suggestions.set(key, last)
    ask(likedIds).catch(() => {})
    return last
  }

  const known = new Map<number, About>()
  async function about(showIds: number[]) {
    const missing = showIds.filter((id) => !known.has(id))
    for (const group of inGroups(missing, 50)) {
      try {
        for (const { id, ...rest } of await tmdb<(About & { id: number })[]>({ action: 'about', ids: group })) {
          known.set(id, rest)
        }
      } catch {
        // The app goes out before the function is approved: ask show by show, as before.
        for (const few of inGroups(group, 6)) {
          await Promise.all(
            few.map((id) =>
              details(id).then((d) => known.set(id, { genres: d.genres, countries: d.countries, year: d.year }), () => {}),
            ),
          )
        }
      }
    }
    return Object.fromEntries(showIds.flatMap((id) => (known.has(id) ? [[id, known.get(id)!]] : [])))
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
    const lengths = show.seasons.some((s) => s.episodes.some((e) => e.runtime != null))
    const titles = show.seasons.some((s) => s.episodes.some((e) => e.name != null))
    await write('episodes',
      show.seasons.flatMap((s) =>
        s.episodes.map((e) => ({
          tmdb_id: show.id, season: s.number, episode: e.number, air_date: e.airDate,
          // Every row needs the same columns, and an older search function sends no lengths at all.
          ...(lengths && { runtime: e.runtime ?? null }),
          ...(titles && { name: e.name ?? null }),
        })),
      ),
      'tmdb_id,season,episode')
  }

  // A show the other person sent stays on top until it is added or dismissed.
  async function dealtWith(showId: number) {
    const { error } = await db.from('recommendations').update({ opened_at: new Date().toISOString() })
      .eq('tmdb_id', showId).neq('from_user', userId)
    if (error) throw error
  }

  return {
    about,
    ratings,
    discover,
    cast,
    credits,

    async load(): Promise<Library> {
      // Each request is a trip to the server, so whatever does not depend on another goes out together.
      const [members, statuses, sends, favoriteRows, picks, goals, worn] = await Promise.all([
        // `*` so the app keeps working before the greeting column exists.
        all<{ user_id: string; display_name: string; greeting?: string | null }>((a, b) =>
          db.from('allowed_users').select('*').order('user_id').range(a, b),
        ),
        all<StatusRow & { user_id: string }>((a, b) =>
          db.from('show_status').select('*').in('status', ['watching', 'dropped', 'want'])
            .order('updated_at', { ascending: false }).order('tmdb_id').order('user_id').range(a, b),
        ),
        all<SentRow>((a, b) =>
          db.from('recommendations').select('*')
            .order('created_at', { ascending: false }).order('from_user').order('tmdb_id').range(a, b),
        ),
        all<{ user_id: string; show_ids: number[] }>((a, b) =>
          db.from('favorites').select('*').order('user_id').range(a, b),
        ),
        // The year follows the same rule as the recap screen.
        all<{ user_id: string; show_ids: number[] }>((a, b) =>
          db.from('year_picks').select('*').eq('year', recapYear(new Date())).order('user_id').range(a, b),
        ),
        optional(all<{ user_id: string; year: number; shows: number }>((a, b) =>
          db.from('goals').select('*').in('year', [new Date().getFullYear(), new Date().getFullYear() - 1]).order('user_id').order('year').range(a, b),
        )),
        optional(all<{ user_id: string; badge: string; label: string; icon: string }>((a, b) =>
          db.from('worn_badges').select('*').order('user_id').range(a, b),
        )),
      ])
      const me = members.find((m) => m.user_id === userId)
      if (!me) throw new Error('not-allowed')
      const other = members.find((m) => m.user_id !== userId)

      const watching = statuses.filter((w) => w.user_id === userId)
      // Stopped shows count too: what was watched of them stays in the other person's activity.
      const theirs = other ? statuses.filter((w) => w.user_id === other.user_id) : []
      const ids = watching.map((w) => w.tmdb_id)
      const unopened = sends.filter((r) => r.from_user !== userId && !r.opened_at).map((r) => r.tmdb_id)
      const every = [...new Set([...ids, ...theirs.map((w) => w.tmdb_id), ...unopened])]
      const favoritesOf = (id?: string) => favoriteRows.find((r) => r.user_id === id)?.show_ids ?? []
      const favorites = favoritesOf(userId)
      const partnerFavorites = favoritesOf(other?.user_id)
      const wornBy = (id?: string) => {
        const row = worn.find((r) => r.user_id === id)
        return row && { id: row.badge, label: row.label, icon: row.icon }
      }
      const names = {
        goal: goals.find((r) => r.user_id === userId && r.year === new Date().getFullYear())?.shows,
        lastGoal: goals.find((r) => r.user_id === userId && r.year === new Date().getFullYear() - 1)?.shows,
        badge: wornBy(userId),
        partnerBadge: wornBy(other?.user_id),
        myName: me.display_name,
        partnerName: other?.display_name,
        greeting: me.greeting ?? undefined,
        since: Object.fromEntries(watching.map((w) => [w.tmdb_id, w.updated_at])),
        partnerSince: Object.fromEntries(theirs.map((w) => [w.tmdb_id, w.updated_at])),
        partnerDropped: theirs.filter((w) => w.status === 'dropped').map((w) => w.tmdb_id),
        sent: sends.filter((r) => r.from_user === userId).map((r) => r.tmdb_id),
      }
      const dropped = watching.filter((w) => w.status === 'dropped').map((w) => w.tmdb_id)
      const toWatch = (w: WatchRow): Watch => ({
        showId: w.tmdb_id, season: w.season, episode: w.episode, watchedAt: w.watched_at,
        ...(!w.watched_at && w.created_at && { loggedAt: w.created_at }),
        ...((w.round ?? 1) > 1 && { round: w.round }),
      })
      const rounds = (rows: StatusRow[]): Record<number, number> =>
        Object.fromEntries(rows.filter((w) => (w.round ?? 1) > 1).map((w) => [w.tmdb_id, w.round!]))
      const myRounds = rounds(watching)
      const theirRounds = rounds(theirs)
      const none = {
        shows: [], partnerShows: [], mine: [], partner: [], reactions: [], reviews: [], locked: [],
        dropped, favorites, partnerFavorites, watchlist: [], partnerWatchlist: [],
      }
      if (!every.length) return { ...none, ...names }

      // Episodes and watches run to thousands of rows, which come a page at a time: a few shows per
      // request, side by side, instead of page after page. Sorted, so rows keep their order.
      const groups = inGroups([...every].sort((a, b) => a - b), 12)
      const byGroup = <T,>(read: (group: number[]) => Promise<T[]>) => Promise.all(groups.map(read)).then((r) => r.flat())

      // A failed read fails the whole load: showing part of the records would look like they were lost.
      const [shows, seasons, episodes, watches, reactions, reviews, announced, series, rewatches] = await Promise.all([
        all<ShowRow>((a, b) => db.from('shows').select('*').in('tmdb_id', every).order('tmdb_id').range(a, b)),
        all<SeasonRow>((a, b) =>
          db.from('seasons').select('*').in('tmdb_id', every).order('tmdb_id').order('season').range(a, b),
        ),
        byGroup((group) =>
          all<EpisodeRow>((a, b) =>
            db.from('episodes').select('*').in('tmdb_id', group)
              .order('tmdb_id').order('season').order('episode').range(a, b),
          ),
        ),
        byGroup((group) =>
          all<WatchRow>((a, b) =>
            db.from('watches').select('*').in('tmdb_id', group)
              .order('user_id').order('tmdb_id').order('season').order('episode').range(a, b),
          ),
        ),
        all<ReactionRow>((a, b) =>
          db.from('reactions').select('*').in('tmdb_id', every)
            .order('user_id').order('tmdb_id').order('season').order('episode').range(a, b),
        ),
        all<ReviewRow>((a, b) =>
          db.from('season_reviews').select('*').in('tmdb_id', every)
            .order('user_id').order('tmdb_id').order('season').range(a, b),
        ),
        all<KeyRow>((a, b) => db.rpc('partner_reacted').range(a, b)),
        all<Omit<ReviewRow, 'season'>>((a, b) =>
          db.from('series_reviews').select('*').in('tmdb_id', every).order('user_id').order('tmdb_id').range(a, b),
        ),
        all<WatchRow>((a, b) =>
          db.from('rewatches').select('*').in('tmdb_id', every)
            .order('user_id').order('tmdb_id').order('season').order('episode').order('round').range(a, b),
        ),
      ])
      const visible = new Set(
        reactions.filter((r) => r.user_id !== userId).map((r) => `${r.tmdb_id}/${r.season}/${r.episode}`),
      )

      const byId = new Map(shows.map((s) => [s.tmdb_id, s]))
      const seasonsOf = groupBy(seasons, (s) => `${s.tmdb_id}`)
      const episodesOf = groupBy(episodes, (e) => `${e.tmdb_id}/${e.season}`)
      const toShow = (id: number): Show => {
        const show = byId.get(id)!
        return {
          id,
          name: show.name,
          posterUrl: poster(show.poster_path),
          seasons: (seasonsOf.get(`${id}`) ?? []).map((s) => ({
            number: s.season,
            posterUrl: poster(s.poster_path),
            episodes: (episodesOf.get(`${id}/${s.season}`) ?? []).map((e) => ({
              number: e.episode, airDate: e.air_date, runtime: e.runtime, name: e.name,
            })),
          })),
        }
      }
      // Progress follows the viewing each person is on; the others are history.
      const split = (rows: WatchRow[], on: Record<number, number>) => {
        const list = rows.map(toWatch)
        const current = (w: Watch) => (w.round ?? 1) === (on[w.showId] ?? 1)
        return [list.filter(current), list.filter((w) => !current(w))] as const
      }
      const everything = [...watches, ...rewatches]
      const [mine, past] = split(everything.filter((w) => w.user_id === userId), myRounds)
      const [partner, partnerPast] = split(everything.filter((w) => w.user_id !== userId), theirRounds)
      // Saved for later: titles and posters are enough for the list.
      const saved = (rows: { tmdb_id: number; status: string }[]): Show[] =>
        rows
          .filter((w) => w.status === 'want' && byId.has(w.tmdb_id))
          .map((w) => ({ id: w.tmdb_id, name: byId.get(w.tmdb_id)!.name, posterUrl: poster(byId.get(w.tmdb_id)!.poster_path), seasons: [] }))
      // A saved show only counts as started if something of it was watched (saved to watch again).
      const started = (rows: { tmdb_id: number; status: string }[], seen: Watch[]) =>
        rows.filter((w) => w.status !== 'want' || seen.some((x) => x.showId === w.tmdb_id)).map((w) => w.tmdb_id)
      const myIds = started(watching, [...mine, ...past])
      const onlyTheirs = started(theirs, [...partner, ...partnerPast]).filter((id) => !myIds.includes(id))
      return {
        ...names,
        dropped,
        reactions: reactions.map((r) => ({
          showId: r.tmdb_id, season: r.season, episode: r.episode, emoji: r.emoji, mine: r.user_id === userId,
        })),
        favorites,
        partnerFavorites,
        picks: picks.find((r) => r.user_id === userId)?.show_ids ?? [],
        partnerPicks: picks.find((r) => r.user_id !== userId)?.show_ids ?? [],
        watchlist: saved(watching),
        partnerWatchlist: saved(theirs),
        inbox: unopened
          .filter((id) => byId.has(id))
          .map((id) => ({ id, name: byId.get(id)!.name, posterUrl: poster(byId.get(id)!.poster_path), seasons: [] })),
        // Season 0 stands for the whole series (specials are never loaded).
        reviews: [...reviews, ...series.map((r) => ({ ...r, season: 0 }))].map((r) => ({
          showId: r.tmdb_id, season: r.season, rating: Number(r.rating ?? 0), body: r.body ?? '',
          mine: r.user_id === userId,
        })),
        locked: announced
          .filter((k) => !visible.has(`${k.tmdb_id}/${k.season}/${k.episode}`))
          .map((k) => ({ showId: k.tmdb_id, season: k.season, episode: k.episode })),
        shows: myIds.filter((id) => byId.has(id)).map(toShow).filter((s) => s.seasons.length),
        partnerShows: onlyTheirs.filter((id) => byId.has(id)).map(toShow).filter((s) => s.seasons.length),
        mine,
        partner,
        past,
        partnerPast,
        rounds: myRounds,
      }
    },

    setFavorites: (showIds) => write('favorites', [{ user_id: userId, show_ids: showIds }], 'user_id'),

    check: (showId, at) => markWatched(showId, [at], new Date().toISOString()),

    checkMany: markWatched,

    async setRound(showId, round) {
      const { error } = await db.from('show_status')
        .update({ round, status: 'watching', updated_at: new Date().toISOString() })
        .match({ user_id: userId, tmdb_id: showId })
      if (error) throw error
    },

    async react(showId, at, emoji) {
      if (emoji) return write('reactions', [{ ...key(showId, at), emoji }], 'user_id,tmdb_id,season,episode')
      const { error } = await db.from('reactions').delete().match(key(showId, at))
      if (error) throw error
    },

    review: async (showId, season, rating, body) => {
      if (!rating) {
        const { error } = await db
          .from(season === 0 ? 'series_reviews' : 'season_reviews')
          .delete()
          .match({ user_id: userId, tmdb_id: showId, ...(season !== 0 && { season }) })
        if (error) throw error
        return
      }
      return season === 0
        ? write('series_reviews', [{ user_id: userId, tmdb_id: showId, rating, body }], 'user_id,tmdb_id')
        : write('season_reviews', [{ user_id: userId, tmdb_id: showId, season, rating, body }], 'user_id,tmdb_id,season')
    },

    setDropped: (showId, dropped) =>
      write('show_status',
        [{ user_id: userId, tmdb_id: showId, status: dropped ? 'dropped' : 'watching', updated_at: new Date().toISOString() }],
        'user_id,tmdb_id'),

    async remove(showId) {
      // The status row goes last: if anything fails, the show is still listed and can be removed again.
      const { data, error: unread } = await db.from('favorites').select('show_ids').eq('user_id', userId)
      if (unread) throw unread
      const picked: number[] = data?.[0]?.show_ids ?? []
      if (picked.includes(showId)) {
        await write('favorites', [{ user_id: userId, show_ids: picked.filter((id) => id !== showId) }], 'user_id')
      }
      for (const table of ['reactions', 'season_reviews', 'series_reviews', 'rewatches', 'watches', 'show_status']) {
        const { error } = await db.from(table).delete().match({ user_id: userId, tmdb_id: showId })
        if (error) throw error
      }
    },

    async export() {
      // Ordered by primary key so that paging never skips or repeats a row.
      const table = (name: string, keys: string[], columns = '*', ids?: Row[string][]) =>
        all<Row>((a, b) => {
          let q = db.from(name).select(columns)
          if (ids) q = q.in('tmdb_id', ids)
          for (const key of keys) q = q.order(key)
          return q.range(a, b)
        })
      const [members, watches, show_status, reactions, season_reviews, series_reviews, favorites, rewatches] = await Promise.all([
        // Named columns: the welcome note is not part of an export.
        table('allowed_users', ['user_id'], 'user_id,display_name'),
        table('watches', ['user_id', 'tmdb_id', 'season', 'episode']),
        table('show_status', ['user_id', 'tmdb_id']),
        table('reactions', ['user_id', 'tmdb_id', 'season', 'episode']),
        table('season_reviews', ['user_id', 'tmdb_id', 'season']),
        table('series_reviews', ['user_id', 'tmdb_id']),
        table('favorites', ['user_id']),
        table('rewatches', ['user_id', 'tmdb_id', 'season', 'episode', 'round']),
      ])
      const [recommendations, year_picks] = await Promise.all([
        table('recommendations', ['from_user', 'tmdb_id']),
        table('year_picks', ['user_id', 'year']),
      ])
      const [goals, worn_badges] = await Promise.all([
        optional(table('goals', ['user_id', 'year'])),
        optional(table('worn_badges', ['user_id'])),
      ])
      const ids = [...new Set([watches, show_status, reactions, season_reviews, series_reviews, recommendations].flat().map((r) => r.tmdb_id))]
      const [shows, seasons, episodes] = ids.length
        ? await Promise.all([
            table('shows', ['tmdb_id'], '*', ids),
            table('seasons', ['tmdb_id', 'season'], '*', ids),
            table('episodes', ['tmdb_id', 'season', 'episode'], '*', ids),
          ])
        : [[], [], []]
      return {
        app: 'series-tracker', version: 1, exportedAt: new Date().toISOString(), me: userId,
        members, shows, seasons, episodes, watches, show_status, reactions, season_reviews, series_reviews, favorites,
        rewatches, recommendations, year_picks, goals, worn_badges,
      } satisfies Backup
    },

    async search(query) {
      const found = await tmdb<RemoteFound[]>({ action: 'search', query })
      return found.map((f) => ({ id: f.id, name: f.name, year: f.year, posterUrl: poster(f.posterPath) }))
    },

    details,
    providers,

    async refresh() {
      // Shows either person is watching whose cached data is more than a day old.
      const watching = await all<{ tmdb_id: number }>((a, b) =>
        db.from('show_status').select('tmdb_id').in('status', ['watching', 'want', 'dropped'])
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
    async add(show, seen, watchedAt) {
      const cached_at = new Date().toISOString()
      await saveShow(show, cached_at)
      await saveEpisodes(show, cached_at)
      await markWatched(show.id, seen, watchedAt)
      await write('show_status',
        [{ user_id: userId, tmdb_id: show.id, status: 'watching', updated_at: cached_at }],
        'user_id,tmdb_id')
      await dealtWith(show.id)
    },

    async setDate(showId, ats, watchedAt) {
      const round = await roundOf(showId)
      // Only the viewing on screen changes; earlier dates stay.
      for (const table of round === 1 ? ['watches'] : ['watches', 'rewatches']) {
        for (const season of new Set(ats.map((at) => at.season))) {
          const { error } = await db.from(table).update({ watched_at: watchedAt })
            .match({ user_id: userId, tmdb_id: showId, season, ...(round > 1 && { round }) })
            .in('episode', ats.filter((at) => at.season === season).map((at) => at.episode))
          if (error) throw error
        }
      }
    },

    async want(show) {
      const cached_at = new Date().toISOString()
      await saveShow(show, cached_at)
      await saveEpisodes(show, cached_at)
      await write('show_status',
        [{ user_id: userId, tmdb_id: show.id, status: 'want', updated_at: cached_at }],
        'user_id,tmdb_id')
      await dealtWith(show.id)
    },

    setYearPicks: (year, showIds) =>
      write('year_picks', [{ user_id: userId, year, show_ids: showIds }], 'user_id,year'),

    async setGoal(year, shows) {
      if (shows !== null) return write('goals', [{ user_id: userId, year, shows }], 'user_id,year')
      const { error } = await db.from('goals').delete().match({ user_id: userId, year })
      if (error) throw error
    },

    async setBadge(badge) {
      if (badge) {
        const { id, label, icon } = badge
        return write('worn_badges', [{ user_id: userId, badge: id, label, icon }], 'user_id')
      }
      const { error } = await db.from('worn_badges').delete().match({ user_id: userId })
      if (error) throw error
    },

    async recommend(show) {
      const cached_at = new Date().toISOString()
      await saveShow(show, cached_at)
      await saveEpisodes(show, cached_at)
      await write('recommendations', [{ from_user: userId, tmdb_id: show.id }], 'from_user,tmdb_id', true)
    },

    dismissRecommendation: (showId) => dealtWith(showId),

    async unwant(showId) {
      const key = { user_id: userId, tmdb_id: showId, status: 'want' }
      const { data, error: unread } = await db.from('watches').select('episode')
        .match({ user_id: userId, tmdb_id: showId }).limit(1)
      if (unread) throw unread
      // A show saved to watch again keeps its place among the watched ones.
      const { error } = data?.length
        ? await db.from('show_status').update({ status: 'watching' }).match(key)
        : await db.from('show_status').delete().match(key)
      if (error) throw error
    },

    async uncheck(showId, at) {
      const round = await roundOf(showId)
      for (const table of round === 1 ? ['watches'] : ['watches', 'rewatches']) {
        const { error } = await db.from(table).delete().match({ ...key(showId, at), ...(round > 1 && { round }) })
        if (error) throw error
      }
    },
  }
}
