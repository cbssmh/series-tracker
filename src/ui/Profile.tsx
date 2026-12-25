import { useState, type ReactNode } from 'react'
import { currentSeason, finishedSeasons, lastWatched, nextEpisode, utcDate } from '../data/progress'
import { episodeLabel, rows, type Row } from '../data/rows'
import type { Library, Show } from '../data/types'
import { Poster } from './Poster'
import { stars } from './stars'

export type View = 'summary' | 'finished' | 'diary' | 'watchlist'

type Props = {
  library: Library
  /** The other person's profile: the same screen, read only. */
  theirs?: boolean
  view: View
  onView: (view: View) => void
  onOpen?: (showId: number, season?: number) => void
  onAdd?: (showId: number) => void
  onFavorites?: (ids: number[]) => void
  onSettings?: () => void
  onBack?: () => void
}

const month = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

export function Profile({ library, theirs = false, view, onView, onOpen, onAdd, onFavorites, onSettings, onBack }: Props) {
  const [editing, setEditing] = useState(false)
  // Which month is open: the newest until one is tapped, null when all are closed.
  const [picked, setPicked] = useState<string | null>()
  const name = theirs ? (library.partnerName ?? 'Partner') : 'Profile'
  const shows = theirs ? [...library.shows, ...(library.partnerShows ?? [])] : library.shows
  const watches = theirs ? library.partner : library.mine
  const byId = (id: number) => shows.find((s) => s.id === id)
  const favorites = ((theirs ? library.partnerFavorites : library.favorites) ?? [])
    .map(byId)
    .filter((s): s is Show => !!s)
  const poster = (show: Show) => <Poster show={show} season={currentSeason(show, watches, utcDate(new Date()))} />
  const onList = (id: number) => library.shows.some((s) => s.id === id)
  // A show on my list opens; one that is only theirs can be added.
  const open = (id: number, season?: number) => {
    if (onList(id)) onOpen?.(id, season)
    else onAdd?.(id)
  }

  const rated = library.reviews.filter((r) => r.mine !== theirs)
  const seasonsDone = finishedSeasons(shows, watches)
  // One poster per show; a rating for the whole series stands for its seasons.
  const ids = [
    ...new Set([...seasonsDone.map((f) => f.show.id), ...rated.filter((r) => r.season === 0).map((r) => r.showId)]),
  ].filter(byId)
  const finished = ids.map((id) => {
    const show = byId(id)!
    const whole = rated.find((r) => r.showId === id && r.season === 0)
    const numbers = seasonsDone.filter((f) => f.show.id === id).map((f) => f.season.number)
    const latest = Math.max(...numbers, 0)
    const season = show.seasons.find((s) => s.number === latest) ?? show.seasons[0]
    const rating = whole?.rating || rated.find((r) => r.showId === id && r.season === latest)?.rating
    // Their rating is only sent once I have watched as far; until then there is just a lock.
    const unseen =
      theirs && !season.episodes.every((e) => library.mine.some((w) => w.showId === id && w.season === season.number && w.episode === e.number))
    return {
      show,
      season,
      seasons: whole ? 'Series' : episodeLabel(numbers).replaceAll('E', 'S'),
      mark: rating ? stars(rating) : unseen ? '🔒' : theirs ? '' : 'Rate ★',
    }
  })

  const lines = rows(watches).filter((r) => byId(r.showId))
  const months: { name: string; lines: Row[] }[] = []
  for (const row of lines) {
    const name = month(row.day)
    if (months.at(-1)?.name === name) months.at(-1)!.lines.push(row)
    else months.push({ name, lines: [row] })
  }
  const opened = picked === undefined ? months[0]?.name : picked

  function toggle(id: number) {
    const ids = favorites.map((s) => s.id)
    if (ids.includes(id)) onFavorites?.(ids.filter((x) => x !== id))
    else if (ids.length < 4) onFavorites?.([...ids, id])
  }

  const line = (row: Row) => {
    const show = byId(row.showId)!
    const here = (k: { showId: number; season: number; episode: number }) =>
      k.showId === row.showId && row.entries.some((e) => e.season === k.season && e.episode === k.episode)
    const emojis = library.reactions.filter((r) => r.mine !== theirs && here(r)).map((r) => r.emoji)
    return (
      <li key={`${row.day.getTime()}/${row.showId}/${row.season}`}>
        <button onClick={() => open(row.showId, row.season)}>
          <span className="date">{row.day.getDate()}</span>
          {poster(show)}
          <span className="what">
            <strong>{show.name}</strong>
            <small>
              {row.label} {emojis.join('')}
              {theirs && library.locked.some(here) && '🔒'}
            </small>
          </span>
        </button>
      </li>
    )
  }

  const grid = (list: typeof finished) => (
    <ul className="four done">
      {list.map(({ show, season, seasons, mark }) => (
        <li key={show.id}>
          <button aria-label={show.name} onClick={() => open(show.id, season.number)}>
            <Poster show={show} season={season} />
            <span>{mark}</span>
            <small>{seasons}</small>
          </button>
        </li>
      ))}
    </ul>
  )

  const summary = ({ name, lines }: { name: string; lines: Row[] }, onClick: () => void, expanded?: boolean): ReactNode => {
    const seen = [...new Set(lines.map((r) => r.showId))].map((id) => byId(id)!)
    const count = lines.reduce((n, r) => n + r.entries.length, 0)
    return (
      <button className="month" aria-expanded={expanded} onClick={onClick}>
        <span>
          <strong>{name}</strong>
          <small>
            {count} {count === 1 ? 'episode' : 'episodes'}
          </small>
        </span>
        <span className="strip">
          {seen.slice(0, 5).map((s) => (
            <span key={s.id}>{poster(s)}</span>
          ))}
          {seen.length > 5 && <small>+{seen.length - 5}</small>}
        </span>
      </button>
    )
  }

  const top = (title: string, back?: () => void, action?: ReactNode) => (
    <header>
      <h1>{title}</h1>
      {back ? (
        <button className="back" onClick={back}>
          ‹ Back
        </button>
      ) : (
        action
      )}
    </header>
  )
  const section = (title: string, to: View) => (
    <header>
      <h1 style={{ flex: 1 }}>
        <button className="more" onClick={() => onView(to)}>
          {title} <span>›</span>
        </button>
      </h1>
    </header>
  )
  const whose = theirs ? `${name} · ` : ''

  // What they are in the middle of, most recent first.
  const watching = shows
    .filter((s) => !library.partnerDropped?.includes(s.id) && nextEpisode(s, watches, utcDate(new Date())))
    .flatMap((show) => {
      const last = lastWatched(watches, show.id)
      if (!last) return []
      const season = currentSeason(show, watches, utcDate(new Date()))
      const seen = season.episodes.filter((e) =>
        watches.some((w) => w.showId === show.id && w.season === season.number && w.episode === e.number),
      ).length
      const at = Math.max(...watches.filter((w) => w.showId === show.id).map((w) => Date.parse(w.watchedAt ?? '') || 0))
      return [{ show, season, last, seen, at }]
    })
    .sort((a, b) => b.at - a.at)
  const watchlist = library.watchlist ?? []
  const later = (list: Show[]) => (
    <ul className="four done">
      {list.map((show) => (
        <li key={show.id}>
          <button aria-label={show.name} onClick={() => onAdd?.(show.id)}>
            <Poster show={show} season={{ number: 1, episodes: [] }} />
          </button>
        </li>
      ))}
    </ul>
  )

  if (view === 'watchlist') {
    return (
      <main className="screen">
        {top('Watchlist', () => onView('summary'))}
        {!watchlist.length && <p className="none">Shows saved for later show up here.</p>}
        {later(watchlist)}
      </main>
    )
  }

  if (view === 'finished') {
    return (
      <main className="screen">
        {top(`${whose}Finished`, () => onView('summary'))}
        {!finished.length && <p className="none">Seasons finished show up here.</p>}
        {grid(finished)}
      </main>
    )
  }

  if (view === 'diary') {
    return (
      <main className="screen">
        {top(`${whose}Diary`, () => onView('summary'))}
        {!lines.length && <p className="none">Episodes checked off show up here.</p>}
        {lines.length > 0 && <p className="none">Episodes added all at once have no date. Open one to set it.</p>}
        <ul className="months">
          {months.map((m) => (
            <li key={m.name}>
              {summary(m, () => setPicked(opened === m.name ? null : m.name), opened === m.name)}
              {opened === m.name && <ul className="journal">{m.lines.map(line)}</ul>}
            </li>
          ))}
        </ul>
      </main>
    )
  }

  return (
    <main className="screen">
      {top(
        name,
        onBack,
        <button className="back" aria-label="Settings" onClick={onSettings}>
          ⚙︎
        </button>,
      )}
      <header>
        <h1>Favorites</h1>
        {!theirs && library.shows.length > 0 && (
          <button className="back" onClick={() => setEditing(!editing)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </header>
      <ul className="four">
        {[0, 1, 2, 3].map((i) => (
          <li key={i}>
            {favorites[i] ? (
              <button
                aria-label={favorites[i].name}
                onClick={() => (editing ? toggle(favorites[i].id) : open(favorites[i].id))}
              >
                {poster(favorites[i])}
              </button>
            ) : theirs ? (
              <div className="slot" />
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
      {theirs && (
        <>
          <header>
            <h1>Watching</h1>
          </header>
          {!watching.length && <p className="none">Nothing on the go.</p>}
          <ul className="row-of">
            {watching.map(({ show, season, last, seen }) => (
              <li key={show.id}>
                <button aria-label={show.name} onClick={() => open(show.id, season.number)}>
                  <Poster show={show} season={season} />
                  <progress value={seen} max={season.episodes.length || 1} />
                  <small>
                    S{last.season} E{last.episode}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* Their profile has Watching too, so Finished is one line there to keep it to one screen. */}
      {section(theirs && finished.length ? `Finished · ${finished.length}` : 'Finished', 'finished')}
      {!theirs && (finished.length ? grid(finished.slice(0, 4)) : <p className="none">Seasons finished show up here.</p>)}
      {/* One line only, so the profile still fits one screen. */}
      {!theirs && section(watchlist.length ? `Watchlist · ${watchlist.length}` : 'Watchlist', 'watchlist')}
      {section('Diary', 'diary')}
      {months[0] ? (
        <ul className="months">
          <li>{summary(months[0], () => onView('diary'))}</li>
        </ul>
      ) : (
        <p className="none">Episodes checked off show up here.</p>
      )}
    </main>
  )
}
