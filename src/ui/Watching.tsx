import type { MutableRefObject } from 'react'
import { airedEpisodes, allAired, currentSeason, homeOrder, nextEpisode, upcomingDate } from '../data/progress'
import { checked, reacted, unchecked } from '../data/optimistic'
import type { Emoji, Library, Position, Show, Store } from '../data/types'
import { Poster } from './Poster'
import { ShowCard } from './ShowCard'
import type { Save } from './useLibrary'

export type Asking = Position & { showId: number }

type Props = {
  library: Library
  store: Store
  save: Save
  today: string
  /** The episode just checked, waiting for a reaction. */
  asking?: Asking
  setAsking: (asking?: Asking) => void
  /** Card order, kept by Home so it survives a look at the other tab. */
  order: MutableRefObject<number[] | null>
  tapped: MutableRefObject<number>
  openShow: (id: number, season?: number) => void
  onAdd: () => void
  /** The last episode of all was just checked. */
  onAllSeen: (showId: number) => void
}

export function Watching({ library, store, save, today, asking, setAsking, order, tapped, openShow, onAdd, onAllSeen }: Props) {
  const theirList = library.partnerShows?.filter((s) => !library.partnerDropped?.includes(s.id)) ?? []
  const hasNext = (s: Show) => nextEpisode(s, library.mine, today) !== null
  order.current ??= homeOrder(library.shows.filter(hasNext), library.mine, library.since ?? {}, today)
  const place = (id: number) => order.current!.indexOf(id) // a show not in the list yet goes first
  // A card finished just now stays until Home is left, so Undo and the reaction stay in reach.
  const stays = (s: Show) => hasNext(s) || order.current!.includes(s.id)
  const watching = library.shows
    .filter((s) => !library.dropped.includes(s.id) && stays(s))
    .sort((a, b) => place(a.id) - place(b.id))
  const caughtUp = library.shows.filter((s) => !library.dropped.includes(s.id) && !stays(s))
  // Only the ones with more to come; finished shows are on the profile.
  const coming = caughtUp.filter(
    (s) =>
      upcomingDate(s, library.mine, today) ||
      !s.seasons.every((n) =>
        n.episodes.every((e) => library.mine.some((w) => w.showId === s.id && w.season === n.number && w.episode === e.number)),
      ),
  )
  const stopped = library.shows.filter(
    (s) =>
      library.dropped.includes(s.id) &&
      // Watched to the end counts as finished, whatever was tapped before.
      !s.seasons.every((n) =>
        n.episodes.every((e) => library.mine.some((w) => w.showId === s.id && w.season === n.number && w.episode === e.number)),
      ),
  )
  const due = (s: Show) => {
    const date = upcomingDate(s, library.mine, today)
    return date ? `${new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''
  }
  return (
        <>
      {!watching.length && !!caughtUp.length && <p className="empty">All caught up</p>}
      {!watching.length && !caughtUp.length && (
        <section className="start">
          <h2>What are you watching?</h2>
          <button className="watched" onClick={onAdd}>
            + Add show
          </button>
          {!!theirList.length && (
            <>
              <h3>{library.partnerName} is watching</h3>
              <ul className="results">
                {theirList.map((s) => (
                  <li key={s.id}>
                    <button onClick={() => openShow(s.id)}>
                      <Poster show={s} season={s.seasons[0]} width={342} />
                      <span>{s.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      <div className="carousel">
        {watching.map((show, i) => (
          <ShowCard
            key={show.id}
            first={i === 0}
            show={show}
            library={library}
            today={today}
            onOpen={(season) => openShow(show.id, season)}
            // Only while the check it asks about is still there: one that could not be saved goes away again.
            asking={
              asking?.showId === show.id &&
              library.mine.some((w) => w.showId === show.id && w.season === asking.season && w.episode === asking.episode)
                ? asking
                : undefined
            }
            onReact={(at: Position, emoji: Emoji) => {
              setAsking(undefined)
              save(() => store.react(show.id, at, emoji), (now) => reacted(now, show.id, at, emoji))
            }}
            onCheck={(at) => {
              // The button changes at once, so a double tap would check two episodes.
              if (Date.now() - tapped.current < 600) return
              tapped.current = Date.now()
              setAsking({ showId: show.id, ...at })
              // The last episode of all: go straight to the rating.
              const done = airedEpisodes(show, today).every(
                (e) =>
                  (e.season === at.season && e.episode === at.episode) ||
                  library.mine.some((w) => w.showId === show.id && w.season === e.season && w.episode === e.episode),
              )
              if (done && allAired(show, today) && !library.reviews.some((r) => r.mine && r.showId === show.id && r.season === 0)) {
                onAllSeen(show.id)
              }
              save(
                () => store.check(show.id, at),
                (now) => checked(now, show.id, [at], new Date().toISOString()),
              )
            }}
            onUndo={(at) => {
              setAsking(undefined)
              save(() => store.uncheck(show.id, at), (now) => unchecked(now, show.id, at))
            }}
          />
        ))}
      </div>
      {coming.length > 0 && (
        <section className="caught">
          <h3>Coming up</h3>
          <ul className="row-of">
            {coming.map((s) => (
              <li key={s.id}>
                <button aria-label={s.name} onClick={() => openShow(s.id)}>
                  <Poster show={s} season={currentSeason(s, library.mine, today)} width={342} />
                  <small>{due(s)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {stopped.length > 0 && (
        <p className="stopped">
          Stopped:{' '}
          {stopped.map((s) => (
            <button key={s.id} onClick={() => openShow(s.id)}>
              {s.name}
            </button>
          ))}
        </p>
      )}
        </>
  )
}
