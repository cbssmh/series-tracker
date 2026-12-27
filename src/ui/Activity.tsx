import type { ReactNode } from 'react'
import { everPartner, timeAgo } from '../data/progress'
import { additions, rows, theirRatings } from '../data/rows'
import type { Library } from '../data/types'
import { Poster } from './Poster'
import { Lock } from './Lock'
import { stars } from './stars'

type Props = { header: ReactNode; library: Library; onProfile: () => void; onShow: (showId: number, season: number) => void }

/** What the other person watched. Their reactions show only for episodes you have seen. */
export function Activity({ header, library, onProfile, onShow }: Props) {
  const name = library.partnerName ?? 'Partner'
  const shows = [...library.shows, ...(library.partnerShows ?? [])]
  const lines = rows(everPartner(library), shows)
  const added = additions(everPartner(library)).map((group) => ({
    ...group,
    shows: group.showIds.flatMap((id) => shows.find((s) => s.id === id) ?? []),
  })).filter((group) => group.shows.length)
  // What was put in with no date sits among what was watched, by when it was put in.
  const feed = [
    ...lines.map((row) => ({ at: Date.parse(row.entries[0].watchedAt), row, group: undefined })),
    ...added.map((group) => ({ at: Date.parse(group.at), row: undefined, group })),
  ].sort((a, b) => b.at - a.at)
  return (
    <main className="screen">
      {header}
      {!lines.length && !added.length && <p className="none">What {name} watches shows up here.</p>}
      <ul className="feed">
        {feed.map(({ row, group }) => {
          if (!row) {
            const [first] = group.shows
            const what = group.shows.length > 1 ? `${group.shows.length} shows` : first.name
            // One show opens it; several open their profile, where they all are.
            const open = group.shows.length > 1 ? onProfile : () => onShow(first.id, first.seasons[0]?.number ?? 1)
            return (
              <li key={`added/${group.at}`}>
                <button className="to-show" aria-label={`Added ${what}`} onClick={open} />
                <Poster show={first} season={first.seasons[0] ?? { number: 1, episodes: [] }} width={185} />
                <span className="what">
                  <span>
                    <button className="who" onClick={onProfile}>
                      {name}
                    </button>{' '}
                    added <strong>{what}</strong>
                  </span>
                  {group.shows.length > 1 && <small className="names">{group.shows.map((s) => s.name).join(', ')}</small>}
                </span>
                <span className="when">{timeAgo(group.at, new Date())}</span>
              </li>
            )
          }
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
                <Poster show={show} season={show.seasons.find((s) => s.number === row.season) ?? show.seasons[0]} width={185} />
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
