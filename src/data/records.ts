// The year's goal and the badges. Pure, so they can be tested without a screen.
import { airedEpisodes, everMine, everPartner, minutes, utcDate } from './progress'
import type { About, Library, Person, Show, Watch } from './types'

/**
 * Shows finished in a year: at one of that year's dates, a viewing covered every season that had
 * started by then. So a season still airing waits until it is complete, and one that starts later
 * takes nothing back, even once it is begun. A viewing with no date at all belongs to no year.
 */
export function showsFinishedIn(shows: Show[], watches: Watch[], year: number): number {
  const viewings = new Map<string, Watch[]>()
  for (const w of watches) {
    const key = `${w.showId}/${w.round ?? 1}`
    viewings.set(key, [...(viewings.get(key) ?? []), w])
  }
  const done = new Set<number>()
  for (const list of viewings.values()) {
    const show = shows.find((s) => s.id === list[0].showId)
    if (!show || done.has(show.id)) continue
    const at = (w: Watch) => (w.watchedAt ? Date.parse(w.watchedAt) : 0)
    const dates = [...new Set(list.map(at))].filter((t) => t && new Date(t).getFullYear() === year)
    const finishedBy = (time: number) => {
      const by = utcDate(new Date(time))
      // A listed episode with no air date cannot be watched yet, so it holds nothing up.
      const started = show.seasons
        .filter((s) => s.episodes.some((e) => e.airDate !== null && e.airDate <= by))
        .map((s) => ({ number: s.number, episodes: s.episodes.filter((e) => e.airDate !== null) }))
      const seen = new Set(list.filter((w) => at(w) <= time).map((w) => `${w.season}/${w.episode}`))
      return started.length > 0 && started.every((s) => s.episodes.every((e) => seen.has(`${s.number}/${e.number}`)))
    }
    if (dates.some(finishedBy)) done.add(show.id)
  }
  return done.size
}

/** Shows with every aired episode watched. */
export function finishedShows(shows: Show[], watches: Watch[], today: string): Show[] {
  const seen = new Set(watches.map((w) => `${w.showId}/${w.season}/${w.episode}`))
  return shows.filter((s) => {
    const aired = airedEpisodes(s, today)
    return aired.length > 0 && aired.every((a) => seen.has(`${s.id}/${a.season}/${a.episode}`))
  })
}

export type Badge = { id: string; icon: string; name: string; how: string; have: number; need: number }

/** TMDB's television genres. "Drama" is left out: nearly everything is one. */
const GENRES: Record<string, string> = {
  'Action & Adventure': '⚔️', Animation: '🎨', Comedy: '😂', Crime: '🔍', Documentary: '🎥', Family: '🏠',
  Kids: '🧸', Mystery: '🕵️', Reality: '🎤', 'Sci-Fi & Fantasy': '🪄', Soap: '💐', 'War & Politics': '🎖️', Western: '🤠',
}

const fan = (name: string) => `${name} Fan`

export function badges(
  library: Library,
  today: string,
  facts: Record<number, About>,
  casts: Record<number, Person[]>,
): Badge[] {
  const shows = [...library.shows, ...(library.partnerShows ?? [])]
  const ever = everMine(library)
  const finished = finishedShows(shows, ever, today)
  const theirs = new Set(finishedShows(shows, everPartner(library), today).map((s) => s.id))
  const count = <T,>(list: T[]) => {
    const n = new Map<T, number>()
    for (const x of list) n.set(x, (n.get(x) ?? 0) + 1)
    return n
  }
  const genres = count(finished.flatMap((s) => facts[s.id]?.genres ?? []))
  const countries = finished.flatMap((s) => facts[s.id]?.countries ?? [])
  const watched = minutes(ever, shows)

  const fixed: Badge[] = [
    { id: 'together', icon: '👫', name: 'Together', how: 'Finish a show you both watch', have: finished.filter((s) => theirs.has(s.id)).length, need: 1 },
    { id: 'minutes-1000', icon: '⏱️', name: '1,000 Minutes', how: 'Watch 1,000 minutes', have: watched, need: 1000 },
    { id: 'kdrama', icon: '🇰🇷', name: 'Kdrama Lover', how: 'Finish 5 Korean shows', have: countries.filter((c) => c === 'KR').length, need: 5 },
    { id: 'again', icon: '🔁', name: 'Once More', how: 'Watch something again', have: ever.filter((w) => (w.round ?? 1) > 1).length, need: 1 },
    { id: 'finisher', icon: '🏁', name: 'Finisher', how: 'Finish 10 shows', have: finished.length, need: 10 },
    { id: 'world', icon: '🌍', name: 'World Tour', how: 'Finish shows from 5 countries', have: new Set(countries).size, need: 5 },
    { id: 'critic', icon: '⭐', name: 'Critic', how: 'Give 20 ratings', have: library.reviews.filter((r) => r.mine && r.rating).length, need: 20 },
    { id: 'minutes-10000', icon: '🌙', name: '10,000 Minutes', how: 'Watch 10,000 minutes', have: watched, need: 10000 },
  ]

  // Every genre earned, and the one closest to it; a row for each of the rest would bury the list.
  const byGenre = [...genres]
    .filter(([name]) => GENRES[name])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .filter(([, n], i, all) => n >= 5 || i === all.findIndex(([, m]) => m < 5))
    .map(([name, have]) => ({ id: `genre-${name}`, icon: GENRES[name], name: fan(name), how: `Finish 5 ${name} shows`, have, need: 5 }))

  const people = new Map<number, Person>()
  const appearances: number[] = []
  for (const show of finished) {
    const acted = (casts[show.id] ?? []).filter((p) => !/^(self|himself|herself)\b/i.test(p.role ?? ''))
    for (const id of new Set(acted.map((p) => p.id))) appearances.push(id)
    for (const p of acted) people.set(p.id, { ...p, photoUrl: p.photoUrl ?? people.get(p.id)?.photoUrl })
  }
  const often = [...count(appearances)].sort((a, b) => b[1] - a[1] || people.get(a[0])!.name.localeCompare(people.get(b[0])!.name))
  const actors = often
    .filter(([, n]) => n >= 3)
    .slice(0, 3)
    .map(([id, have]) => {
      const { name, photoUrl } = people.get(id)!
      const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')
      return { id: `actor-${id}`, icon: photoUrl ?? initials, name: fan(name), how: `${have} shows watched`, have, need: 3 }
    })
  if (!actors.length) {
    actors.push({ id: 'actor', icon: '🎭', name: 'Actor Fan', how: 'Finish 3 shows with the same actor', have: often[0]?.[1] ?? 0, need: 3 })
  }

  return [...fixed, ...byGenre, ...actors]
}
