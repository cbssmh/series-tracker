import type { Position, Season, Show, Watch } from './types'

const order = (a: Position, b: Position) => a.season - b.season || a.episode - b.episode

export function lastWatched(watches: Watch[], showId: number): Watch | undefined {
  return watches.filter((w) => w.showId === showId).sort(order).at(-1)
}

/** First aired episode after the furthest one watched. Unaired episodes are never offered. */
export function nextEpisode(show: Show, watches: Watch[], today: string): Position | null {
  const last = lastWatched(watches, show.id)
  for (const season of show.seasons) {
    for (const ep of season.episodes) {
      const at = { season: season.number, episode: ep.number }
      if (last && order(at, last) <= 0) continue
      return ep.airDate !== null && ep.airDate <= today ? at : null
    }
  }
  return null
}

/** Every episode that has aired, in order. */
export function airedEpisodes(show: Show, today: string): Position[] {
  return show.seasons.flatMap((s) =>
    s.episodes
      .filter((e) => e.airDate !== null && e.airDate <= today)
      .map((e) => ({ season: s.number, episode: e.number })),
  )
}

export function currentSeason(show: Show, watches: Watch[], today: string): Season {
  const number =
    nextEpisode(show, watches, today)?.season ?? lastWatched(watches, show.id)?.season
  return show.seasons.find((s) => s.number === number) ?? show.seasons[0]
}

export type SeasonState = 'finished' | 'current' | 'ahead'

export function seasonState(show: Show, season: Season, watches: Watch[], today: string): SeasonState {
  const seen = new Set(
    watches.filter((w) => w.showId === show.id && w.season === season.number).map((w) => w.episode),
  )
  if (season.episodes.every((e) => seen.has(e.number))) return 'finished'
  return season.number === currentSeason(show, watches, today).number ? 'current' : 'ahead'
}

export function timeAgo(iso: string | null, now: Date): string {
  if (!iso) return ''
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000)
  if (days < 1) return 'today'
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`
  const weeks = Math.floor(days / 7)
  if (days < 60) return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`
  return `${Math.floor(days / 30)} months ago`
}

/** Calendar date in UTC as YYYY-MM-DD, the same clock the database uses to reject unaired episodes. */
export function utcDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}
