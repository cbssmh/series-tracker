import { useEffect, useRef, useState, type ReactNode } from 'react'
import { airedEpisodes, allAired, currentSeason, utcDate, homeOrder, nextEpisode, upcomingDate } from '../data/progress'
import { checked, reacted, unchecked } from '../data/optimistic'
import type { Emoji, Found, Library, Position, Show, Store } from '../data/types'
import { Search } from './Search'
import { Profile, type View } from './Profile'
import { Record } from './Record'
import { Rate } from './Rate'
import type { Row } from '../data/rows'
import { Activity } from './Activity'
import { Tabs, type Tab } from './Tabs'
import { Settings } from './Settings'
import { ShowCard } from './ShowCard'
import { ShowScreen } from './ShowScreen'
import { Poster } from './Poster'
import { Welcome } from './Welcome'

export function Home({ store, onSignOut }: { store: Store; onSignOut?: () => void }) {
  const [library, setLibrary] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<Found[] | null>(null)
  // Home shows either what is being watched or what was saved for later.
  const [later, setLater] = useState(false)
  const [my, setMy] = useState(false)
  const [activity, setActivity] = useState(false)
  // The other person's profile, opened from Activity.
  const [theirs, setTheirs] = useState(false)
  // One line of their activity, opened up.
  const [record, setRecord] = useState<Row>()
  // A show whose last episode was just checked, waiting for its rating.
  const [rate, setRate] = useState<number>()
  const [view, setView] = useState<View>('summary')
  // The newest of their watches already looked at on this phone.
  const [seenAt, setSeenAt] = useState(() => {
    try {
      return localStorage.getItem('activity-seen') ?? ''
    } catch {
      return ''
    }
  })
  const [settings, setSettings] = useState(false)
  const [viewing, setViewing] = useState<{ id: number; season?: number; show?: Show }>()
  const [asking, setAsking] = useState<Position & { showId: number }>()
  // Fixed while Home is showing, so a card never moves away under the thumb that just tapped it.
  const order = useRef<number[] | null>(null)
  const go = (search: boolean) => {
    setMy(false)
    setActivity(false)
    setTheirs(false)
    setRecord(undefined)
    setRate(undefined)
    setView('summary')
    setSettings(false)
    setViewing(undefined)
    setAsking(undefined)
    setResults(null)
    setLater(false)
    setSearching(search)
  }
  const [busy, setBusy] = useState(false)
  // Saves run one after another; `pending` counts the ones not finished yet.
  const queue = useRef(Promise.resolve())
  const pending = useRef(0)
  const tapped = useRef(0)

  const latest = useRef(0)
  const reload = () => {
    const turn = ++latest.current
    // A slower, older answer must not overwrite a newer one.
    return store.load().then((next) => {
      // While something is still being saved, the screen is ahead of the server.
      if (turn === latest.current && !pending.current) setLibrary(next)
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
      if (document.visibilityState !== 'visible') return
      order.current = null
      reload().then(refresh).catch(() => {})
    }
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [store])

  const newest = library?.partner.reduce((max, w) => (w.watchedAt && w.watchedAt > max ? w.watchedAt : max), '') ?? ''
  useEffect(() => {
    if (!activity || newest <= seenAt) return
    setSeenAt(newest)
    try {
      localStorage.setItem('activity-seen', newest)
    } catch {
      /* the dot then comes back next time */
    }
  }, [activity, newest, seenAt])

  if (!library) {
    return (
      <main>
        <p className="empty">{error || 'Loading…'}</p>
        {error && (
          <button
            className="drop"
            onClick={() => {
              setError('')
              reload()
                .then(refresh)
                .catch(() => setError('Could not load your shows.'))
            }}
          >
            Try again
          </button>
        )}
        {error && onSignOut && (
          <button className="signout" onClick={onSignOut}>
            Sign out
          </button>
        )}
      </main>
    )
  }
  const current: Tab | undefined = searching ? 'add' : activity ? 'activity' : my ? 'profile' : settings ? undefined : 'home'
  const tabs = (
    <Tabs
      current={current}
      news={!activity && newest > seenAt}
      onPick={(tab) => {
        go(tab === 'add')
        setActivity(tab === 'activity')
        setMy(tab === 'profile')
      }}
    />
  )
  const withTabs = (screen: ReactNode) => (
    <>
      {screen}
      {tabs}
      {library.greeting && <Welcome note={library.greeting} />}
    </>
  )

  if (searching || settings || my || activity || viewing) order.current = null

  /**
   * With `change`, the screen updates at once and the save follows behind.
   * Without it, buttons wait until the save is done.
   */
  function save(work: () => Promise<void>, change?: (now: Library) => Library) {
    if (!pending.current) setError('')
    pending.current++
    if (change) setLibrary((now) => now && change(now))
    else setBusy(true)
    queue.current = queue.current.then(async () => {
      let failed = false
      try {
        await work()
      } catch {
        failed = true
      }
      pending.current--
      if (failed) setError('Could not save. Try again.')
      if (pending.current) return
      // Also puts the screen right again after a failed save.
      try {
        await reload()
      } catch {
        setError('Could not load your shows.')
      }
      setBusy(false)
    })
  }

  // A show on my list opens at once; any other is fetched first.
  async function openShow(id: number, season?: number) {
    window.scrollTo(0, 0)
    if (library!.shows.some((s) => s.id === id)) return setViewing({ id, season })
    setError('')
    try {
      const show = await store.details(id)
      setViewing({ id, season, show })
    } catch {
      setError('Could not open that show.')
    }
  }

  async function start(show: Show, seen: Position[], watchedAt: string | null) {
    setBusy(true)
    setError('')
    try {
      await queue.current
      await store.add(show, seen, watchedAt)
      await reload()
      go(false)
      const today = utcDate(new Date())
      if (allAired(show, today) && seen.length === airedEpisodes(show, today).length) setRate(show.id)
    } catch {
      setError('Could not save. Try again.')
    }
    setBusy(false)
  }

  const toast = (
    <div className="toast" role="status">
      {error && <span>{error}</span>}
    </div>
  )

  const today = utcDate(new Date())
  const finishedShow = library.shows.find((s) => s.id === rate)
  if (finishedShow) {
    return withTabs(
      <Rate
        show={finishedShow}
        partnerName={library.partnerName ?? 'Partner'}
        onLater={() => setRate(undefined)}
        onSave={(rating, body) => {
          setRate(undefined)
          save(() => store.review(finishedShow.id, 0, rating, body))
        }}
      />,
    )
  }
  const viewed = library.shows.find((s) => s.id === viewing?.id) ?? viewing?.show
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
          onStart={(seen, watchedAt) => start(viewed, seen, watchedAt)}
          onAllSeen={() => {
            window.scrollTo(0, 0)
            setRate(viewed.id)
          }}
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
        {toast}
      </>,
    )
  }

  if (searching) {
    return withTabs(
      <>
        <Search store={store} results={results} onResults={setResults} onPick={(id) => openShow(id)} />
        {toast}
      </>,
    )
  }

  if (settings) {
    return withTabs(<Settings store={store} onBack={() => setSettings(false)} onSignOut={onSignOut} />)
  }

  const show = (next: View) => {
    setView(next)
    window.scrollTo(0, 0)
  }
  if (my) {
    return withTabs(
      <Profile
        library={library}
        view={view}
        onView={show}
        onOpen={openShow}
        onSettings={() => setSettings(true)}
        onFavorites={(ids) => save(() => store.setFavorites(ids), (now) => ({ ...now, favorites: ids }))}
      />,
    )
  }

  if (activity) {
    const recorded = [...library.shows, ...(library.partnerShows ?? [])].find((s) => s.id === record?.showId)
    if (record && recorded && !theirs) {
      return withTabs(
        <Record
          row={record}
          show={recorded}
          library={library}
          onBack={() => setRecord(undefined)}
          onProfile={() => {
            setRecord(undefined)
            setTheirs(true)
            show('summary')
          }}
          onShow={() => openShow(recorded.id, record.season)}
        />,
      )
    }
    return withTabs(
      theirs ? (
        <Profile
          theirs
          library={library}
          view={view}
          onView={show}
          onOpen={openShow}
          onBack={() => setTheirs(false)}
        />
      ) : (
        <Activity
          library={library}
          onRecord={(row) => {
            window.scrollTo(0, 0)
            setRecord(row)
          }}
          onProfile={() => {
            setTheirs(true)
            show('summary')
          }}
        />
      ),
    )
  }

  const theirList = library.partnerShows?.filter((s) => !library.partnerDropped?.includes(s.id)) ?? []
  const hasNext = (s: Show) => nextEpisode(s, library.mine, today) !== null
  order.current ??= homeOrder(library.shows.filter(hasNext), library.mine, library.since ?? {}, today)
  const place = (id: number) => order.current!.indexOf(id) // a show not in the list yet goes first
  // A card finished just now stays until Home is left, so Undo and the reaction stay in reach.
  const stays = (s: Show) => hasNext(s) || order.current!.includes(s.id)
  const watching = library.shows
    .filter((s) => !library.dropped.includes(s.id) && stays(s))
    .sort((a, b) => place(a.id) - place(b.id))
  const caughtUp = library.shows.filter((s) => !library.dropped.includes(s.id) && !stays(s))
  // Only the ones with more to come; finished shows are on the profile.
  const coming = caughtUp.filter(
    (s) =>
      upcomingDate(s, library.mine, today) ||
      !s.seasons.every((n) =>
        n.episodes.every((e) => library.mine.some((w) => w.showId === s.id && w.season === n.number && w.episode === e.number)),
      ),
  )
  const due = (s: Show) => {
    const date = upcomingDate(s, library.mine, today)
    return date ? `${new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''
  }
  return withTabs(
    <main>
      <header className="lists">
        <button aria-pressed={!later} onClick={() => setLater(false)}>
          Watching
        </button>
        <button aria-pressed={later} onClick={() => setLater(true)}>
          Watchlist
        </button>
      </header>
      {later && (
        <>
          {!library.watchlist?.length && <p className="empty">Tap “Watch later” on a show to keep it here.</p>}
          <ul className="four done">
            {library.watchlist?.map((s) => (
              <li key={s.id}>
                <button aria-label={s.name} onClick={() => openShow(s.id)}>
                  <Poster show={s} season={{ number: 1, episodes: [] }} />
                  {library.mine.some((w) => w.showId === s.id) && <small>Rewatch</small>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {!later && (
        <>
      {!watching.length && !!caughtUp.length && <p className="empty">All caught up</p>}
      {!watching.length && !caughtUp.length && (
        <section className="start">
          <h2>What are u watching?</h2>
          <button className="watched" onClick={() => go(true)}>
            + Add show
          </button>
          {!!theirList.length && (
            <>
              <h3>{library.partnerName} is watching</h3>
              <ul className="results">
                {theirList.map((s) => (
                  <li key={s.id}>
                    <button onClick={() => openShow(s.id)}>
                      <Poster show={s} season={s.seasons[0]} />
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
            onReact={(at: Position, emoji: Emoji) => {
              setAsking(undefined)
              save(() => store.react(show.id, at, emoji), (now) => reacted(now, show.id, at, emoji))
            }}
            onCheck={(at) => {
              // The button changes at once, so a double tap would check two episodes.
              if (Date.now() - tapped.current < 600) return
              tapped.current = Date.now()
              setAsking({ showId: show.id, ...at })
              // The last episode of all: go straight to the rating.
              const done = airedEpisodes(show, today).every(
                (e) =>
                  (e.season === at.season && e.episode === at.episode) ||
                  library.mine.some((w) => w.showId === show.id && w.season === e.season && w.episode === e.episode),
              )
              if (done && allAired(show, today) && !library.reviews.some((r) => r.mine && r.showId === show.id && r.season === 0)) {
                window.scrollTo(0, 0)
                setRate(show.id)
              }
              save(
                () => store.check(show.id, at),
                (now) => checked(now, show.id, [at], new Date().toISOString()),
              )
            }}
            onUndo={(at) => {
              setAsking(undefined)
              save(() => store.uncheck(show.id, at), (now) => unchecked(now, show.id, at))
            }}
          />
        ))}
      </div>
      {coming.length > 0 && (
        <section className="caught">
          <h3>Coming up</h3>
          <ul className="row-of">
            {coming.map((s) => (
              <li key={s.id}>
                <button aria-label={s.name} onClick={() => setViewing({ id: s.id })}>
                  <Poster show={s} season={currentSeason(s, library.mine, today)} />
                  <small>{due(s)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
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
        </>
      )}
      {toast}
      {library.greeting && library.myName && (
        <p className="dedication">dedicated to {library.myName.toLowerCase()}</p>
      )}
    </main>,
  )
}
