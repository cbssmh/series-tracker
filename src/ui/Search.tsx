import { useState, type FormEvent } from 'react'
import type { Found, Store } from '../data/types'
import { Poster } from './Poster'

type Props = {
  store: Store
  /** Kept by Home, so coming back from a show finds the list as it was. */
  results: Found[] | null
  onResults: (results: Found[]) => void
  onPick: (showId: number) => void
}

export function Search({ store, results, onResults, onPick }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get('query')).trim()
    if (!query) return
    setBusy(true)
    setError('')
    try {
      onResults(await store.search(query))
    } catch {
      setError('Could not search. Try again.')
    }
    setBusy(false)
  }

  return (
    <main className="screen">
      <header>
        <h1>Add a show</h1>
      </header>
      {error && <p role="alert">{error}</p>}
      <form className="find" onSubmit={submit}>
        <input name="query" type="search" placeholder="Show title" aria-label="Show title" enterKeyHint="search" autoFocus={!results} />
      </form>
      {busy && <p className="empty">Loading…</p>}
      {results && !results.length && !busy && <p className="empty">No shows found.</p>}
      <ul className="results">
        {results?.map((found) => (
          <li key={found.id}>
            <button onClick={() => onPick(found.id)}>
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
      <p className="credit">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </main>
  )
}
