import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Wheel } from './DateSheet'

const COUNTS = Array.from({ length: 200 }, (_, i) => i + 1)

type Props = { year: number; value?: number; onSave: (seasons: number | null) => void; onClose: () => void }

/** How many seasons to finish this year: the date sheet with one wheel. */
export function GoalSheet({ year, value, onSave, onClose }: Props) {
  const [index, setIndex] = useState((value ?? 12) - 1)
  const title = `${year} goal`
  return createPortal(
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-top">
          <button onClick={onClose}>Cancel</button>
          <strong>{title}</strong>
          <button className="confirm" onClick={() => onSave(COUNTS[index])}>
            Save
          </button>
        </div>
        <div className="wheels">
          <Wheel label="Seasons" items={COUNTS} index={index} onIndex={setIndex} />
        </div>
        <p className="sheet-note">
          {COUNTS[index]} {COUNTS[index] === 1 ? 'season' : 'seasons'}
        </p>
        {value !== undefined && (
          <button className="forget" onClick={() => onSave(null)}>
            Remove goal
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}
