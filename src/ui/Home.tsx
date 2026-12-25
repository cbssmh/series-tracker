import { useEffect, useRef, useState } from 'react'
import { utcDate } from '../data/progress'
import type { Library, Position, Store } from '../data/types'
import { Search } from './Search'
import { ShowCard } from './ShowCard'

type Undo = { showId: number; at: Position }

export function Home({ store }: { store: Store }) {
  const [library, setLibrary] = useState<Library | null>(null)
  const [undo, setUndo] = useState<Undo | null>(null)
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const timer = useRef<number>(undefined)

  const reload = () => store.load().then(setLibrary)
  useEffect(() => {
    reload().catch((e) =>
      setError(e?.message === 'not-allowed' ? 'This account is not on the allowed list.' : 'Could not load your shows.'),
    )
    return () => window.clearTimeout(timer.current)
  }, [store])

  if (!library) return <p className="empty">{error || 'Loading…'}</p>
  if (searching) {
    return (
      <Search
        store={store}
        onClose={() => setSearching(false)}
        onAdded={async () => {
          await reload()
          setSearching(false)
        }}
      />
    )
  }

  async function save(work: Promise<void>) {
    try {
      await work
      await reload()
      setError('')
      return true
    } catch {
      setError('Could not save. Try again.')
      return false
    }
  }

  async function check(showId: number, at: Position) {
    if (!(await save(store.check(showId, at)))) return
    setUndo({ showId, at })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setUndo(null), 5000)
  }

  const today = utcDate(new Date())
  return (
    <main>
      <header>
        <h1>Watching</h1>
        <button className="add" onClick={() => setSearching(true)}>
          + Add show
        </button>
      </header>
      {!library.shows.length && <p className="empty">Nothing here yet.</p>}
      <div className="carousel">
        {library.shows.map((show) => (
          <ShowCard
            key={show.id}
            show={show}
            library={library}
            today={today}
            onCheck={(at) => check(show.id, at)}
          />
        ))}
      </div>
      <div className="toast" role="status">
        {error && <span>{error}</span>}
        {undo && (
          <>
            <span>
              Saved S{undo.at.season} E{undo.at.episode}
            </span>
            <button
              onClick={async () => {
                if (await save(store.uncheck(undo.showId, undo.at))) setUndo(null)
              }}
            >
              Undo
            </button>
          </>
        )}
      </div>
    </main>
  )
}
