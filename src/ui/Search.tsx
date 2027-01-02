import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Found, Store } from '../data/types'
import { Poster } from './Poster'
import { Dots } from './Dots'
import { Kiki } from './Kiki'
import { PosterList } from './PosterList'
import { useAsked } from './useAsked'

/** A pause this long in the typing starts a search. */
const PAUSE = 300

type Props = {
  store: Store
  /** Kept by Home, so coming back from a show finds the list as it was. */
  results: Found[] | null
  onResults: (results: Found[] | null) => void
  onPick: (show: Found) => void
  /** Shows to draw suggestions from, and ones already on a list, which are not suggested. */
  liked: number[]
  listed: Set<number>
}

export function Search({ store, results, onResults, onPick, liked, listed }: Props) {
  // Extra to searching: if it cannot be had, the screen is just the search box.
  const asked = useAsked(() => store.discover(liked), liked.join())
  const discovery = asked.value
  const rows = [
    { title: 'For you', shows: discovery?.forYou.filter((s) => !listed.has(s.id)).slice(0, 12) ?? [] },
    { title: 'Popular', shows: discovery?.popular.filter((s) => !listed.has(s.id)).slice(0, 12) ?? [] },
  ]
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Suggestions make way as soon as something is typed.
  const [typed, setTyped] = useState(false)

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
    setTyped(!!query)
    if (!query) {
      latest.current++
      setBusy(false)
      setError('')
      onResults(null)
      return
    }
    // Waiting starts with the typing, not after the pause, so the screen is never just empty.
    // An answer still on its way is for older words, and must not end the wait.
    latest.current++
    setBusy(true)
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
      <header className="root">
        <h1>Add a show</h1>
      </header>
      {error && <p role="alert">{error}</p>}
      <form className="find" onSubmit={submit}>
        <input name="query" type="search" placeholder="Show title" aria-label="Show title" enterKeyHint="search" onChange={(e) => type(e.target.value)} />
      </form>
      {(busy || (!results && !typed && !discovery && !asked.failed)) && <Dots />}
      {!results &&
        !typed &&
        !busy &&
        rows.map(
          (row) =>
            !!row.shows.length && (
              <section key={row.title} className="suggested">
                <header>
                  <h1>{row.title}</h1>
                </header>
                <PosterList shows={row.shows} onPick={onPick} />
              </section>
            ),
        )}
      {!results && !typed && !busy && rows.some((row) => row.shows.length) && <Kiki />}
      {results && !results.length && !busy && <p className="empty">No shows found.</p>}
      <ul className="results">
        {results?.map((found) => (
          <li key={found.id}>
            <button onClick={() => onPick(found)}>
              <Poster
                show={{ id: found.id, name: found.name, posterUrl: found.posterUrl, seasons: [] }}
                season={{ number: 1, episodes: [] }}
                width={342}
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
