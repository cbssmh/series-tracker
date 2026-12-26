import { useRef, useState } from 'react'
import {
  airedEpisodes,
  allAired,
  currentSeason,
  everMine,
  everPartner,
} from '../data/progress'
import { checked, dated, recommended, reacted, reviewed, roundSet, setStopped, unchecked, unwanted, wanted as wantedShow } from '../data/optimistic'
import type { Library, Position, Show, Store } from '../data/types'
import { EmojiRow } from './EmojiRow'
import { Poster } from './Poster'
import { Lock } from './Lock'
import { DateSheet, longDate } from './DateSheet'
import { SeasonReview } from './SeasonReview'
import { stars } from './stars'
import { WhereToWatch } from './WhereToWatch'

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
  // Nothing to send if they already have it in any way.
  const theyHave =
    library.partnerSince?.[show.id] !== undefined ||
    everPartner(library).some((w) => w.showId === show.id) ||
    !!library.partnerWatchlist?.some((s) => s.id === show.id)
  const sent = !!library.sent?.includes(show.id)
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

  // Titles of episodes not seen yet that were tapped to be read.
  const [shown, setShown] = useState<string[]>([])
  // Ticks already there when the screen opened do not pop again.
  const before = useRef(new Set(library.mine.filter((w) => w.showId === show.id).map((w) => `${w.season}/${w.episode}`)))

  const airDate = (at: Position) =>
    show.seasons.find((s) => s.number === at.season)?.episodes.find((e) => e.number === at.episode)?.airDate ?? null

  /** What shares this watch's moment, so one date change can move them all. */
  function together(episode: number) {
    const own = library.mine.find((x) => same(x, episode))
    if (!own?.watchedAt) return []
    return library.mine.filter((w) => w.showId === show.id && w.watchedAt === own.watchedAt)
  }

  // Watched in this season with no day on it: one date can be given to all of them.
  const undated = library.mine.filter((w) => w.showId === show.id && w.season === season.number && !w.watchedAt)
  const [datingAll, setDatingAll] = useState(false)

  function setDates(list: Position[], watchedAt: string | null) {
    save(
      () => store.setDate(show.id, list, watchedAt),
      (now) => list.reduce((next, at) => dated(next, show.id, at, watchedAt), now),
    )
  }

  function redate(episode: number, watchedAt: string | null, all: boolean) {
    const list = all
      ? together(episode).map((w) => ({ season: w.season, episode: w.episode }))
      : [{ season: season.number, episode }]
    setChanging(undefined)
    setDates(list, watchedAt)
  }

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
        {library.partnerName && (sent || !theyHave) && (
          <button
            className="send"
            disabled={sent}
            onClick={() => save(() => store.recommend(show), (now) => recommended(now, show.id))}
          >
            {sent ? `Sent to ${library.partnerName} ✓` : `Recommend to ${library.partnerName}`}
          </button>
        )}
        {justRestarted && (
          // Up here, where the tap that started it was.
          <button className="outline" onClick={() => toRound(round - 1)}>
            Not watching again? Undo
          </button>
        )}
      </div>
      <WhereToWatch store={store} showId={show.id} season={season.number} />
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
      {undated.length > 1 && (
        <p className="when-watched undated">
          {undated.length} episodes without a date
          <button onClick={() => setDatingAll(true)}>Pick date</button>
        </p>
      )}
      {datingAll && (
        <DateSheet
          min={undated.map((w) => airDate(w) ?? '').sort().at(-1) || null}
          onClose={() => setDatingAll(false)}
          onPick={(watchedAt) => {
            setDatingAll(false)
            setDates(undated.map((w) => ({ season: w.season, episode: w.episode })), watchedAt)
          }}
        />
      )}
      <ul className="episodes">
        {season.episodes.map((e) => {
          const watched = seen(e.number)
          const aired = e.airDate !== null && e.airDate <= today
          const mine = watched ? library.reactions.find((r) => r.mine && same(r, e.number)) : undefined
          const theirs = library.reactions.find((r) => !r.mine && same(r, e.number))
          const hidden = library.locked.some((k) => same(k, e.number))
          const key = `${season.number}/${e.number}`
          // A title can give things away, so it stays blurred until seen or asked for.
          const blurred = !ever.some((w) => same(w, e.number)) && !shown.includes(key)
          return (
            <li key={e.number} className={watched ? 'seen' : undefined}>
              <button
                className="row"
                aria-disabled={!aired}
                aria-expanded={open === e.number}
                onClick={() => {
                  if (!aired) return
                  setOpen(open === e.number ? undefined : e.number)
                  setAsking(undefined)
                }}
              >
                <span className={watched && !before.current.has(key) ? 'check pop' : 'check'}>{watched ? '✓' : ''}</span>
                <span className="number">E{e.number}</span>
                {e.name && (
                  <span
                    className={blurred ? 'title spoil' : 'title'}
                    role={blurred ? 'button' : undefined}
                    aria-label={blurred ? `Show the title of E${e.number}` : undefined}
                    onClick={
                      blurred
                        ? (event) => {
                            event.stopPropagation()
                            setShown([...shown, key])
                          }
                        : undefined
                    }
                  >
                    {e.name}
                  </span>
                )}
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
                    <button onClick={() => setChanging(e.number)}>Pick date</button>
                  </p>
                  {changing === e.number && (
                    <DateSheet
                      min={e.airDate}
                      value={library.mine.find((x) => same(x, e.number))?.watchedAt}
                      together={
                        together(e.number).length > 1
                          ? {
                              all: `All ${together(e.number).length} logged together`,
                              one: `Only E${e.number}`,
                              min: together(e.number).map((w) => airDate(w) ?? '').sort().at(-1) || null,
                            }
                          : undefined
                      }
                      onClose={() => setChanging(undefined)}
                      onPick={(watchedAt, all) => redate(e.number, watchedAt, all)}
                      onForget={(all) => redate(e.number, null, all)}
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
              {open === e.number && !watched && aired && (
                <div className="detail">
                  <button className="watched" onClick={() => upTo(e.number)}>
                    I watched up to E{e.number}
                  </button>
                </div>
              )}
              {asking === e.number && !watched && (
                <DateSheet
                  min={latestAir(e.number)}
                  onClose={() => setAsking(undefined)}
                  onPick={(watchedAt) => mark(e.number, watchedAt)}
                  onForget={() => mark(e.number, null)}
                />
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
      <p className="credit">Streaming data: JustWatch</p>
    </main>
  )
}
