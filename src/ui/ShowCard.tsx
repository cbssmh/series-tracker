import { useState } from 'react'
import { currentSeason, lastWatched, nextEpisode, seasonState, timeAgo } from '../data/progress'
import type { Emoji, Library, Position, Show } from '../data/types'
import { EmojiRow } from './EmojiRow'
import { Poster } from './Poster'

const DOTS = { finished: '●', current: '◉', ahead: '○' } as const

type Props = {
  show: Show
  library: Library
  today: string
  busy: boolean
  onCheck: (at: Position) => void
  onUndo: (at: Position) => void
  onOpen: (season?: number) => void
  /** The episode just checked, waiting for an optional reaction. */
  asking?: Position
  onReact: (at: Position, emoji: Emoji) => void
}

export function ShowCard({ show, library, today, busy, onCheck, onUndo, onOpen, asking, onReact }: Props) {
  const [showSeasons, setShowSeasons] = useState(false)
  const last = lastWatched(library.mine, show.id)
  const next = nextEpisode(show, library.mine, today)
  const season = currentSeason(show, library.mine, today)
  const theirs = lastWatched(library.partner, show.id)
  const newSeason = next && last && next.season !== last.season

  const theirReaction =
    last && library.reactions.find((r) => !r.mine && r.showId === show.id && r.season === last.season && r.episode === last.episode)
  return (
    <article className="card">
      <button className="open" aria-label={`Episodes of ${show.name}`} onClick={() => onOpen()}>
        <Poster show={show} season={season} />
      </button>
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
        {library.partnerName ?? 'Partner'}{' '}
        {theirs ? `is at S${theirs.season} E${theirs.episode}` : 'has not started'}
      </p>
      {theirReaction && (
        <p className="unlocked">
          {library.partnerName ?? 'Partner'} on E{theirReaction.episode}: {theirReaction.emoji}
        </p>
      )}
      {next && library.locked.some((k) => k.showId === show.id && k.season === next.season && k.episode === next.episode) && (
        <p className="locked">
          🔒 {library.partnerName ?? 'Partner'} reacted to E{next.episode}
        </p>
      )}
      <button className="watched" disabled={!next || busy} onClick={() => next && onCheck(next)}>
        {!next ? 'All caught up' : `Watched ${newSeason ? `S${next.season} ` : ''}E${next.episode}`}
      </button>
      {asking && show.seasons.find((s) => s.number === asking.season)?.episodes.at(-1)?.number === asking.episode && (
        <button className="rate" onClick={() => onOpen(asking.season)}>
          Season {asking.season} done. Rate it ★
        </button>
      )}
      {asking && <EmojiRow label={`How was E${asking.episode}?`} onPick={(emoji) => onReact(asking, emoji)} />}
      {last && (
        <button
          className="undo"
          disabled={busy}
          onClick={() => onUndo({ season: last.season, episode: last.episode })}
        >
          Undo S{last.season} E{last.episode}
        </button>
      )}
    </article>
  )
}
