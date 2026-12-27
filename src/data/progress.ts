import type { Library, Position, Season, Show, Watch } from './types'

/** Every viewing: what has ever been watched, however many times. */
export const everMine = (library: Library): Watch[] => [...library.mine, ...(library.past ?? [])]
export const everPartner = (library: Library): Watch[] => [...library.partner, ...(library.partnerPast ?? [])]

/** Total length of these watches, counting the episodes whose length is known. */
export function minutes(watches: Watch[], shows: Show[]): number {
  const length = new Map(
    shows.flatMap((show) =>
      show.seasons.flatMap((s) => s.episodes.map((e) => [`${show.id}/${s.number}/${e.number}`, e.runtime ?? 0] as const)),
    ),
  )
  return watches.reduce((sum, w) => sum + (length.get(`${w.showId}/${w.season}/${w.episode}`) ?? 0), 0)
}

/** "45m", "18h" or "3d 4h"; empty when no length is known. */
export function duration(total: number): string {
  if (!total) return ''
  if (total < 60) return `${total}m`
  const hours = Math.round(total / 60)
  if (hours < 24) return `${hours}h`
  return hours % 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours / 24}d`
}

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

export type Finished = { show: Show; season: Season; lastAt: string | null }

/** Every season with all of its episodes watched, most recently finished first. */
export function finishedSeasons(shows: Show[], watches: Watch[]): Finished[] {
  return shows
    .flatMap((show) =>
      show.seasons.flatMap((season) => {
        const seen = watches.filter((w) => w.showId === show.id && w.season === season.number)
        const done = new Set(seen.map((w) => w.episode))
        if (!season.episodes.length || !season.episodes.every((e) => done.has(e.number))) return []
        const lastAt = seen.map((w) => w.watchedAt ?? '').sort().at(-1) || null
        return [{ show, season, lastAt }]
      }),
    )
    .sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? ''))
}

export type Entry = Watch & { watchedAt: string }

/** Watches that have a real time, newest first, grouped by the day on this phone's clock. */
export function diary(watches: Watch[]): { day: Date; entries: Entry[] }[] {
  const dated = watches
    .filter((w): w is Entry => w.watchedAt !== null)
    .sort((a, b) => Date.parse(b.watchedAt) - Date.parse(a.watchedAt) || order(b, a))
  const days: { day: Date; entries: Entry[] }[] = []
  for (const entry of dated) {
    const day = new Date(entry.watchedAt)
    day.setHours(0, 0, 0, 0)
    const last = days.at(-1)
    if (last?.day.getTime() === day.getTime()) last.entries.push(entry)
    else days.push({ day, entries: [entry] })
  }
  return days
}

export function dayLabel(day: Date, now: Date): string {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  // Rounded, so a 23- or 25-hour day around a clock change still counts as one.
  const ago = Math.round((today.getTime() - day.getTime()) / 86_400_000)
  if (ago === 0) return 'Today'
  if (ago === 1) return 'Yesterday'
  return day.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(day.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/**
 * Home order: shows with something to watch first, then the one watched last, as on the profile.
 * When a show was added counts only where no watch date does, so old history logged today stays behind.
 */
export function homeOrder(shows: Show[], watches: Watch[], since: Record<number, string>, today: string): number[] {
  const added = (id: number) => Date.parse(since[id] ?? '') || 0
  const touched = (id: number) => {
    const mine = watches.filter((w) => w.showId === id)
    // Nothing seen yet: starting it is the latest thing done with it.
    if (!mine.length) return added(id)
    return Math.max(0, ...mine.filter((w) => w.watchedAt).map((w) => Date.parse(w.watchedAt!)))
  }
  const caughtUp = (show: Show) => Number(!nextEpisode(show, watches, today))
  return [...shows]
    .sort((a, b) => caughtUp(a) - caughtUp(b) || touched(b.id) - touched(a.id) || added(b.id) - added(a.id))
    .map((s) => s.id)
}

/** When the episode after the last watched one is due, if it has not aired yet and a date is known. */
export function upcomingDate(show: Show, watches: Watch[], today: string): string | null {
  const last = lastWatched(watches, show.id)
  for (const season of show.seasons) {
    for (const ep of season.episodes) {
      if (last && order({ season: season.number, episode: ep.number }, last) <= 0) continue
      return ep.airDate && ep.airDate > today ? ep.airDate : null
    }
  }
  return null
}

/** No listed episode is still to come, so asking for a series rating makes sense. */
export function allAired(show: Show, today: string): boolean {
  const listed = show.seasons.reduce((n, s) => n + s.episodes.length, 0)
  return listed > 0 && airedEpisodes(show, today).length === listed
}
