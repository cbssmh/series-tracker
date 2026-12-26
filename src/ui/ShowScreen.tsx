import { useState } from 'react'
import { DateSheet } from './DateSheet'
import { airedEpisodes, allAired, currentSeason, everMine } from '../data/progress'
import { removed, reviewed, roundSet, setStopped, started, wanted } from '../data/optimistic'
import type { Library, Position, Show, Store } from '../data/types'
import { EpisodeList } from './EpisodeList'
import { Poster } from './Poster'
import { ShowActions } from './ShowActions'
import { ShowRatings } from './ShowRatings'
import type { Save } from './useLibrary'
import { WhereToWatch } from './WhereToWatch'

type Props = {
  show: Show
  library: Library
  today: string
  store: Store
  startSeason?: number
  save: Save
  onBack: () => void
  onRemove: () => void
  /** Puts a show that is not on my list onto it. */
  onStart: (seen: Position[], watchedAt: string | null) => void
  /** The last aired episode was just checked. */
  onAllSeen: () => void
}

export function ShowScreen({ show, library, today, store, startSeason, save, onBack, onRemove, onStart, onAllSeen }: Props) {
  const listed = library.shows.some((s) => s.id === show.id)
  const [removing, setRemoving] = useState(false)
  const [number, setNumber] = useState(() => startSeason ?? currentSeason(show, library.mine, today).number)
  const [open, setOpen] = useState<number>()
  const season = show.seasons.find((s) => s.number === number) ?? show.seasons[0] ?? { number: 1, episodes: [] }
  const dropped = library.dropped.includes(show.id)
  // Ratings stay in reach while watching again: any viewing counts for them.
  const ever = everMine(library)
  const finished = season.episodes.length > 0 && season.episodes.every((e) => ever.some((w) => w.showId === show.id && w.season === season.number && w.episode === e.number))
  const round = library.rounds?.[show.id] ?? 1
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
  // The episode tapped as the last one watched, while its date is still being asked.
  const [asking, setAsking] = useState<number>()
  const completed = listed && allSeen && allAired(show, today)

  // Set by the Watched button, to take it back; remembers whether the show was saved for later.
  const [justWatched, setJustWatched] = useState<{ wanted: boolean }>()

  // Watched asks when, once, for everything that has aired.
  const [askingAll, setAskingAll] = useState(false)
  const latestAired = show.seasons
    .flatMap((s) => s.episodes.filter((e) => aired.some((a) => a.season === s.number && a.episode === e.number)))
    .map((e) => e.airDate ?? '')
    .sort()
    .at(-1)

  function watched(watchedAt: string | null) {
    setAskingAll(false)
    setJustWatched({ wanted: !!library.watchlist?.some((s) => s.id === show.id) })
    setOpen(undefined)
    setAsking(undefined)
    save(
      () => store.add(show, aired, watchedAt),
      (now) => started(now, show, aired, watchedAt),
    )
  }

  function undoWatched(back: boolean) {
    setJustWatched(undefined)
    save(
      async () => {
        await store.remove(show.id)
        if (back) await store.want(show)
      },
      (now) => (back ? wanted(removed(now, show.id), show) : removed(now, show.id)),
    )
  }

  // Removing would take these along, so once there are any, the way back is the usual one.
  const added = [...library.reviews, ...library.reactions].some((r) => r.mine && r.showId === show.id)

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
      <ShowActions
        show={show}
        library={library}
        store={store}
        save={save}
        listed={listed}
        completed={completed}
        dropped={dropped}
        round={round}
        justRestarted={justRestarted}
        onStart={() => onStart([], null)}
        onWatched={aired.length ? () => setAskingAll(true) : undefined}
        justWatched={
          justWatched && listed
            ? { undo: round === 1 && !added ? () => undoWatched(justWatched.wanted) : undefined }
            : undefined
        }
        onResume={() => stop(false)}
        toRound={toRound}
      />
      {askingAll && (
        <DateSheet
          min={latestAired || null}
          onPick={(at) => watched(at)}
          onForget={() => watched(null)}
          onClose={() => setAskingAll(false)}
        />
      )}
      <WhereToWatch store={store} showId={show.id} season={season.number} />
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
      <EpisodeList
        show={show}
        season={season}
        library={library}
        today={today}
        store={store}
        save={save}
        listed={listed}
        aired={aired}
        open={open}
        setOpen={setOpen}
        asking={asking}
        setAsking={setAsking}
        onStart={onStart}
        onAllSeen={onAllSeen}
      />
      <ShowRatings
        library={library}
        showId={show.id}
        season={season.number}
        series={series}
        finished={finished}
        dropped={dropped}
        onRate={rate}
      />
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
