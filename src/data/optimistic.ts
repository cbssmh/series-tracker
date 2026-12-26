// What the screen should show while a change is still on its way to the server.
import type { Emoji, EpisodeKey, Library, Position, Show, Watch } from './types'

const is = (a: EpisodeKey, showId: number, at: Position) =>
  a.showId === showId && a.season === at.season && a.episode === at.episode

export function checked(library: Library, showId: number, ats: Position[], watchedAt: string | null): Library {
  const round = library.rounds?.[showId] ?? 1
  const added = ats
    .filter((at) => !library.mine.some((w) => is(w, showId, at)))
    .map((at) => ({ showId, ...at, watchedAt, ...(round > 1 && { round }) }))
  return { ...library, mine: [...library.mine, ...added] }
}

export function unchecked(library: Library, showId: number, at: Position): Library {
  return { ...library, mine: library.mine.filter((w) => !is(w, showId, at)) }
}

export function dated(library: Library, showId: number, at: Position, watchedAt: string | null): Library {
  return { ...library, mine: library.mine.map((w) => (is(w, showId, at) ? { ...w, watchedAt } : w)) }
}

export function reacted(library: Library, showId: number, at: Position, emoji: Emoji | null): Library {
  const others = library.reactions.filter((r) => !(r.mine && is(r, showId, at)))
  const mine = emoji ? [{ showId, season: at.season, episode: at.episode, emoji, mine: true }] : []
  return { ...library, reactions: [...others, ...mine] }
}

export function started(library: Library, show: Show, seen: Position[], watchedAt: string | null): Library {
  const rest = (list?: Show[]) => list?.filter((s) => s.id !== show.id)
  return checked(
    {
      ...library,
      shows: [show, ...library.shows.filter((s) => s.id !== show.id)],
      partnerShows: rest(library.partnerShows),
      watchlist: rest(library.watchlist),
      dropped: library.dropped.filter((id) => id !== show.id),
      since: { ...library.since, [show.id]: new Date().toISOString() },
    },
    show.id,
    seen,
    watchedAt,
  )
}

export function wanted(library: Library, show: Show): Library {
  const others = (library.watchlist ?? []).filter((s) => s.id !== show.id)
  return { ...library, watchlist: [{ ...show, seasons: [] }, ...others] }
}

export function unwanted(library: Library, showId: number): Library {
  return { ...library, watchlist: library.watchlist?.filter((s) => s.id !== showId) }
}

export function removed(library: Library, showId: number): Library {
  return {
    ...library,
    shows: library.shows.filter((s) => s.id !== showId),
    mine: library.mine.filter((w) => w.showId !== showId),
    past: library.past?.filter((w) => w.showId !== showId),
    rounds: { ...library.rounds, [showId]: 1 },
    reactions: library.reactions.filter((r) => !(r.mine && r.showId === showId)),
    reviews: library.reviews.filter((r) => !(r.mine && r.showId === showId)),
    dropped: library.dropped.filter((id) => id !== showId),
    favorites: library.favorites?.filter((id) => id !== showId),
  }
}

export function setStopped(library: Library, showId: number, stopped: boolean): Library {
  const others = library.dropped.filter((id) => id !== showId)
  return { ...library, dropped: stopped ? [...others, showId] : others }
}

export function reviewed(library: Library, showId: number, season: number, rating: number, body: string): Library {
  const others = library.reviews.filter((r) => !(r.mine && r.showId === showId && r.season === season))
  return { ...library, reviews: [...others, { showId, season, rating, body, mine: true }] }
}

/** Starting over keeps the earlier viewing; going back brings it into view again. */
export function roundSet(library: Library, showId: number, round: number): Library {
  const all = [...library.mine, ...(library.past ?? [])]
  const current = (w: Watch) => w.showId === showId && (w.round ?? 1) === round
  return {
    ...library,
    mine: [...library.mine.filter((w) => w.showId !== showId), ...all.filter(current)],
    past: [...(library.past ?? []).filter((w) => w.showId !== showId), ...all.filter((w) => w.showId === showId && !current(w))],
    rounds: { ...library.rounds, [showId]: round },
    watchlist: library.watchlist?.filter((s) => s.id !== showId),
    dropped: library.dropped.filter((id) => id !== showId),
    since: { ...library.since, [showId]: new Date().toISOString() },
  }
}

export function recommended(library: Library, showId: number): Library {
  return { ...library, sent: [...(library.sent ?? []), showId] }
}

export function openedRecommendation(library: Library, show: Show): Library {
  const listed = library.shows.some((s) => s.id === show.id) || !!library.watchlist?.some((s) => s.id === show.id)
  return {
    ...library,
    inbox: library.inbox?.filter((s) => s.id !== show.id),
    watchlist: listed ? library.watchlist : [{ ...show, seasons: [] }, ...(library.watchlist ?? [])],
  }
}
