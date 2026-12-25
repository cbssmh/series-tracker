import { useEffect, useState, type FormEvent } from 'react'
import { airedEpisodes, allAired, utcDate } from '../data/progress'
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
  /** A show already on the list opens its own screen. */
  onListed: (showId: number) => void
}

export function Search({ store, openId, listed, wanted, onAdded, onSaved, onListed }: Props) {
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

  const open = (id: number) =>
    listed.includes(id)
      ? onListed(id)
      : run(async () => setShow(await store.details(id)), 'Could not open that show.')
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
        <h1>{show ? show.name : 'Add a show'}</h1>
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
              const today = utcDate(new Date())
              await onAdded(show, allAired(show, today) && seen.length === airedEpisodes(show, today).length)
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

/** The show screen before the show is on the list: same episodes, nothing checked yet. */
function Picker({ show, busy, onConfirm, later, onLater }: PickerProps) {
  const aired = airedEpisodes(show, utcDate(new Date()))
  const [viewing, setViewing] = useState(aired[0]?.season)
  const [open, setOpen] = useState<number>()
  const season = show.seasons.find((s) => s.number === viewing) ?? show.seasons[0]

  return (
    <>
      <div className="record">
        <Poster show={show} season={season ?? { number: 1, episodes: [] }} />
      </div>
      <div className="actions">
        <button className="watched" disabled={busy} onClick={() => onConfirm([])}>
          Start watching
        </button>
        {later && (
          <button className="outline" disabled={busy} onClick={onLater}>
            {later}
          </button>
        )}
      </div>
      {!season && <p className="empty">No episodes listed yet.</p>}
      {season && (
        <>
          <p className="hint">Already started? Tap the last episode u watched</p>
          <div className="chips" aria-label="Season">
            {show.seasons.map((s) => (
              <button
                key={s.number}
                aria-pressed={s.number === season.number}
                onClick={() => {
                  setViewing(s.number)
                  setOpen(undefined)
                }}
              >
                S{s.number}
              </button>
            ))}
          </div>
          <ul className="episodes">
            {season.episodes.map((e) => {
              const index = aired.findIndex((a) => a.season === season.number && a.episode === e.number)
              return (
                <li key={e.number}>
                  <button
                    className="row"
                    disabled={index < 0}
                    aria-expanded={open === e.number}
                    onClick={() => setOpen(open === e.number ? undefined : e.number)}
                  >
                    <span className="check" />
                    <span className="number">E{e.number}</span>
                    {index < 0 && <small>{e.airDate ?? 'No date yet'}</small>}
                  </button>
                  {open === e.number && (
                    <div className="detail">
                      <button className="watched" disabled={busy} onClick={() => onConfirm(aired.slice(0, index + 1))}>
                        I watched up to E{e.number}
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
