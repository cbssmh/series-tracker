import type { Show } from '../data/types'
import { Poster } from './Poster'
import { Sheet } from './Sheet'

type Props = { from: string; show: Show; onWant: () => void; onPass: () => void }

/** A show the other person sent, asked about once. Closing it any way but keeping it is a no. */
export function SentSheet({ from, show, onWant, onPass }: Props) {
  const label = `${from} sent you a show`
  return (
    <Sheet label={label} className="sent-show" onClose={onPass}>
      <div className="sheet-top">
        <strong>{label}</strong>
      </div>
      <Poster show={show} season={{ number: 1, episodes: [] }} />
      <p>{show.name}</p>
      <button className="watched" onClick={onWant}>
        Watch later
      </button>
      <button className="forget" onClick={onPass}>
        No thanks
      </button>
    </Sheet>
  )
}
