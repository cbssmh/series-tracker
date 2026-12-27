import type { Season, Show } from '../data/types'

/** Real artwork when there is one, otherwise a drawn stand-in tinted per season. */
type Props = {
  show: Show
  season: Season
  width?: 185 | 342
  /** In a row swiped sideways: the one on screen is fetched ahead, the rest as they come near. */
  turn?: 'first' | 'later'
}

export function Poster({ show, season, width, turn }: Props) {
  const full = season.posterUrl ?? show.posterUrl
  // Addresses come at 500 wide. Where a poster is drawn small, TMDB's smaller copy of it is enough.
  const url = width ? full?.replace('/w500/', `/w${width}/`) : full
  if (url) {
    return (
      <img
        className="poster"
        // Before `src`, so the browser knows how to fetch it when it starts.
        loading={turn === 'later' ? 'lazy' : undefined}
        fetchPriority={turn === 'first' ? 'high' : undefined}
        src={url}
        alt={`${show.name}, season ${season.number}`}
      />
    )
  }
  const hue = (show.id * 97 + season.number * 18) % 360
  return (
    <div
      className="poster drawn"
      style={{ background: `linear-gradient(160deg, hsl(${hue} 45% 38%), hsl(${hue + 35} 40% 14%))` }}
    >
      <strong>{show.name}</strong>
      <span>Season {season.number}</span>
    </div>
  )
}
