import { useState } from 'react'
import { currentSeason, lastWatched, nextEpisode, seasonState, timeAgo } from '../data/progress'
import type { Library, Position, Show } from '../data/types'
import { Poster } from './Poster'

const DOTS = { finished: '●', current: '◉', ahead: '○' } as const

type Props = { show: Show; library: Library; today: string; onCheck: (at: Position) => void }

export function ShowCard({ show, library, today, onCheck }: Props) {
  const [showSeasons, setShowSeasons] = useState(false)
  const last = lastWatched(library.mine, show.id)
  const next = nextEpisode(show, library.mine, today)
  const season = currentSeason(show, library.mine, today)
  const theirs = lastWatched(library.partner, show.id)
  const newSeason = next && last && next.season !== last.season

  return (
    <article className="card">
      <Poster show={show} season={season} />
      <button
        className="dots"
        aria-label={`Seasons of ${show.name}`}
        aria-expanded={showSeasons}
        onClick={() => setShowSeasons(!showSeasons)}
      >
        {show.seasons.map((s) => (
          <span key={s.number}>{DOTS[seasonState(show, s, library.mine, today)]}</span>
        ))}
      </button>
      {showSeasons && (
        <div className="seasons">
          {show.seasons.map((s) => (
            <div key={s.number} className={seasonState(show, s, library.mine, today)}>
              <Poster show={show} season={s} />
            </div>
          ))}
        </div>
      )}
      <h2>{show.name}</h2>
      <p className="where">
        {last ? `S${last.season} E${last.episode}` : 'Not started'}
        {last?.watchedAt && ` · ${timeAgo(last.watchedAt, new Date())}`}
      </p>
      <p className="partner">
        {theirs ? `Partner is at S${theirs.season} E${theirs.episode}` : 'Partner has not started'}
      </p>
      <button className="watched" disabled={!next} onClick={() => next && onCheck(next)}>
        {!next ? 'All caught up' : `Watched ${newSeason ? `S${next.season} ` : ''}E${next.episode}`}
      </button>
    </article>
  )
}
