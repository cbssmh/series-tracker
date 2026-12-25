import { useState } from 'react'
import { airedEpisodes, allAired, currentSeason } from '../data/progress'
import { checked, dated, reacted, unchecked } from '../data/optimistic'
import type { Library, Position, Show, Store } from '../data/types'
import { EmojiRow } from './EmojiRow'
import { Poster } from './Poster'
import { Lock } from './Lock'
import { SeasonReview } from './SeasonReview'
import { stars } from './stars'

const localDate = (d: Date) => d.toLocaleDateString('en-CA') // YYYY-MM-DD on this phone's clock

type Props = {
  show: Show
  library: Library
  today: string
  busy: boolean
  store: Store
  startSeason?: number
  save: (work: () => Promise<void>, change?: (now: Library) => Library) => void
  onBack: () => void
  onRemove: () => void
  /** Puts a show that is not on my list onto it. */
  onStart: (seen: Position[], watchedAt: string | null) => void
  /** The last aired episode was just checked. */
  onAllSeen: () => void
}

export function ShowScreen({ show, library, today, busy, store, startSeason, save, onBack, onRemove, onStart, onAllSeen }: Props) {
  const listed = library.shows.some((s) => s.id === show.id)
  const wanted = !!library.watchlist?.some((s) => s.id === show.id)
  const [removing, setRemoving] = useState(false)
  const [number, setNumber] = useState(() => startSeason ?? currentSeason(show, library.mine, today).number)
  const [open, setOpen] = useState<number>()
  const season = show.seasons.find((s) => s.number === number) ?? show.seasons[0] ?? { number: 1, episodes: [] }
  const partnerName = library.partnerName ?? 'Partner'
  const dropped = library.dropped.includes(show.id)
  const same = (x: Position & { showId: number }, episode: number) =>
    x.showId === show.id && x.season === season.number && x.episode === episode
  const seen = (episode: number) => library.mine.some((w) => same(w, episode))
  const finished = season.episodes.length > 0 && season.episodes.every((e) => seen(e.number))
  const review = (mine: boolean, of = season.number) =>
    library.reviews.find((r) => r.mine === mine && r.showId === show.id && r.season === of)
  // The database wants every aired episode watched, skipped ones included.
  const aired = airedEpisodes(show, today)
  const allSeen =
    aired.length > 0 &&
    aired.every((a) => library.mine.some((w) => w.showId === show.id && w.season === a.season && w.episode === a.episode))
  const series = allSeen || dropped
  // Next to the series rating, the season one stays folded until asked for.
  const [rateSeason, setRateSeason] = useState(false)

  // The episode tapped as the last one watched, while its date is still being asked.
  const [asking, setAsking] = useState<number>()
  const [date, setDate] = useState('')

  const dateOf = (episode: number) => {
    const at = library.mine.find((x) => same(x, episode))?.watchedAt
    return at ? localDate(new Date(at)) : ''
  }

  const done = (at: Position) =>
    library.mine.some((w) => w.showId === show.id && w.season === at.season && w.episode === at.episode)
  const completed = listed && allSeen && allAired(show, today)

  /** What "I watched up to E" would add. */
  function missing(episode: number) {
    const end = aired.findIndex((e) => e.season === season.number && e.episode === episode)
    return { end, list: aired.slice(0, end + 1).filter((e) => !done(e)) }
  }

  function mark(episode: number, watchedAt: string | null) {
    const { end, list } = missing(episode)
    setAsking(undefined)
    setDate('')
    if (!listed) return onStart(list, watchedAt)
    save(
      () => store.checkMany(show.id, list, watchedAt),
      (now) => checked(now, show.id, list, watchedAt),
    )
    if (end === aired.length - 1 && allAired(show, today) && !review(true, 0)) onAllSeen()
  }

  function upTo(episode: number) {
    // Just the next episode of a show I am on was watched now; anything more, ask when.
    if (listed && missing(episode).list.length === 1) return mark(episode, new Date().toISOString())
    setDate('')
    setAsking(episode)
  }

  return (
    <main className="screen">
      <header>
        <h1>{show.name}</h1>
        <button className="back" onClick={onBack}>
          ‹ Back
        </button>
      </header>
      <div className="record">
        <Poster show={show} season={season} />
      </div>
      <div className="actions">
        {!listed && (
          <button className="watched" disabled={busy} onClick={() => onStart([], null)}>
            Start watching
          </button>
        )}
        {dropped && (
          <button className="watched" disabled={busy} onClick={() => save(() => store.setDropped(show.id, false))}>
            Resume watching
          </button>
        )}
        {completed && <p className="finished">Finished ★</p>}
        {(!listed || completed) && (
          <button
            className="outline"
            disabled={busy}
            onClick={() => save(() => (wanted ? store.unwant(show.id) : store.want(show)))}
          >
            {wanted ? 'Remove from watchlist' : 'Watch later'}
          </button>
        )}
      </div>
      {!listed && <p className="hint">Already started? Tap the last episode u watched</p>}
      <div className="chips" aria-label="Season">
        {show.seasons.map((s) => (
          <button
            key={s.number}
            aria-pressed={s.number === season.number}
            onClick={() => {
              setNumber(s.number)
              setOpen(undefined)
              setAsking(undefined)
            }}
          >
            S{s.number}
          </button>
        ))}
      </div>
      <ul className="episodes">
        {season.episodes.map((e) => {
          const watched = seen(e.number)
          const aired = e.airDate !== null && e.airDate <= today
          const mine = watched ? library.reactions.find((r) => r.mine && same(r, e.number)) : undefined
          const theirs = library.reactions.find((r) => !r.mine && same(r, e.number))
          const hidden = library.locked.some((k) => same(k, e.number))
          return (
            <li key={e.number} className={watched ? 'seen' : undefined}>
              <button
                className="row"
                disabled={!aired}
                aria-expanded={open === e.number}
                onClick={() => {
                  setOpen(open === e.number ? undefined : e.number)
                  setAsking(undefined)
                }}
              >
                <span className="check">{watched ? '✓' : ''}</span>
                <span className="number">E{e.number}</span>
                {!aired && <small>{e.airDate ?? 'No date yet'}</small>}
                {library.partner.some((w) => same(w, e.number)) && (
                  <span className="by" title={`${partnerName} watched`}>
                    {[...partnerName][0]}
                  </span>
                )}
                <span className="marks">
                  {mine && <span title="You">{mine.emoji}</span>}
                  {theirs && (
                    <span className="them" title={partnerName}>
                      {theirs.emoji}
                    </span>
                  )}
                </span>
              </button>
              {hidden && <Lock name={partnerName} />}
              {open === e.number && watched && (
                <div className="detail">
                  <label className="when-watched">
                    Watched on
                    <input
                      type="date"
                      max={localDate(new Date())}
                      value={dateOf(e.number)}
                      onChange={(event) => {
                        const value = event.target.value
                        // Half-typed years are not dates yet.
                        if (value && value < '1950-01-01') return
                        const at = { season: season.number, episode: e.number }
                        // Noon, so the day stays the same in either time zone.
                        const watchedAt = value ? new Date(`${value}T12:00:00`).toISOString() : null
                        save(() => store.setDate(show.id, at, watchedAt), (now) => dated(now, show.id, at, watchedAt))
                      }}
                    />
                  </label>
                  <EmojiRow
                    label={`Your reaction to E${e.number}`}
                    chosen={mine?.emoji}
                    onPick={(emoji) => {
                      const at = { season: season.number, episode: e.number }
                      const next = emoji === mine?.emoji ? null : emoji
                      save(() => store.react(show.id, at, next), (now) => reacted(now, show.id, at, next))
                    }}
                  />
                  <button
                    className="undo"
                    disabled={busy}
                    onClick={() => {
                      const at = { season: season.number, episode: e.number }
                      save(() => store.uncheck(show.id, at), (now) => unchecked(now, show.id, at))
                    }}
                  >
                    Not watched
                  </button>
                </div>
              )}
              {open === e.number && !watched && aired && asking !== e.number && (
                <div className="detail">
                  <button className="watched" disabled={busy} onClick={() => upTo(e.number)}>
                    I watched up to E{e.number}
                  </button>
                </div>
              )}
              {open === e.number && !watched && asking === e.number && (
                // Opened near the bottom, the question would sit behind the tab bar.
                <div className="detail ask" ref={(node) => node?.scrollIntoView({ block: 'nearest' })}>
                  <label className="when-watched">
                    When did u watch?
                    <input type="date" max={localDate(new Date())} value={date} onChange={(event) => setDate(event.target.value)} />
                  </label>
                  <button
                    className="watched"
                    disabled={busy || date < '1950-01-01'}
                    onClick={() => mark(e.number, new Date(`${date}T12:00:00`).toISOString())}
                  >
                    Save
                  </button>
                  <button className="outline" disabled={busy} onClick={() => mark(e.number, null)}>
                    Not sure
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {series && (
        <SeasonReview
          key={`all:${review(true, 0)?.rating}:${review(true, 0)?.body}`}
          title="Rate the series"
          mine={review(true, 0)}
          theirs={review(false, 0)}
          partnerName={partnerName}
          busy={busy}
          onSave={(rating, body) => save(() => store.review(show.id, 0, rating, body))}
        />
      )}
      {(finished || dropped) && series && !rateSeason && (
        <button className="drop" onClick={() => setRateSeason(true)}>
          {review(true) ? `Season ${season.number} ${stars(review(true)!.rating)}` : `Rate season ${season.number} ★`}
        </button>
      )}
      {(finished || dropped) && (!series || rateSeason) && (
        <SeasonReview
          key={`${season.number}:${review(true)?.rating}:${review(true)?.body}`}
          mine={review(true)}
          theirs={review(false)}
          partnerName={partnerName}
          busy={busy}
          onSave={(rating, body) => save(() => store.review(show.id, season.number, rating, body))}
        />
      )}
      {listed && !dropped && !completed && (
        <button className="drop" disabled={busy} onClick={() => save(() => store.setDropped(show.id, true))}>
          Stop watching this show
        </button>
      )}
      {listed && (
        <>
      {removing ? (
        <div className="remove">
          <p>Delete everything u logged for {show.name}? This can’t be undone.</p>
          <button disabled={busy} onClick={onRemove}>
            Delete
          </button>
          <button onClick={() => setRemoving(false)}>Keep</button>
        </div>
      ) : (
        <button className="drop" onClick={() => setRemoving(true)}>
          Added by mistake? Remove
        </button>
      )}
        </>
      )}
    </main>
  )
}
