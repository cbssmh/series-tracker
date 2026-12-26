// TMDB proxy. The TMDB key stays on the server; only allowed accounts may call this.
// Single file without imports so it can be pasted into the Supabase dashboard editor.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

async function isMember(req: Request): Promise<boolean> {
  const authorization = req.headers.get('authorization')
  const apikey = req.headers.get('apikey')
  if (!authorization || !apikey) return false
  // The database checks the token; anything but an allowed account gets no `true`.
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/is_member`, {
    method: 'POST',
    headers: { authorization, apikey, 'Content-Type': 'application/json' },
    body: '{}',
  })
  return res.ok && (await res.json()) === true
}

async function tmdb(path: string, params: Record<string, string> = {}) {
  const key = Deno.env.get('TMDB_API_KEY') ?? ''
  const url = new URL(`https://api.themoviedb.org/3${path}`)
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value)
  // TMDB hands out two kinds of credential: a short API key or a long read access token.
  const token = key.startsWith('eyJ')
  if (!token) url.searchParams.set('api_key', key)
  const res = await fetch(url, token ? { headers: { authorization: `Bearer ${key}` } } : {})
  if (!res.ok) throw new Error(`TMDB ${res.status}`)
  return res.json()
}

const found = (s: any) => ({
  id: s.id,
  name: s.name,
  year: s.first_air_date?.slice(0, 4) || null,
  posterPath: s.poster_path ?? null,
})

async function search(query: string) {
  const data = await tmdb('/search/tv', { query, include_adult: 'false' })
  return data.results.slice(0, 12).map(found)
}

// TMDB rates out of 10; the app shows five stars. A handful of votes says nothing, so those are left out.
const score = (x: any) => (x.vote_count >= 5 ? Math.round(x.vote_average * 5) / 10 : null)

// Talk and news programmes crowd the lists and credits without being series anyone tracks.
const series = (s: any) => !(s.genre_ids ?? []).some((g: number) => g === 10767 || g === 10763)

// "For you" from the shows the person liked, and what is popular this week everywhere.
async function discover(seeds: number[]) {
  const [trending, ...lists] = await Promise.all([
    tmdb('/trending/tv/week'),
    // One show TMDB cannot give must not lose the rest.
    ...seeds.map((id) => tmdb(`/tv/${id}/recommendations`).catch(() => ({ results: [] }))),
  ])
  // Suggested by several of them, and high on their lists, comes first.
  const ranked = new Map<number, { show: any; points: number }>()
  for (const list of lists) {
    list.results.filter(series).forEach((show: any, i: number) => {
      const entry = ranked.get(show.id) ?? { show, points: 0 }
      entry.points += 1 - i / 40
      ranked.set(show.id, entry)
    })
  }
  return {
    forYou: [...ranked.values()]
      .filter((e) => !seeds.includes(e.show.id))
      .sort((a, b) => b.points - a.points)
      .slice(0, 40)
      .map((e) => found(e.show)),
    popular: trending.results.filter(series).map(found),
  }
}

async function cast(id: number) {
  const data = await tmdb(`/tv/${id}/aggregate_credits`)
  return data.cast.slice(0, 24).map((p: any) => ({
    id: p.id,
    name: p.name,
    role: p.roles?.[0]?.character || null,
    photoPath: p.profile_path ?? null,
  }))
}

async function credits(person: number) {
  const data = await tmdb(`/person/${person}/tv_credits`)
  const shows = new Map<number, any>()
  for (const s of data.cast) {
    if (series(s) && !/^(self|himself|herself)\b/i.test(s.character ?? '')) shows.set(s.id, s)
  }
  return [...shows.values()].sort((a, b) => b.vote_count - a.vote_count).slice(0, 24).map(found)
}

