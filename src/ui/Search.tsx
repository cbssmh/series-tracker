import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Found, Store } from '../data/types'
import { Poster } from './Poster'
import { Dots } from './Dots'

/** A pause this long in the typing starts a search. */
const PAUSE = 300

type Props = {
  store: Store
  /** Kept by Home, so coming back from a show finds the list as it was. */
  results: Found[] | null
  onResults: (results: Found[] | null) => void
  onPick: (showId: number) => void
}

export function Search({ store, results, onResults, onPick }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Only the answer to the newest words counts; an earlier one may arrive later.
  const latest = useRef(0)
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      latest.current++
    },
    [],
  )

  async function search(query: string) {
    const turn = ++latest.current
    setBusy(true)
    setError('')
    try {
      const found = await store.search(query)
      if (turn !== latest.current) return
      onResults(found)
    } catch {
      if (turn !== latest.current) return
      setError('Could not search. Try again.')
    }
    setBusy(false)
  }

  function type(text: string) {
    clearTimeout(timer.current)
    const query = text.trim()
    if (!query) {
      latest.current++
      setBusy(false)
      setError('')
      onResults(null)
      return
    }
    timer.current = setTimeout(() => search(query), PAUSE)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get('query')).trim()
    if (!query) return
    clearTimeout(timer.current)
    search(query)
  }

  return (
    <main className="screen">
      <header>
        <h1>Add a show</h1>
      </header>
      {error && <p role="alert">{error}</p>}
      <form className="find" onSubmit={submit}>
        <input name="query" type="search" placeholder="Show title" aria-label="Show title" enterKeyHint="search" autoFocus={!results} onChange={(e) => type(e.target.value)} />
      </form>
      {busy && <Dots />}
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
    </main>
  )
}
