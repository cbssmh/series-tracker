import { useState } from 'react'
import type { Review } from '../data/types'

import { stars } from './stars'

type Props = {
  title?: string
  mine?: Review
  theirs?: Review
  partnerName: string
  busy: boolean
  onSave: (rating: number, body: string) => void
}

export function SeasonReview({ title = 'Your season rating', mine, theirs, partnerName, busy, onSave }: Props) {
  const [rating, setRating] = useState(mine?.rating ?? 0)
  const [body, setBody] = useState(mine?.body ?? '')
  // Words are optional, so their box stays folded until asked for.
  const [writing, setWriting] = useState(!!mine?.body)
  const changed = rating !== (mine?.rating ?? 0) || body !== (mine?.body ?? '')
  // Tapping the chosen score again takes it off; saved like that, the rating is gone.
  const pick = (n: number) => setRating(n === rating ? 0 : n)
  return (
    <section className="review">
      {title && <h3>{title}</h3>}
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="star" data-fill={rating >= n ? 'full' : rating >= n - 0.5 ? 'half' : 'none'}>
            ★
            <button aria-label={`${n - 0.5} stars`} onClick={() => pick(n - 0.5)} />
            <button aria-label={`${n} stars`} onClick={() => pick(n)} />
          </span>
        ))}
      </div>
      {writing ? (
        <textarea
          aria-label="Your thoughts"
          placeholder="A few words (optional)"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      ) : (
        <button className="note" onClick={() => setWriting(true)}>
          Add a note
        </button>
      )}
      <button className="watched" disabled={busy || !changed || (!rating && !mine)} onClick={() => onSave(rating, body.trim())}>
        {mine && !changed ? 'Saved' : 'Save'}
      </button>
      {theirs && (
        <div className="theirs">
          <h3>{partnerName}</h3>
          <p className="given">{stars(theirs.rating)}</p>
          {theirs.body && <p>{theirs.body}</p>}
        </div>
      )}
    </section>
  )
}
