import { useEffect, useRef, useState, type ReactNode } from 'react'
import { utcDate, homeOrder } from '../data/progress'
import type { Emoji, Library, Position, Store } from '../data/types'
import { Search } from './Search'
import { My } from './My'
import { Settings } from './Settings'
import { ShowCard } from './ShowCard'
import { ShowScreen } from './ShowScreen'
import { Poster } from './Poster'
import { Welcome } from './Welcome'

export function Home({ store, onSignOut }: { store: Store; onSignOut?: () => void }) {
  const [library, setLibrary] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const [openId, setOpenId] = useState<number>()
  const [my, setMy] = useState(false)
  const [settings, setSettings] = useState(false)
  const [viewing, setViewing] = useState<{ id: number; season?: number }>()
  const [asking, setAsking] = useState<Position & { showId: number }>()
  // Fixed while Home is showing, so a card never moves away under the thumb that just tapped it.
  const order = useRef<number[] | null>(null)
  const go = (search: boolean, id?: number) => {
    setMy(false)
    setSettings(false)
    setViewing(undefined)
    setAsking(undefined)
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

  if (!library) {
    return (
      <>
        <p className="empty">{error || 'Loading…'}</p>
        {error && onSignOut && (
          <button className="signout" onClick={onSignOut}>
            Sign out
          </button>
        )}
      </>
    )
  }
  const tabs = (
    <nav className="tabs">
      <button aria-current={!searching && !my && !settings && 'page'} onClick={() => go(false)}>
        Home
      </button>
      <button
        aria-current={my && 'page'}
        onClick={() => {
          go(false)
          setMy(true)
        }}
      >
        My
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

  if (searching || settings || my || library.shows.some((s) => s.id === viewing?.id)) order.current = null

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
  const viewed = library.shows.find((s) => s.id === viewing?.id)
  if (viewed) {
    return withTabs(
      <>
        <ShowScreen
          key={viewed.id}
          show={viewed}
          library={library}
          today={today}
          busy={busy}
          store={store}
          startSeason={viewing?.season}
          save={save}
          onRemove={() =>
            save(async () => {
              await store.remove(viewed.id)
              setViewing(undefined)
              setAsking(undefined)
            })
          }
          onBack={() => {
            setViewing(undefined)
            setAsking(undefined)
          }}
        />
        <div className="toast" role="status">
          {error && <span>{error}</span>}
        </div>
      </>,
    )
  }

  if (settings) {
    return withTabs(<Settings store={store} onBack={() => setSettings(false)} onSignOut={onSignOut} />)
  }

  if (my) {
    return withTabs(<My library={library} onOpen={(id, season) => setViewing({ id, season })} />)
  }

  order.current ??= homeOrder(library.shows, library.mine, library.since ?? {}, today)
  const place = (id: number) => order.current!.indexOf(id) // a show not in the list yet goes first
  const watching = library.shows
    .filter((s) => !library.dropped.includes(s.id))
    .sort((a, b) => place(a.id) - place(b.id))
  return withTabs(
    <main>
      <header>
        <h1>Watching</h1>
        <button className="gear" aria-label="Settings" onClick={() => setSettings(true)}>
          ⚙︎
        </button>
      </header>
      {!watching.length && (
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
        {watching.map((show) => (
          <ShowCard
            key={show.id}
            show={show}
            library={library}
            today={today}
            busy={busy}
            onOpen={(season) => setViewing({ id: show.id, season })}
            asking={asking?.showId === show.id ? asking : undefined}
            onReact={(at: Position, emoji: Emoji) =>
              save(async () => {
                await store.react(show.id, at, emoji)
                setAsking(undefined)
              })
            }
            onCheck={(at) =>
              save(async () => {
                await store.check(show.id, at)
                setAsking({ showId: show.id, ...at })
              })
            }
            onUndo={(at) => {
              setAsking(undefined)
              save(() => store.uncheck(show.id, at))
            }}
          />
        ))}
      </div>
      {library.dropped.length > 0 && (
        <p className="stopped">
          Stopped:{' '}
          {library.shows
            .filter((s) => library.dropped.includes(s.id))
            .map((s) => (
              <button key={s.id} onClick={() => setViewing({ id: s.id })}>
                {s.name}
              </button>
            ))}
        </p>
      )}
      <div className="toast" role="status">
        {error && <span>{error}</span>}
      </div>
      {library.greeting && library.myName && (
        <p className="dedication">dedicated to {library.myName.toLowerCase()}</p>
      )}
    </main>,
  )
}
