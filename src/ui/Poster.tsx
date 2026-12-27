import type { Season, Show } from '../data/types'

/** Real artwork when there is one, otherwise a drawn stand-in tinted per season. */
export function Poster({ show, season, width }: { show: Show; season: Season; width?: 185 | 342 }) {
  const full = season.posterUrl ?? show.posterUrl
  // Addresses come at 500 wide. Where a poster is drawn small, TMDB's smaller copy of it is enough.
  const url = width ? full?.replace('/w500/', `/w${width}/`) : full
  if (url) return <img className="poster" src={url} alt={`${show.name}, season ${season.number}`} />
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
