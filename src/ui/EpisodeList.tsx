import { useLayoutEffect, useRef, useState } from 'react'
import { allAired, nextEpisode } from '../data/progress'
import { checked, dated, reacted, unchecked } from '../data/optimistic'
import type { Library, Position, Season, Show, Store } from '../data/types'
import { DateSheet, longDate } from './DateSheet'
import { EmojiRow } from './EmojiRow'
import { Lock } from './Lock'
import { Unfold } from './Unfold'
import type { Save } from './useLibrary'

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

/** One season's episodes: ticking them off, their dates and reactions. */
export function EpisodeList({
  show, season, library, today, store, save, listed, aired, open, setOpen, asking, setAsking, onStart, onAllSeen, ratings,
}: Props) {
  const partnerName = library.partnerName ?? 'Partner'
  const same = (x: Position & { showId: number }, episode: number) =>
    x.showId === show.id && x.season === season.number && x.episode === episode
  const seen = (episode: number) => library.mine.some((w) => same(w, episode))

  // The watched episode whose date is being changed.
  const [changing, setChanging] = useState<number>()

  // Ticks already there when the screen opened do not pop again.
  const before = useRef(new Set(library.mine.filter((w) => w.showId === show.id).map((w) => `${w.season}/${w.episode}`)))

  // The one to watch next, on a show I am on. Its tile glides there from where it was.
  const upNext = listed && !library.dropped.includes(show.id) ? nextEpisode(show, library.mine, today) : null
  const next = upNext?.season === season.number ? upNext.episode : undefined
  const list = useRef<HTMLUListElement>(null)
  const was = useRef({ season: season.number, next })
  useLayoutEffect(() => {
    const from = was.current
    was.current = { season: season.number, next }
    if (from.season !== season.number || from.next === undefined || from.next === next) return
    const row = (episode?: number) => list.current?.querySelector<HTMLElement>(`[data-episode="${episode}"]`)
    const tile = row(next)?.querySelector<HTMLElement>('.next-tile')
    if (!tile?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    tile.animate([{ transform: `translateY(${row(from.next)!.offsetTop - row(next)!.offsetTop}px)` }, { transform: 'none' }], {
      duration: 420,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
    })
  }, [season.number, next])

  function redate(episode: number, watchedAt: string | null) {
    const at = { season: season.number, episode }
    setChanging(undefined)
    save(
      () => store.setDate(show.id, [at], watchedAt),
      (now) => dated(now, show.id, at, watchedAt),
    )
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
      <ul className="episodes" ref={list}>
        {season.episodes.map((e) => {
          const watched = seen(e.number)
          const aired = e.airDate !== null && e.airDate <= today
          const mine = watched ? library.reactions.find((r) => r.mine && same(r, e.number)) : undefined
          const theirs = library.reactions.find((r) => !r.mine && same(r, e.number))
          const hidden = library.locked.some((k) => same(k, e.number))
          const key = `${season.number}/${e.number}`
          return (
            <li key={e.number} data-episode={e.number} className={watched ? 'seen' : undefined}>
              {next === e.number && <i className="next-tile" aria-hidden="true" />}
              <button
                className="row"
                aria-disabled={!aired}
                aria-expanded={open === e.number}
                aria-current={next === e.number ? 'true' : undefined}
                onClick={() => {
                  if (!aired) return
                  setOpen(open === e.number ? undefined : e.number)
                  setAsking(undefined)
                }}
              >
                <span className={watched && !before.current.has(key) ? 'check pop' : 'check'}>{watched ? '✓' : ''}</span>
                <span className="number">E{e.number}</span>
                {e.name && <span className="title">{e.name}</span>}
                {ratings?.[key] && (
                  <small className="score" title="TMDB">
                    ★{ratings[key].toFixed(1)}
                  </small>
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
              <Unfold open={open === e.number && (watched || aired)}>
                {watched ? (
                  <div className="detail">
                    <p className="when-watched">
                      {dateOf(e.number) ? `Watched ${dateOf(e.number)}` : 'No date'}
                      <button onClick={() => setChanging(e.number)}>Pick date</button>
                    </p>
                    {changing === e.number && (
                      <DateSheet
                        min={e.airDate}
                        value={library.mine.find((x) => same(x, e.number))?.watchedAt}
                        onClose={() => setChanging(undefined)}
                        onPick={(watchedAt) => redate(e.number, watchedAt)}
                        onForget={() => redate(e.number, null)}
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
                ) : (
                  <div className="detail">
                    <button className="upto" onClick={() => upTo(e.number)}>
                      I watched up to E{e.number}
                    </button>
                  </div>
                )}
              </Unfold>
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
