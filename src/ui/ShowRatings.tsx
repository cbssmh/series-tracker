import { useState } from 'react'
import type { Library } from '../data/types'
import { SeasonReview } from './SeasonReview'
import { stars } from './stars'

type Props = {
  library: Library
  showId: number
  season: number
  /** Whether the whole series can be rated, and whether this season is done. */
  series: boolean
  finished: boolean
  dropped: boolean
  onRate: (season: number, rating: number, body: string) => void
}

export function ShowRatings({ library, showId, season, series, finished, dropped, onRate }: Props) {
  const partnerName = library.partnerName ?? 'Partner'
  const review = (mine: boolean, of = season) =>
    library.reviews.find((r) => r.mine === mine && r.showId === showId && r.season === of)
  // Next to the series rating, the season one stays folded until asked for.
  const [rateSeason, setRateSeason] = useState(false)
  return (
    <>
      {series && (
        <SeasonReview
          key={`all:${review(true, 0)?.rating}:${review(true, 0)?.body}`}
          title="Rate the series"
          mine={review(true, 0)}
          theirs={review(false, 0)}
          partnerName={partnerName}
          busy={false}
          onSave={(rating, body) => onRate(0, rating, body)}
        />
      )}
      {(finished || dropped) && series && !rateSeason && review(false) && (
        <p className="their-season">
          {partnerName} · Season {season} <span>{stars(review(false)!.rating)}</span>
          {review(false)!.body && <small>{review(false)!.body}</small>}
        </p>
      )}
      {(finished || dropped) && series && !rateSeason && (
        <button className="drop" onClick={() => setRateSeason(true)}>
          {review(true) ? `Season ${season} ${stars(review(true)!.rating)}` : `Rate season ${season} ★`}
        </button>
      )}
      {(finished || dropped) && (!series || rateSeason) && (
        <SeasonReview
          key={`${season}:${review(true)?.rating}:${review(true)?.body}`}
          mine={review(true)}
          theirs={review(false)}
          partnerName={partnerName}
          busy={false}
          onSave={(rating, body) => onRate(season, rating, body)}
        />
      )}
    </>
  )
}
