import { everPartner, timeAgo } from '../data/progress'
import { rows, theirRatings } from '../data/rows'
import type { Library } from '../data/types'
import { Poster } from './Poster'
import { Lock } from './Lock'
import { stars } from './stars'

type Props = { library: Library; onProfile: () => void; onShow: (showId: number, season: number) => void }

/** What the other person watched. Their reactions show only for episodes you have seen. */
export function Activity({ library, onProfile, onShow }: Props) {
  const name = library.partnerName ?? 'Partner'
  const lines = rows(everPartner(library))
  const shows = [...library.shows, ...(library.partnerShows ?? [])]
  return (
    <main className="screen">
      <header>
        <h1>Activity</h1>
      </header>
      {!lines.length && <p className="none">What {name} watches shows up here.</p>}
      <ul className="feed">
        {lines.map((row) => {
          const here = (k: { showId: number; season: number; episode: number }) =>
            k.showId === row.showId && row.entries.some((e) => e.season === k.season && e.episode === k.episode)
          const emojis = library.reactions.filter((r) => !r.mine && here(r)).map((r) => r.emoji)
          const show = shows.find((s) => s.id === row.showId)
          if (!show) return null
          const given = theirRatings(row, lines, shows, library.reviews)[0]?.rating
          return (
            <li key={`${row.day.getTime()}/${row.showId}/${row.entries[0].round ?? 1}`}>
              {/* The whole line opens the show; only the name leads to their profile. */}
              <button className="to-show" aria-label={`${show.name} ${row.label}`} onClick={() => onShow(row.showId, row.season)} />
                <Poster show={show} season={show.seasons.find((s) => s.number === row.season) ?? show.seasons[0]} />
                <span className="what">
                  <span>
                    <button className="who" onClick={onProfile}>
                      {name}
                    </button>{' '}
                    {row.again ? 'rewatched' : 'watched'} <strong>{show.name}</strong>
                  </span>
                  <small>
                    {row.label} {given ? <span className="stars-given">{stars(given)}</span> : null} {emojis.join('')}
                    {library.locked.some(here) && <Lock name={name} />}
                  </small>
                </span>
                <span className="when">{timeAgo(row.entries[0].watchedAt, new Date())}</span>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
