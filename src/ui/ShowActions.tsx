import { recommended, unwanted, wanted as wantedShow } from '../data/optimistic'
import { everPartner } from '../data/progress'
import type { Library, Show, Store } from '../data/types'
import type { Save } from './useLibrary'

type Props = {
  show: Show
  library: Library
  store: Store
  save: Save
  listed: boolean
  completed: boolean
  dropped: boolean
  round: number
  justRestarted: boolean
  onStart: () => void
  /** Seen before: everything aired goes in with no date. Absent when nothing has aired. */
  onWatched?: () => void
  /** Takes back a Watched just tapped. */
  onUndoWatched?: () => void
  onResume: () => void
  toRound: (round: number) => void
}

/** The buttons under the poster: what can be done with this show right now. */
export function ShowActions({
  show, library, store, save, listed, completed, dropped, round, justRestarted, onStart, onWatched, onUndoWatched, onResume, toRound,
}: Props) {
  const wanted = !!library.watchlist?.some((s) => s.id === show.id)
  // Nothing to send if they already have it in any way.
  const theyHave =
    library.partnerSince?.[show.id] !== undefined ||
    everPartner(library).some((w) => w.showId === show.id) ||
    !!library.partnerWatchlist?.some((s) => s.id === show.id)
  const sent = !!library.sent?.includes(show.id)
  return (
      <div className="actions">
        {!listed && (
          <button className="watched" onClick={onStart}>
            Start watching
          </button>
        )}
        {!listed && onWatched && (
          <button className="outline" onClick={onWatched}>
            Watched
          </button>
        )}
        {dropped && !completed && (
          <button className="watched" onClick={onResume}>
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
        {onUndoWatched && (
          <button className="outline" onClick={onUndoWatched}>
            Not watched? Undo
          </button>
        )}
        {justRestarted && (
          // Up here, where the tap that started it was.
          <button className="outline" onClick={() => toRound(round - 1)}>
            Not watching again? Undo
          </button>
        )}
      </div>
  )
}
