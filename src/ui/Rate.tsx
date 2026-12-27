import { useState } from 'react'
import type { Review, Show } from '../data/types'
import { Poster } from './Poster'
import { SeasonReview } from './SeasonReview'
import { Sheet } from './Sheet'

type Props = {
  show: Show
  partnerName: string
  /** What the stars have saved so far. */
  mine?: Review
  onSave: (rating: number, body: string, stay?: boolean) => void
  onLater: () => void
}

/** Shown right after the last episode, so the rating is not skipped. */
export function Rate({ show, partnerName, mine, onSave, onLater }: Props) {
  // Once the stars have saved, nothing is being put off any more.
  const [saved, setSaved] = useState(false)
  return (
    <Sheet label="All watched" className="tall" onClose={onLater}>
      <div className="sheet-top">
        <span />
        <strong>All watched</strong>
        <button className="confirm" onClick={onLater}>
          {saved ? 'Done' : 'Later'}
        </button>
      </div>
      <div className="record">
        <Poster show={show} season={show.seasons.at(-1)!} />
        <h2>{show.name}</h2>
      </div>
      <SeasonReview title="Rate the series" mine={mine} partnerName={partnerName} busy={false}
        onSave={(rating, body, stay) => {
          setSaved(!!stay)
          onSave(rating, body, stay)
        }}
      />
    </Sheet>
  )
}
