// What the screen should show while a change is still on its way to the server.
import type { Emoji, EpisodeKey, Library, Position } from './types'

const is = (a: EpisodeKey, showId: number, at: Position) =>
  a.showId === showId && a.season === at.season && a.episode === at.episode

export function checked(library: Library, showId: number, ats: Position[], now: string): Library {
  const added = ats
    .filter((at) => !library.mine.some((w) => is(w, showId, at)))
    // Like the store: of several past episodes, only the last one gets a time.
    .map((at, i, all) => ({ showId, ...at, watchedAt: i === all.length - 1 ? now : null }))
  return { ...library, mine: [...library.mine, ...added] }
}

export function unchecked(library: Library, showId: number, at: Position): Library {
  return { ...library, mine: library.mine.filter((w) => !is(w, showId, at)) }
}

export function dated(library: Library, showId: number, at: Position, watchedAt: string | null): Library {
  return { ...library, mine: library.mine.map((w) => (is(w, showId, at) ? { ...w, watchedAt } : w)) }
}

export function datedMissing(library: Library, showId: number, season: number | null, watchedAt: string): Library {
  const missing = (w: Library['mine'][number]) =>
    w.showId === showId && w.watchedAt === null && (season === null || w.season === season)
  return { ...library, mine: library.mine.map((w) => (missing(w) ? { ...w, watchedAt } : w)) }
}

export function reacted(library: Library, showId: number, at: Position, emoji: Emoji | null): Library {
  const others = library.reactions.filter((r) => !(r.mine && is(r, showId, at)))
  const mine = emoji ? [{ showId, season: at.season, episode: at.episode, emoji, mine: true }] : []
  return { ...library, reactions: [...others, ...mine] }
}
