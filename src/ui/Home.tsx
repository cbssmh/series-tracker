import { useEffect, useRef, useState, type ReactNode } from 'react'
import { utcDate } from '../data/progress'
import type { Library, Store } from '../data/types'
import { Search } from './Search'
import { ShowCard } from './ShowCard'
import { Poster } from './Poster'
import { Welcome } from './Welcome'

export function Home({ store }: { store: Store }) {
  const [library, setLibrary] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const [openId, setOpenId] = useState<number>()
  const go = (search: boolean, id?: number) => {
    setOpenId(id)
    setSearching(search)
  }
  const [busy, setBusy] = useState(false)

  const latest = useRef(0)
  const reload = () => {
    const turn = ++latest.current
    // A slower, older answer must not overwrite a newer one.
    return store.load().then((next) => {
      if (turn === latest.current) setLibrary(next)
    })
  }
  const refreshing = useRef(false)
  // Runs behind the screen; a failure just leaves what is already shown.
  async function refresh() {
    if (refreshing.current) return
    refreshing.current = true
    try {
      if (await store.refresh()) await reload()
    } catch {
      /* try again next time */
    }
    refreshing.current = false
  }
  useEffect(() => {
    reload()
      .then(refresh)
      .catch((e) =>
        setError(e?.message === 'not-allowed' ? 'This account is not on the allowed list.' : 'Could not load your shows.'),
      )
    // A home-screen app stays open for days, so catch up whenever it comes back.
    const resume = () => {
      if (document.visibilityState === 'visible') reload().then(refresh).catch(() => {})
    }
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [store])

  if (!library) return <p className="empty">{error || 'Loading…'}</p>
  const tabs = (
    <nav className="tabs">
      <button aria-current={!searching && 'page'} onClick={() => go(false)}>
        Home
      </button>
      <button aria-current={searching && 'page'} onClick={() => go(true)}>
        + Add show
      </button>
    </nav>
  )
  const withTabs = (screen: ReactNode) => (
    <>
      {screen}
      {tabs}
      {library.greeting && <Welcome note={library.greeting} />}
    </>
  )

  if (searching) {
    return withTabs(
      <Search
        key={openId ?? 'search'}
        store={store}
        openId={openId}
        onAdded={async () => {
          await reload()
          go(false)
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
      {!library.shows.length && (
        <section className="start">
          <h2>What are u watching?</h2>
          <button className="watched" onClick={() => go(true)}>
            + Add show
          </button>
          {!!library.partnerShows?.length && (
            <>
              <h3>{library.partnerName} is watching</h3>
              <ul className="results">
                {library.partnerShows.map((s) => (
                  <li key={s.id}>
                    <button onClick={() => go(true, s.id)}>
                      <Poster show={{ ...s, seasons: [] }} season={{ number: 1, episodes: [] }} />
                      <span>{s.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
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
      {library.greeting && library.myName && (
        <p className="dedication">dedicated to {library.myName.toLowerCase()}</p>
      )}
    </main>,
  )
}
