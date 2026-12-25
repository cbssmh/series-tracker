import { useState } from 'react'
import { finales, rows, theirRatings, type Row } from '../data/rows'
import type { Library, Show } from '../data/types'
import { Poster } from './Poster'
import { stars } from './stars'

type Props = {
  row: Row
  library: Library
  show: Show
  onBack: () => void
  onProfile: () => void
  onShow: () => void
}

/** A lock that explains itself only when tapped. */
function Lock({ says }: { says: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="lock">
      {open && <small>{says}</small>}
      <button aria-label="Why is this locked?" aria-expanded={open} onClick={() => setOpen(!open)}>
        🔒
      </button>
    </span>
  )
}

/** One line of the other person's activity, opened up. */
export function Record({ row, library, show, onBack, onProfile, onShow }: Props) {
  const name = library.partnerName ?? 'Partner'
  const shows = [...library.shows, ...(library.partnerShows ?? [])]
  const lines = rows(library.partner)
  const same = lines.find((l) => l.showId === row.showId && l.day.getTime() === row.day.getTime()) ?? row
  const given = theirRatings(same, lines, shows, library.reviews)
  // Their season rating is only sent once I have finished that season too.
  const waiting = finales(same, shows).filter((n) =>
    show.seasons
      .find((s) => s.number === n)!
      .episodes.some((e) => !library.mine.some((w) => w.showId === show.id && w.season === n && w.episode === e.number)),
  )
  const episodes = [...same.entries].sort((a, b) => a.season - b.season || a.episode - b.episode)
  return (
    <main className="screen">
      <header>
        <button className="who-title" onClick={onProfile}>
          {name} ›
        </button>
        <button className="back" onClick={onBack}>
          ‹ Activity
        </button>
      </header>
      <div className="record">
        <Poster show={show} season={show.seasons.find((s) => s.number === same.season) ?? show.seasons[0]} />
        <h2>{show.name}</h2>
        <p className="none">
          {same.label} · {same.day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </p>
      </div>
      {given.map((r) => (
        <section className="theirs" key={r.season}>
          <p className="given">
            {stars(r.rating)} <small>{r.season ? `Season ${r.season}` : 'Series'}</small>
          </p>
          {r.body && <p>{r.body}</p>}
        </section>
      ))}
      {waiting.map((n) => (
        <Lock key={n} says={`If ${name} rated season ${n}, it shows once you finish it.`} />
      ))}
      <ul className="episodes">
        {episodes.map((e) => {
          const here = (k: { showId: number; season: number; episode: number }) =>
            k.showId === show.id && k.season === e.season && k.episode === e.episode
          return (
            <li key={`${e.season}/${e.episode}`} className="row">
              <span className="number">
                S{e.season} E{e.episode}
              </span>
              <span className="marks">
                {library.reactions.find((r) => !r.mine && here(r))?.emoji}
                {library.locked.some(here) && <Lock says="Watch it to see the reaction." />}
              </span>
            </li>
          )
        })}
      </ul>
      <button className="watched" onClick={onShow}>
        Show ›
      </button>
    </main>
  )
}
