import { useRef, useState } from 'react'
import { allAired, everMine } from '../data/progress'
import { checked, dated, reacted, unchecked } from '../data/optimistic'
import type { Library, Position, Season, Show, Store } from '../data/types'
import { DateSheet, longDate } from './DateSheet'
import { EmojiRow } from './EmojiRow'
import { Lock } from './Lock'
import type { Save } from './useLibrary'
import { useRemembered } from './useRemembered'

type Props = {
  show: Show
  season: Season
  library: Library
  today: string
  store: Store
  save: Save
  listed: boolean
  /** Every aired episode of the show, in order. */
  aired: Position[]
  /** The row that is unfolded, and the one whose date is being asked. */
  open?: number
  setOpen: (episode?: number) => void
  asking?: number
  setAsking: (episode?: number) => void
  onStart: (seen: Position[], watchedAt: string | null) => void
  onAllSeen: () => void
  /** TMDB averages by "season/episode". */
  ratings?: Record<string, number>
}

const Average = ({ of }: { of: number }) => (
  <p className="average">
    ★ {of.toFixed(1)} <small>TMDB</small>
  </p>
)

/** One season's episodes: ticking them off, their dates and reactions. */
export function EpisodeList({
  show, season, library, today, store, save, listed, aired, open, setOpen, asking, setAsking, onStart, onAllSeen, ratings,
}: Props) {
  const partnerName = library.partnerName ?? 'Partner'
  const same = (x: Position & { showId: number }, episode: number) =>
    x.showId === show.id && x.season === season.number && x.episode === episode
  const seen = (episode: number) => library.mine.some((w) => same(w, episode))
  const ever = everMine(library)

  // The watched episode whose date is being changed.
  const [changing, setChanging] = useState<number>()

  // Titles of episodes not seen yet that were tapped to be read.
  const [shown, reveal] = useRemembered('shown-titles')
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

  function setDates(list: Position[], watchedAt: string | null) {
    save(
      () => store.setDate(show.id, list, watchedAt),
      (now) => list.reduce((next, at) => dated(next, show.id, at, watchedAt), now),
    )
  }

  function redate(episode: number, watchedAt: string | null, all: boolean) {
    const dated = together(episode)
    const list = all
      ? (dated.length ? dated : undated).map((w) => ({ season: w.season, episode: w.episode }))
      : [{ season: season.number, episode }]
    setChanging(undefined)
    setDates(list, watchedAt)
  }

  /** What the date sheet can change along with this episode. */
  function group(episode: number) {
    const dated = together(episode)
    const list = dated.length ? dated : undated
    if (list.length < 2) return undefined
    return {
      all: dated.length ? `All ${list.length} logged together` : `All ${list.length} without a date`,
      one: `Only E${episode}`,
      min: list.map((w) => airDate(w) ?? '').sort().at(-1) || null,
    }
  }

  const dateOf = (episode: number) => {
    const at = library.mine.find((x) => same(x, episode))?.watchedAt
    return at ? longDate(new Date(at)) : null
  }

  const done = (at: Position) =>
    library.mine.some((w) => w.showId === show.id && w.season === at.season && w.episode === at.episode)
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
    if (end === aired.length - 1 && allAired(show, today) && !library.reviews.some((r) => r.mine && r.showId === show.id && r.season === 0)) onAllSeen()
  }

  /** One date covers them all, so none of them can have aired after it. */
  function latestAir(episode: number) {
    const dates = missing(episode).list.map(
      (at) => show.seasons.find((s) => s.number === at.season)!.episodes.find((e) => e.number === at.episode)!.airDate!,
    )
    return dates.sort().at(-1) ?? null
  }

  function upTo(episode: number) {
    // Just the next episode of a show I am on was watched now; anything more, ask when.
    if (listed && missing(episode).list.length === 1) return mark(episode, new Date().toISOString())
    setAsking(episode)
  }

  return (
    <>
      <ul className="episodes">
        {season.episodes.map((e) => {
          const watched = seen(e.number)
          const aired = e.airDate !== null && e.airDate <= today
          const mine = watched ? library.reactions.find((r) => r.mine && same(r, e.number)) : undefined
          const theirs = library.reactions.find((r) => !r.mine && same(r, e.number))
          const hidden = library.locked.some((k) => same(k, e.number))
          const key = `${season.number}/${e.number}`
          const titleKey = `${show.id}/${key}`
          // A title can give things away, so it stays blurred until seen or asked for.
          const blurred = !ever.some((w) => same(w, e.number)) && !shown.has(titleKey)
          return (
            <li key={e.number} className={watched ? 'seen' : undefined}>
              <button
                className="row"
                aria-disabled={!aired}
                aria-expanded={open === e.number}
                onClick={() => {
                  if (!aired) return
                  // One tap shows all there is about it, its title included.
                  if (blurred) reveal(titleKey)
                  setOpen(open === e.number ? undefined : e.number)
                  setAsking(undefined)
                }}
              >
                <span className={watched && !before.current.has(key) ? 'check pop' : 'check'}>{watched ? '✓' : ''}</span>
                <span className="number">E{e.number}</span>
                {e.name && (
                  <span
                    className={blurred ? 'title spoil' : 'title'}
                    // A row that opens reveals by its own tap; one that cannot, by the title.
                    role={blurred && !aired ? 'button' : undefined}
                    aria-label={blurred && !aired ? `Show the title of E${e.number}` : undefined}
                    aria-hidden={blurred && aired ? true : undefined}
                    onClick={
                      blurred && !aired
                        ? (event) => {
                            event.stopPropagation()
                            reveal(titleKey)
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
                  {ratings?.[key] && <Average of={ratings[key]} />}
                  <p className="when-watched">
                    {dateOf(e.number) ? `Watched ${dateOf(e.number)}` : 'No date'}
                    <button onClick={() => setChanging(e.number)}>Pick date</button>
                  </p>
                  {changing === e.number && (
                    <DateSheet
                      min={e.airDate}
                      value={library.mine.find((x) => same(x, e.number))?.watchedAt}
                      together={group(e.number)}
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
                  {ratings?.[key] && <Average of={ratings[key]} />}
                  <button className="upto" onClick={() => upTo(e.number)}>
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
    </>
  )
}
