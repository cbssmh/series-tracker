import { useRef, useState, type PointerEvent } from 'react'
import type { Review } from '../data/types'

import { stars } from './stars'

type Props = {
  title?: string
  mine?: Review
  theirs?: Review
  partnerName: string
  busy: boolean
  /** `stay` when the stars saved it themselves, so whatever holds this stays open for a note. */
  onSave: (rating: number, body: string, stay?: boolean) => void
}

/** The score under a finger: each star's left half is a half, and left of the first is none. */
const scoreAt = (row: HTMLElement, x: number) =>
  [...row.children].reduce((score, star, i) => {
    const { left, width } = star.getBoundingClientRect()
    return x >= left + width / 2 ? i + 1 : x >= left ? i + 0.5 : score
  }, 0)

export function SeasonReview({ title = 'Your season rating', mine, theirs, partnerName, busy, onSave }: Props) {
  const [rating, setRating] = useState(mine?.rating ?? 0)
  const [body, setBody] = useState(mine?.body ?? '')
  // Words are optional, so their box stays folded until asked for.
  const [writing, setWriting] = useState(!!mine?.body)
  const changed = rating !== (mine?.rating ?? 0) || body !== (mine?.body ?? '')
  // Stars save as soon as they are chosen. Taking a rating off would take a saved note with it,
  // so that one waits for Save.
  function commit(n: number) {
    setRating(n)
    if (n === (mine?.rating ?? 0) || (!n && mine?.body)) return
    onSave(n, body.trim(), true)
  }
  // Tapping the chosen score again takes it off.
  const pick = (n: number) => commit(n === rating ? 0 : n)

  // Dragging along the row moves the score, and lifting the finger settles it.
  const drag = useRef<{ x: number; moved: boolean }>(undefined)
  const dragged = useRef(false)
  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, moved: false }
    dragged.current = false
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || (!d.moved && Math.abs(e.clientX - d.x) < 8)) return
    if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId)
    d.moved = true
    setRating(scoreAt(e.currentTarget, e.clientX))
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.moved) {
      dragged.current = true
      commit(scoreAt(e.currentTarget, e.clientX))
    }
    drag.current = undefined
  }
  const cancel = () => {
    if (drag.current?.moved) setRating(mine?.rating ?? 0)
    drag.current = undefined
  }
  return (
    <section className="review">
      {title && <h3>{title}</h3>}
      <div
        className="stars"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        // The click a drag ends with is not a tap on a star.
        onClickCapture={(e) => dragged.current && e.stopPropagation()}
      >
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
