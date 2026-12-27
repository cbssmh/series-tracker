import type { Show } from '../data/types'
import { Poster } from './Poster'
import { SeasonReview } from './SeasonReview'

type Props = {
  show: Show
  partnerName: string
  onSave: (rating: number, body: string) => void
  onLater: () => void
}

/** Shown right after the last episode, so the rating is not skipped. */
export function Rate({ show, partnerName, onSave, onLater }: Props) {
  return (
    <main className="screen">
      <header className="nav">
        <h1>All watched</h1>
        <button className="top-button" onClick={onLater}>
          Later
        </button>
      </header>
      <div className="record">
        <Poster show={show} season={show.seasons.at(-1)!} />
        <h2>{show.name}</h2>
      </div>
      <SeasonReview title="Rate the series" partnerName={partnerName} busy={false} onSave={onSave} />
    </main>
  )
}
