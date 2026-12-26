import { airedEpisodes, allAired, everMine, utcDate } from './progress'
import type { Library } from './types'

/**
 * What suggestions are drawn from: up to eight shows I gave four stars or more,
 * otherwise ones I finished, otherwise whatever I am watching.
 */
export function liked(library: Library): number[] {
  const mine = library.reviews.filter((r) => r.mine)
  // The series rating counts; without one, the average of the seasons.
  const stars = (id: number) => {
    const of = mine.filter((r) => r.showId === id)
    const series = of.find((r) => r.season === 0)
    if (series) return series.rating
    return of.length ? of.reduce((sum, r) => sum + r.rating, 0) / of.length : undefined
  }
  const loved = [...new Set(mine.map((r) => r.showId))]
    .filter((id) => stars(id)! >= 4)
    .sort((a, b) => stars(b)! - stars(a)!)
  if (loved.length) return loved.slice(0, 8)
  const today = utcDate(new Date())
  const seen = everMine(library)
  // Nothing dropped or rated low speaks for a taste.
  const fair = library.shows.filter((s) => !library.dropped.includes(s.id) && stars(s.id) === undefined)
  const finished = fair.filter(
    (s) =>
      allAired(s, today) &&
      airedEpisodes(s, today).every((a) => seen.some((w) => w.showId === s.id && w.season === a.season && w.episode === a.episode)),
  )
  return (finished.length ? finished : fair).slice(0, 8).map((s) => s.id)
}
