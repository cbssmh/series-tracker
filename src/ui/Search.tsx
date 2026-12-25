import { useEffect, useState, type FormEvent } from 'react'
import { airedEpisodes, utcDate } from '../data/progress'
import type { Found, Position, Show, Store } from '../data/types'
import { Poster } from './Poster'

type Props = {
  store: Store
  openId?: number
  /** Shows already being watched, and the ones saved for later. */
  listed: number[]
  wanted: number[]
  onAdded: (show: Show, allSeen: boolean) => Promise<void>
  /** After a show was saved for later or taken out again. */
  onSaved: () => Promise<void>
}

export function Search({ store, openId, listed, wanted, onAdded, onSaved }: Props) {
  const [results, setResults] = useState<Found[] | null>(null)
  const [show, setShow] = useState<Show | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(work: () => Promise<void>, failure: string) {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch {
      setError(failure)
    }
    setBusy(false)
  }

  const open = (id: number) => run(async () => setShow(await store.details(id)), 'Could not open that show.')
  useEffect(() => {
    if (openId !== undefined) open(openId)
  }, [openId])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get('query')).trim()
    if (query) run(async () => setResults(await store.search(query)), 'Could not search. Try again.')
  }

  return (
    <main className="screen">
      <header>
        <h1>{show ? 'How far are you?' : 'Add a show'}</h1>
        {show && (
          <button className="back" onClick={() => setShow(null)}>
            ‹ Results
          </button>
        )}
      </header>
      {error && <p role="alert">{error}</p>}
      {show ? (
        <Picker
          show={show}
          busy={busy}
          onConfirm={(seen) =>
            run(async () => {
              await store.add(show, seen)
              const aired = airedEpisodes(show, utcDate(new Date())).length
              await onAdded(show, aired > 0 && seen.length === aired)
            }, 'Could not save. Try again.')
          }
          later={listed.includes(show.id) ? undefined : wanted.includes(show.id) ? 'Remove from watchlist' : 'Watch later'}
          onLater={() =>
            run(async () => {
              await (wanted.includes(show.id) ? store.unwant(show.id) : store.want(show))
              await onSaved()
            }, 'Could not save. Try again.')
          }
        />
      ) : (
        <>
          <form className="find" onSubmit={submit}>
            <input name="query" type="search" placeholder="Show title" aria-label="Show title" enterKeyHint="search" autoFocus />
          </form>
          {busy && <p className="empty">Loading…</p>}
          {results && !results.length && !busy && <p className="empty">No shows found.</p>}
          <ul className="results">
            {results?.map((found) => (
              <li key={found.id}>
                <button
                  disabled={busy}
                  onClick={() => open(found.id)}
                >
                  <Poster
                    show={{ id: found.id, name: found.name, posterUrl: found.posterUrl, seasons: [] }}
                    season={{ number: 1, episodes: [] }}
                  />
                  <span>
                    {found.name} {found.year && <small>{found.year}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="credit">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </main>
  )
}

type PickerProps = {
  show: Show
  busy: boolean
  onConfirm: (seen: Position[]) => void
  later?: string
  onLater: () => void
}

function Picker({ show, busy, onConfirm, later, onLater }: PickerProps) {
  const aired = airedEpisodes(show, utcDate(new Date()))
  const [count, setCount] = useState(0) // how many aired episodes are behind you
  const [viewing, setViewing] = useState(aired[0]?.season)
  const at = count ? aired[count - 1] : null
  const season = show.seasons.find((s) => s.number === viewing) ?? show.seasons[0]

  if (!season) {
    return (
      <div className="picker">
        <p className="empty">No episodes listed yet.</p>
        {later && (
          <button className="drop" disabled={busy} onClick={onLater}>
            {later}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="picker">
      <Poster show={show} season={season} />
      <h2>{show.name}</h2>
      <p className="hint">Tap the last episode u watched</p>
      <div className="chips" aria-label="Season">
        {show.seasons.map((s) => (
          <button
            key={s.number}
            disabled={!aired.some((e) => e.season === s.number)}
            aria-pressed={s.number === season.number}
            onClick={() => setViewing(s.number)}
          >
            S{s.number}
          </button>
        ))}
      </div>
      <div className="numbers" aria-label="Episode">
        {season.episodes.map((e) => {
          const index = aired.findIndex((a) => a.season === season.number && a.episode === e.number)
          return (
            <button
              key={e.number}
              aria-label={`Episode ${e.number}`}
              aria-pressed={index >= 0 && index < count}
              disabled={index < 0}
              // Tapping the chosen one again steps back, down to nothing watched.
              onClick={() => setCount(index + 1 === count ? index : index + 1)}
            >
              {e.number}
            </button>
          )
        })}
      </div>
      <button className="watched" disabled={busy} onClick={() => onConfirm(aired.slice(0, count))}>
        {at ? `I watched up to S${at.season} E${at.episode}` : 'Start from the beginning'}
      </button>
      {later && !count && (
        <button className="drop" disabled={busy} onClick={onLater}>
          {later}
        </button>
      )}
    </div>
  )
}
