import type { Found } from '../data/types'
import { Poster } from './Poster'

/** Posters to open, in rows of four: one scrolling row, or all of them. */
export function PosterList({ shows, every, onPick }: { shows: Found[]; every?: boolean; onPick: (show: Found) => void }) {
  return (
    <ul className={every ? 'row-of every' : 'row-of'}>
      {shows.map((s) => (
        <li key={s.id}>
          <button aria-label={s.name} onClick={() => onPick(s)}>
            <Poster show={{ id: s.id, name: s.name, posterUrl: s.posterUrl, seasons: [] }} season={{ number: 1, episodes: [] }} width={342} />
          </button>
        </li>
      ))}
    </ul>
  )
}
