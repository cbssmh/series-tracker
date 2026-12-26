import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Review } from '../data/types'
import { SeasonReview } from './SeasonReview'
import { stars } from './stars'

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
  return (
    <>
      <button aria-label={label} onClick={() => setOpen(true)}>
        {mine ? <span className="stars-given">{stars(mine.rating)}</span> : <b>{label} ★</b>}
        {theirs && (
          <small>
            {' '}
            {partnerName} <span className="stars-given">{stars(theirs.rating)}</span>
          </small>
        )}
      </button>
      {open &&
        createPortal(
          <div className="sheet-back" onClick={() => setOpen(false)}>
            <div className="sheet" role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
              <div className="sheet-top">
                <button onClick={() => setOpen(false)}>Cancel</button>
                <strong>{label}</strong>
                <span />
              </div>
              <SeasonReview
                title=""
                mine={mine}
                theirs={theirs}
                partnerName={partnerName}
                busy={false}
                onSave={(rating, body) => {
                  setOpen(false)
                  onSave(rating, body)
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
