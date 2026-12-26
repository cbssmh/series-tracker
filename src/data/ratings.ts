import type { Ratings, Show } from './types'

export function ratingsOf(show: Show): Ratings {
  return {
    show: show.rating ?? null,
    episodes: Object.fromEntries(
      show.seasons.flatMap((s) => s.episodes.flatMap((e) => (e.rating ? [[`${s.number}/${e.number}`, e.rating]] : []))),
    ),
  }
}
