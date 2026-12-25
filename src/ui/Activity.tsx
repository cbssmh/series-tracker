import { timeAgo } from '../data/progress'
import { rows } from '../data/rows'
import type { Library } from '../data/types'

type Props = { library: Library; onOpen: (showId: number, season: number) => void }

/** What the other person watched. Their reactions show only for episodes you have seen. */
export function Activity({ library, onOpen }: Props) {
  const name = library.partnerName ?? 'Partner'
  const lines = rows(library.partner)
  const show = (id: number) =>
    library.shows.find((s) => s.id === id)?.name ?? library.partnerShows?.find((s) => s.id === id)?.name
  return (
    <main className="screen">
      <header>
        <h1>Activity</h1>
      </header>
      {!lines.length && <p className="none">What {name} watches shows up here.</p>}
      <ul className="feed">
        {lines.map((row) => {
          const here = (k: { showId: number; season: number; episode: number }) =>
            k.showId === row.showId && k.season === row.season && row.entries.some((e) => e.episode === k.episode)
          const emojis = library.reactions.filter((r) => !r.mine && here(r)).map((r) => r.emoji)
          const title = show(row.showId)
          if (!title) return null
          return (
            <li key={`${row.day.getTime()}/${row.showId}/${row.season}`}>
              <button onClick={() => onOpen(row.showId, row.season)}>
                <span>
                  {name} watched <strong>{title}</strong> {row.label} {emojis.join('')}
                  {library.locked.some(here) && <span title="Reaction locked">🔒</span>}
                </span>
                <small>{timeAgo(row.entries[0].watchedAt, new Date())}</small>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
