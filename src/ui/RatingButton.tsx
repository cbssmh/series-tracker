import { useState } from 'react'
import type { Review } from '../data/types'
import { SeasonReview } from './SeasonReview'
import { stars } from './stars'
import { Sheet } from './Sheet'

type Props = {
  /** "Rate series" or "Rate season 2". */
  label: string
  mine?: Review
  theirs?: Review
  partnerName: string
  onSave: (rating: number, body: string) => void
}

/** A rating in one line; tapping it brings up the same kind of sheet as a date does. */
export function RatingButton({ label, mine, theirs, partnerName, onSave }: Props) {
  const [open, setOpen] = useState(false)
  // Once the stars have saved, there is nothing left to cancel.
  const [saved, setSaved] = useState(false)
  return (
    <>
      <button
        aria-label={label}
        onClick={() => {
          setSaved(false)
          setOpen(true)
        }}
      >
        {mine ? <span className="stars-given">{stars(mine.rating)}</span> : <b>{label} ★</b>}
        {theirs && (
          <small>
            {' '}
            {partnerName} <span className="stars-given">{stars(theirs.rating)}</span>
          </small>
        )}
      </button>
      {open &&
        <Sheet label={label} onClose={() => setOpen(false)}>
          <div className="sheet-top">
            <button onClick={() => setOpen(false)}>{saved ? 'Done' : 'Cancel'}</button>
            <strong>{label}</strong>
            <span />
          </div>
          <SeasonReview
            title=""
            mine={mine}
            theirs={theirs}
            partnerName={partnerName}
            busy={false}
            onSave={(rating, body, stay) => {
              if (!stay) setOpen(false)
              setSaved(!!stay)
              onSave(rating, body)
            }}
          />
        </Sheet>
      }
    </>
  )
}