async function show(id: number) {
  const base = await tmdb(`/tv/${id}`)
  const numbers: number[] = base.seasons.map((s: any) => s.season_number).filter((n: number) => n >= 1)
  const seasons = []
  // TMDB allows up to 20 appended responses per request.
  for (let i = 0; i < numbers.length; i += 20) {
    const chunk = numbers.slice(i, i + 20)
    const data = await tmdb(`/tv/${id}`, { append_to_response: chunk.map((n) => `season/${n}`).join(',') })
    for (const number of chunk) {
      const season = data[`season/${number}`]
      if (!season?.episodes?.length) continue
      seasons.push({
        number,
        posterPath: season.poster_path ?? null,
        episodes: season.episodes.map((e: any) => ({
          number: e.episode_number,
          airDate: e.air_date || null,
          runtime: e.runtime || null,
          name: e.name || null,
          rating: score(e),
        })),
      })
    }
  }
  return {
    id: base.id,
    name: base.name,
    posterPath: base.poster_path ?? null,
    rating: score(base),
    seasons,
    genres: (base.genres ?? []).map((g: any) => g.name),
    countries: base.origin_country ?? [],
    year: Number(base.first_air_date?.slice(0, 4)) || null,
  }
}

// Genre, country and first year of many shows in one call, for the year's recap.
async function about(ids: number[]) {
  const facts = []
  for (let i = 0; i < ids.length; i += 10) {
    const some = await Promise.all(
      ids.slice(i, i + 10).map((id) =>
        tmdb(`/tv/${id}`).then(
          (s) => ({
            id,
            genres: (s.genres ?? []).map((g: any) => g.name),
            countries: s.origin_country ?? [],
            year: Number(s.first_air_date?.slice(0, 4)) || null,
          }),
          () => null, // one show TMDB cannot give must not lose the rest
        ),
      ),
    )
    facts.push(...some.filter(Boolean))
  }
  return facts
}

// Where a season can be watched, from JustWatch through TMDB. Free and ad-paid offers count as streaming.
// TMDB often has nothing per season, so a country without it gets what is listed for the whole series.
async function providers(id: number, season: number) {
  const listed = async (path: string) => {
    const data = await tmdb(`${path}/watch/providers`)
    const names = (offers: any, kinds: string[]) => [
      ...new Set<string>(
        kinds
          .flatMap((kind) => offers[kind] ?? [])
          .sort((a: any, b: any) => a.display_priority - b.display_priority)
          .map((p: any) => p.provider_name),
      ),
    ]
    return (country: string) => {
      const offers = data.results?.[country] ?? {}
      return { stream: names(offers, ['flatrate', 'free', 'ads']), rent: names(offers, ['rent', 'buy']) }
    }
  }
  const countries = ['KR', 'DE']
  const own = await listed(`/tv/${id}/season/${season}`)
  const empty = (country: string) => own(country).stream.length + own(country).rent.length === 0
  const series = countries.some(empty) ? await listed(`/tv/${id}`) : own
  return Object.fromEntries(countries.map((c) => [c, empty(c) ? series(c) : own(c)]))
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return reply({ error: 'method' }, 405)
  try {
    if (!(await isMember(req))) return reply({ error: 'not allowed' }, 401)
    const body = await req.json()
    if (body.action === 'search' && typeof body.query === 'string' && body.query.trim()) {
      return reply(await search(body.query.trim().slice(0, 100)))
    }
    if (body.action === 'show' && Number.isInteger(body.id) && body.id > 0) {
      return reply(await show(body.id))
    }
    const valid = (n: unknown) => Number.isInteger(n) && (n as number) > 0
    if (body.action === 'about' && Array.isArray(body.ids) && body.ids.length <= 50 && body.ids.every(valid)) {
      return reply(await about(body.ids))
    }
    if (body.action === 'discover' && Array.isArray(body.ids) && body.ids.length <= 8 && body.ids.every(valid)) {
      return reply(await discover(body.ids))
    }
    if (body.action === 'cast' && valid(body.id)) return reply(await cast(body.id))
    if (body.action === 'credits' && valid(body.id)) return reply(await credits(body.id))
    if (body.action === 'providers' && valid(body.id) && valid(body.season)) {
      return reply(await providers(body.id, body.season))
    }
    return reply({ error: 'bad request' }, 400)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return reply({ error: 'upstream' }, 502)
  }
})
