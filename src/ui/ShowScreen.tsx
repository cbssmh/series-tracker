import { useState } from 'react'
import { DateSheet } from './DateSheet'
import { airedEpisodes, allAired, currentSeason, everMine } from '../data/progress'
import { dated, removed, reviewed, setStopped, started, unchecked, wanted } from '../data/optimistic'
import type { Library, Person, Position, Show, Store } from '../data/types'
import { Cast } from './Cast'
import { EpisodeList } from './EpisodeList'
import { useAsked } from './useAsked'
import { ratingsOf } from '../data/ratings'
import { Poster } from './Poster'
import { Sheet } from './Sheet'
import { Recommend, ShowActions } from './ShowActions'
import { RatingButton } from './RatingButton'
import { SeasonDate } from './SeasonDate'
import { Seasons } from './Seasons'
import type { Save } from './useLibrary'
import { WhereToWatch } from './WhereToWatch'
import { BackButton } from './BackButton'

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
  /** The cast is shown in place of my record; kept by Home so coming back finds it. */
  cast?: boolean
  onCast: (cast: boolean) => void
  onPerson: (person: Person) => void
}

export function ShowScreen({ show, library, today, store, startSeason, save, onBack, onRemove, onStart, onAllSeen, cast, onCast, onPerson }: Props) {
  // A show fetched just now brings its averages; one from my list has to ask.
  const asked = useAsked(show.rating === undefined ? () => store.ratings(show.id) : undefined, show.id).value
  const ratings = asked ?? ratingsOf(show)
  const listed = library.shows.some((s) => s.id === show.id)
  const [removing, setRemoving] = useState(false)
  const [number, setNumber] = useState(() => startSeason ?? currentSeason(show, library.mine, today).number)
  const [open, setOpen] = useState<number>()
  // A show I have not started keeps the poster it was picked by, until a season is chosen.
  const [chosen, setChosen] = useState(startSeason !== undefined)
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
  const partnerName = library.partnerName ?? 'Partner'
  const review = (mine: boolean, of: number) =>
    library.reviews.find((r) => r.mine === mine && r.showId === show.id && r.season === of)
  // With one season, the series rating says the same thing.
  const rateSeason = (finished || dropped) && show.seasons.length > 1
  const seasonWatches = library.mine.filter((w) => w.showId === show.id && w.season === season.number)
  const completed = listed && allSeen && allAired(show, today)

  // What has aired and is not ticked yet: what Watched would fill in.
  const unseen = aired.filter(
    (a) => !library.mine.some((w) => w.showId === show.id && w.season === a.season && w.episode === a.episode),
  )
  // Set by the Watched button, with what it takes to put things back.
  const [justWatched, setJustWatched] = useState<{ added: Position[]; listed: boolean; wanted: boolean; dropped: boolean }>()

  // Watched asks when, once, for everything it fills in.
  const [askingAll, setAskingAll] = useState(false)
  const latestAired = show.seasons
    .flatMap((s) => s.episodes.filter((e) => unseen.some((a) => a.season === s.number && a.episode === e.number)))
    .map((e) => e.airDate ?? '')
    .sort()
    .at(-1)

  function watched(watchedAt: string | null) {
    setAskingAll(false)
    setJustWatched({ added: unseen, listed, wanted: !!library.watchlist?.some((s) => s.id === show.id), dropped })
    setOpen(undefined)
    setAsking(undefined)
    save(
      () => store.add(show, unseen, watchedAt),
      (now) => started(now, show, unseen, watchedAt),
    )
  }

  function undoWatched(was: NonNullable<typeof justWatched>) {
    setJustWatched(undefined)
    // A show not on the list before goes altogether; one already there loses only what was filled in.
    save(
      async () => {
        if (!was.listed) {
          await store.remove(show.id)
          if (was.wanted) await store.want(show)
          return
        }
        for (const at of was.added) await store.uncheck(show.id, at)
        if (was.dropped) await store.setDropped(show.id, true)
      },
      (now) => {
        if (!was.listed) return was.wanted ? wanted(removed(now, show.id), show) : removed(now, show.id)
        const back = was.added.reduce((library, at) => unchecked(library, show.id, at), now)
        return was.dropped ? setStopped(back, show.id, true) : back
      },
    )
  }

  // Removing would take these along, so once there are any, the way back is the usual one.
  const added = [...library.reviews, ...library.reactions].some((r) => r.mine && r.showId === show.id)

  function stop(stopped: boolean) {
    save(() => store.setDropped(show.id, stopped), (now) => setStopped(now, show.id, stopped))
  }

  function rate(of: number, rating: number, body: string) {
    save(() => store.review(show.id, of, rating, body), (now) => reviewed(now, show.id, of, rating, body))
  }

  return (
    <main className="screen">
      <header className="nav">
        <h1>{show.name}</h1>
        <BackButton onClick={onBack} />
      </header>
      <div className={cast ? 'record small' : 'record'}>
        <button aria-label={cast ? 'Back to your record' : `Cast of ${show.name}`} onClick={() => onCast(!cast)}>
          <Poster show={show} season={listed || chosen ? season : { ...season, posterUrl: undefined }} />
        </button>
      </div>
      {cast ? (
        <Cast store={store} showId={show.id} onPick={onPerson} />
      ) : (
        <>
      {(ratings.show || series) && (
        <div className="average">
          {ratings.show && (
            <span>
              ★ {ratings.show.toFixed(1)} <small>TMDB</small>
            </span>
          )}
          {series && (
            <RatingButton
              label="Rate series"
              mine={review(true, 0)}
              theirs={review(false, 0)}
              partnerName={partnerName}
              onSave={(rating, body) => rate(0, rating, body)}
            />
          )}
        </div>
      )}
      <ShowActions
        show={show}
        library={library}
        store={store}
        save={save}
        listed={listed}
        completed={completed}
        dropped={dropped}
        onStart={() => onStart([], null)}
        onWatched={unseen.length ? () => setAskingAll(true) : undefined}
        justWatched={
          justWatched && listed
            ? {
                wasListed: justWatched.listed,
                // Taking a show off the list would take ratings and reactions along, so not once there are any.
                undo: (justWatched.listed ? !library.reviews.some((r) => r.mine && r.showId === show.id && r.season === 0) : round === 1 && !added)
                  ? () => undoWatched(justWatched)
                  : undefined,
              }
            : undefined
        }
        onResume={() => stop(false)}
      />
      {askingAll && (
        <DateSheet
          min={latestAired || null}
          onPick={(at) => watched(at)}
          onForget={() => watched(null)}
          onClose={() => setAskingAll(false)}
        />
      )}
      <Seasons
        numbers={show.seasons.map((s) => s.number)}
        chosen={season.number}
        onPick={(n) => {
          setNumber(n)
          setChosen(true)
          setOpen(undefined)
          setAsking(undefined)
        }}
      />
      {(seasonWatches.length > 0 || rateSeason) && (
        <div className="season-line">
          <SeasonDate
            key={season.number}
            watches={seasonWatches}
            airDate={(n) => season.episodes.find((e) => e.number === n)?.airDate ?? null}
            onDate={(list, watchedAt) =>
              save(
                () => store.setDate(show.id, list, watchedAt),
                (now) => list.reduce((next, at) => dated(next, show.id, at, watchedAt), now),
              )
            }
          />
          {rateSeason && (
            <RatingButton
              key={season.number}
              label={`Rate season ${season.number}`}
              mine={review(true, season.number)}
              theirs={review(false, season.number)}
              partnerName={partnerName}
              onSave={(rating, body) => rate(season.number, rating, body)}
            />
          )}
        </div>
      )}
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
        ratings={ratings.episodes}
      />
      <Recommend show={show} library={library} store={store} save={save} />
      {listed && !dropped && !completed && (
        <button className="drop danger" onClick={() => stop(true)}>
          Stop watching this show
        </button>
      )}
      {listed && !justRestarted && (
        <>
      <button className="drop danger" onClick={() => setRemoving(true)}>
        Added by mistake? Remove
      </button>
      {removing && (
        <Sheet label="Remove this show" className="remove" onClose={() => setRemoving(false)}>
          <p>Delete everything you logged for {show.name}? This can’t be undone.</p>
          <button onClick={onRemove}>Delete</button>
          <button onClick={() => setRemoving(false)}>Keep</button>
        </Sheet>
      )}
        </>
      )}
      <WhereToWatch store={store} showId={show.id} season={season.number} />
      <p className="credit">Streaming data: JustWatch</p>
        </>
      )}
    </main>
  )
}
