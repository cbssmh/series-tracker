import { useState } from 'react'
import { currentSeason, finishedSeasons, utcDate } from '../data/progress'
import { rows, type Row } from '../data/rows'
import type { Library, Show } from '../data/types'
import { Poster } from './Poster'
import { stars } from './stars'

type Props = {
  library: Library
  onOpen: (showId: number, season?: number) => void
  onFavorites: (ids: number[]) => void
  onSettings: () => void
}

const month = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

export function My({ library, onOpen, onFavorites, onSettings }: Props) {
  const [editing, setEditing] = useState(false)
  // Which month is open: the newest until one is tapped, null when all are closed.
  const [picked, setPicked] = useState<string | null>()
  const byId = (id: number) => library.shows.find((s) => s.id === id)
  const favorites = (library.favorites ?? []).map(byId).filter((s): s is Show => !!s)
  const poster = (show: Show) => (
    <Poster show={show} season={currentSeason(show, library.mine, utcDate(new Date()))} />
  )

  // A rated series stands for all of its seasons.
  const series = library.reviews.filter((r) => r.mine && r.season === 0 && byId(r.showId))
  const finished = [
    ...series.map((r) => ({ show: byId(r.showId)!, season: byId(r.showId)!.seasons[0], whole: true, rating: r.rating })),
    ...finishedSeasons(library.shows, library.mine)
      .filter(({ show }) => !series.some((r) => r.showId === show.id))
      .map(({ show, season }) => ({
        show,
        season,
        whole: false,
        rating: library.reviews.find((r) => r.mine && r.showId === show.id && r.season === season.number)?.rating,
      })),
  ]
  const lines = rows(library.mine).filter((r) => byId(r.showId))
  const months: { name: string; lines: Row[] }[] = []
  for (const row of lines) {
    const name = month(row.day)
    if (months.at(-1)?.name === name) months.at(-1)!.lines.push(row)
    else months.push({ name, lines: [row] })
  }
  const open = picked === undefined ? months[0]?.name : picked

  function toggle(id: number) {
    const ids = favorites.map((s) => s.id)
    if (ids.includes(id)) onFavorites(ids.filter((x) => x !== id))
    else if (ids.length < 4) onFavorites([...ids, id])
  }

  const line = (row: Row) => {
    const show = byId(row.showId)!
    const emojis = library.reactions
      .filter((r) => r.mine && r.showId === row.showId && row.entries.some((e) => e.season === r.season && e.episode === r.episode))
      .map((r) => r.emoji)
    return (
      <li key={`${row.day.getTime()}/${row.showId}/${row.season}`}>
        <button onClick={() => onOpen(row.showId, row.season)}>
          <span className="date">{row.day.getDate()}</span>
          {poster(show)}
          <span className="what">
            <strong>{show.name}</strong>
            <small>
              {row.label} {emojis.join('')}
            </small>
          </span>
        </button>
      </li>
    )
  }

  return (
    <main className="screen">
      <header>
        <h1>Profile</h1>
        <button className="back" aria-label="Settings" onClick={onSettings}>
          ⚙︎
        </button>
      </header>
      <header>
        <h1>Favorites</h1>
        {library.shows.length > 0 && (
          <button className="back" onClick={() => setEditing(!editing)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </header>
      <ul className="four">
        {[0, 1, 2, 3].map((i) => (
          <li key={i}>
            {favorites[i] ? (
              <button aria-label={favorites[i].name} onClick={() => (editing ? toggle(favorites[i].id) : onOpen(favorites[i].id))}>
                {poster(favorites[i])}
              </button>
            ) : (
              <button className="slot" aria-label="Add a favorite" onClick={() => setEditing(true)}>
                +
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <>
          <p className="none">Pick up to 4. Tap again to take one out.</p>
          <ul className="results choose">
            {library.shows.map((s) => (
              <li key={s.id}>
                <button aria-pressed={favorites.some((f) => f.id === s.id)} onClick={() => toggle(s.id)}>
                  {poster(s)}
                  <span>{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <header>
        <h1>Finished</h1>
      </header>
      {!finished.length && <p className="none">Seasons you finish show up here.</p>}
      <ul className="four done">
        {finished.map(({ show, season, whole, rating }) => (
          <li key={`${show.id}/${whole ? 'all' : season.number}`}>
            <button
              aria-label={whole ? show.name : `${show.name} season ${season.number}`}
              onClick={() => onOpen(show.id, season.number)}
            >
              <Poster show={show} season={season} />
              <span>{rating ? stars(rating) : 'Rate ★'}</span>
              {whole && <small>Series</small>}
            </button>
          </li>
        ))}
      </ul>
      <header>
        <h1>Diary</h1>
      </header>
      {!lines.length && <p className="none">Episodes you check off show up here.</p>}
      {lines.length > 0 && <p className="none">Past episodes added all at once aren’t counted.</p>}
      <ul className="months">
        {months.map(({ name, lines }) => {
          const shows = [...new Set(lines.map((r) => r.showId))].map((id) => byId(id)!)
          const count = lines.reduce((n, r) => n + r.entries.length, 0)
          return (
            <li key={name}>
              <button className="month" aria-expanded={open === name} onClick={() => setPicked(open === name ? null : name)}>
                <span>
                  <strong>{name}</strong>
                  <small>
                    {count} {count === 1 ? 'episode' : 'episodes'}
                  </small>
                </span>
                <span className="strip">
                  {shows.slice(0, 5).map((s) => (
                    <span key={s.id}>{poster(s)}</span>
                  ))}
                  {shows.length > 5 && <small>+{shows.length - 5}</small>}
                </span>
              </button>
              {open === name && <ul className="journal">{lines.map(line)}</ul>}
            </li>
          )
        })}
      </ul>
    </main>
  )
}
