import type { Show } from '../data/types'
import { Poster } from './Poster'
import { SeasonReview } from './SeasonReview'
import { Sheet } from './Sheet'

type Props = {
  show: Show
  partnerName: string
  onSave: (rating: number, body: string) => void
  onLater: () => void
}

/** Shown right after the last episode, so the rating is not skipped. */
export function Rate({ show, partnerName, onSave, onLater }: Props) {
  return (
    <Sheet label="All watched" className="tall" onClose={onLater}>
      <div className="sheet-top">
        <span />
        <strong>All watched</strong>
        <button className="confirm" onClick={onLater}>
          Later
        </button>
      </div>
      <div className="record">
        <Poster show={show} season={show.seasons.at(-1)!} />
        <h2>{show.name}</h2>
      </div>
      <SeasonReview title="Rate the series" partnerName={partnerName} busy={false} onSave={onSave} />
    </Sheet>
  )
}
