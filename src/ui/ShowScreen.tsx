import { useState } from 'react'
import { airedEpisodes, allAired, currentSeason, everMine } from '../data/progress'
import { checked, dated, reacted, reviewed, roundSet, setStopped, unchecked, unwanted, wanted as wantedShow } from '../data/optimistic'
import type { Library, Position, Show, Store } from '../data/types'
import { EmojiRow } from './EmojiRow'
import { Poster } from './Poster'
import { Lock } from './Lock'
import { DateChoice, longDate } from './DateChoice'
import { SeasonReview } from './SeasonReview'
import { stars } from './stars'

type Props = {
  show: Show
  library: Library
  today: string
  store: Store
  startSeason?: number
  save: (work: () => Promise<void>, change: (now: Library) => Library) => void
  onBack: () => void
  onRemove: () => void
  /** Puts a show that is not on my list onto it. */
  onStart: (seen: Position[], watchedAt: string | null) => void
  /** The last aired episode was just checked. */
  onAllSeen: () => void
}

export function ShowScreen({ show, library, today, store, startSeason, save, onBack, onRemove, onStart, onAllSeen }: Props) {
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
  // Ratings stay in reach while watching again: any viewing counts for them.
  const ever = everMine(library)
  const finished = season.episodes.length > 0 && season.episodes.every((e) => ever.some((w) => same(w, e.number)))
  const round = library.rounds?.[show.id] ?? 1
  const review = (mine: boolean, of = season.number) =>
    library.reviews.find((r) => r.mine === mine && r.showId === show.id && r.season === of)
  // The database wants every aired episode watched, skipped ones included.
  const aired = airedEpisodes(show, today)
  const allSeen =
    aired.length > 0 &&
    aired.every((a) => library.mine.some((w) => w.showId === show.id && w.season === a.season && w.episode === a.episode))
  const series =
    dropped ||
    (aired.length > 0 &&
      aired.every((a) => ever.some((w) => w.showId === show.id && w.season === a.season && w.episode === a.episode)))
  const justRestarted = round > 1 && !library.mine.some((w) => w.showId === show.id)
  // Next to the series rating, the season one stays folded until asked for.
  const [rateSeason, setRateSeason] = useState(false)

  // The episode tapped as the last one watched, while its date is still being asked.
  const [asking, setAsking] = useState<number>()
  // The watched episode whose date is being changed.
  const [changing, setChanging] = useState<number>()

  const dateOf = (episode: number) => {
    const at = library.mine.find((x) => same(x, episode))?.watchedAt
    return at ? longDate(new Date(at)) : null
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
    if (!listed) return onStart(list, watchedAt)
    save(
      () => store.checkMany(show.id, list, watchedAt),
      (now) => checked(now, show.id, list, watchedAt),
    )
    if (end === aired.length - 1 && allAired(show, today) && !review(true, 0)) onAllSeen()
  }

  /** One date covers them all, so none of them can have aired after it. */
  function latestAir(episode: number) {
    const dates = missing(episode).list.map(
      (at) => show.seasons.find((s) => s.number === at.season)!.episodes.find((e) => e.number === at.episode)!.airDate!,
    )
    return dates.sort().at(-1) ?? null
  }

  function stop(stopped: boolean) {
    save(() => store.setDropped(show.id, stopped), (now) => setStopped(now, show.id, stopped))
  }

  function toRound(next: number) {
    setOpen(undefined)
    setAsking(undefined)
    setNumber(show.seasons[0]?.number ?? 1)
    save(() => store.setRound(show.id, next), (now) => roundSet(now, show.id, next))
  }

  function rate(of: number, rating: number, body: string) {
    save(() => store.review(show.id, of, rating, body), (now) => reviewed(now, show.id, of, rating, body))
  }

  function upTo(episode: number) {
    // Just the next episode of a show I am on was watched now; anything more, ask when.
    if (listed && missing(episode).list.length === 1) return mark(episode, new Date().toISOString())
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
          <button className="watched" onClick={() => onStart([], null)}>
            Start watching
          </button>
        )}
        {dropped && !completed && (
          <button className="watched" onClick={() => stop(false)}>
            Resume watching
          </button>
        )}
        {completed && (
          <>
            <p className="finished">Finished ★</p>
            <button className="watched" onClick={() => toRound(round + 1)}>
              Start watching
            </button>
          </>
        )}
        {(!listed || completed) && (
          <button
            className="outline"
            onClick={() =>
              wanted
                ? save(() => store.unwant(show.id), (now) => unwanted(now, show.id))
                : save(() => store.want(show), (now) => wantedShow(now, show))
            }
          >
            {wanted ? 'Remove from watchlist' : 'Watch later'}
          </button>
        )}
        {justRestarted && (
          // Up here, where the tap that started it was.
          <button className="outline" onClick={() => toRound(round - 1)}>
            Not watching again? Undo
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
                  <p className="when-watched">
                    {dateOf(e.number) ? `Watched ${dateOf(e.number)}` : 'No date'}
                    <button
                      aria-expanded={changing === e.number}
                      onClick={() => setChanging(changing === e.number ? undefined : e.number)}
                    >
                      Change
                    </button>
                  </p>
                  {changing === e.number && (
                    <DateChoice
                      min={e.airDate}
                      onPick={(watchedAt) => {
                        const at = { season: season.number, episode: e.number }
                        setChanging(undefined)
                        save(() => store.setDate(show.id, at, watchedAt), (now) => dated(now, show.id, at, watchedAt))
                      }}
                    />
                  )}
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
                  <button className="watched" onClick={() => upTo(e.number)}>
                    I watched up to E{e.number}
                  </button>
                </div>
              )}
              {open === e.number && !watched && asking === e.number && (
                // Opened near the bottom, the question would sit behind the tab bar.
                <div className="detail ask" ref={(node) => node?.scrollIntoView?.({ block: 'nearest' })}>
                  <p className="hint">When did u watch?</p>
                  <DateChoice min={latestAir(e.number)} onPick={(watchedAt) => mark(e.number, watchedAt)} />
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
          busy={false}
          onSave={(rating, body) => rate(0, rating, body)}
        />
      )}
      {(finished || dropped) && series && !rateSeason && review(false) && (
        <p className="their-season">
          {partnerName} · Season {season.number} <span>{stars(review(false)!.rating)}</span>
          {review(false)!.body && <small>{review(false)!.body}</small>}
        </p>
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
          busy={false}
          onSave={(rating, body) => rate(season.number, rating, body)}
        />
      )}
      {listed && !dropped && !completed && (
        <button className="drop" onClick={() => stop(true)}>
          Stop watching this show
        </button>
      )}
      {listed && !justRestarted && (
        <>
      {removing ? (
        <div className="remove">
          <p>Delete everything u logged for {show.name}? This can’t be undone.</p>
          <button onClick={onRemove}>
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
