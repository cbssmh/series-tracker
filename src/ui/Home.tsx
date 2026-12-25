import { useEffect, useState, type ReactNode } from 'react'
import { utcDate } from '../data/progress'
import type { Library, Store } from '../data/types'
import { Search } from './Search'
import { ShowCard } from './ShowCard'

export function Home({ store }: { store: Store }) {
  const [library, setLibrary] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const [busy, setBusy] = useState(false)

  const reload = () => store.load().then(setLibrary)
  useEffect(() => {
    reload().catch((e) =>
      setError(e?.message === 'not-allowed' ? 'This account is not on the allowed list.' : 'Could not load your shows.'),
    )
  }, [store])

  if (!library) return <p className="empty">{error || 'Loading…'}</p>
  const tabs = (
    <nav className="tabs">
      <button aria-current={!searching && 'page'} onClick={() => setSearching(false)}>
        Home
      </button>
      <button aria-current={searching && 'page'} onClick={() => setSearching(true)}>
        + Add show
      </button>
    </nav>
  )
  const withTabs = (screen: ReactNode) => (
    <>
      {screen}
      {tabs}
    </>
  )

  if (searching) {
    return withTabs(
      <Search
        store={store}
        onAdded={async () => {
          await reload()
          setSearching(false)
        }}
      />,
    )
  }

  async function save(work: () => Promise<void>) {
    setBusy(true)
    try {
      await work()
      await reload()
      setError('')
    } catch {
      setError('Could not save. Try again.')
    }
    setBusy(false)
  }

  const today = utcDate(new Date())
  return withTabs(
    <main>
      <header>
        <h1>Watching</h1>
      </header>
      {!library.shows.length && <p className="empty">Nothing here yet.</p>}
      <div className="carousel">
        {library.shows.map((show) => (
          <ShowCard
            key={show.id}
            show={show}
            library={library}
            today={today}
            busy={busy}
            onCheck={(at) => save(() => store.check(show.id, at))}
            onUndo={(at) => save(() => store.uncheck(show.id, at))}
          />
        ))}
      </div>
      <div className="toast" role="status">
        {error && <span>{error}</span>}
      </div>
    </main>,
  )
}
