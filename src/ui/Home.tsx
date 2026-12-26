import { useEffect, useRef, useState, type ReactNode } from 'react'
import { airedEpisodes, allAired, currentSeason, utcDate, homeOrder, nextEpisode, upcomingDate } from '../data/progress'
import {
  checked,
  reacted,
  removed,
  reviewed,
  started,
  unchecked,
  openedRecommendation,
} from '../data/optimistic'
import type { Emoji, Found, Library, Position, Show, Store } from '../data/types'
import { Search } from './Search'
import { Profile, type View } from './Profile'
import { Rate } from './Rate'
import { Activity } from './Activity'
import { Tabs, type Tab } from './Tabs'
import { Settings } from './Settings'
import { ShowCard } from './ShowCard'
import { ShowScreen } from './ShowScreen'
import { Poster } from './Poster'
import { Recap } from './Recap'
import { recapYear } from '../data/recap'
import { Dots } from './Dots'
import { Welcome } from './Welcome'
import { useStack } from './useStack'

/** Everything a screen needs to be drawn again when coming back to it. */
type Screen =
  | { at: 'home'; later?: boolean }
  | { at: 'search' }
  | { at: 'activity' }
  | { at: 'profile'; theirs: boolean; view: View }
  | { at: 'settings' }
  | { at: 'recap' }
  | { at: 'show'; id: number; season?: number; name?: string; posterUrl?: string }
  | { at: 'rate'; id: number }

const TABS: Record<Tab, Screen> = {
  home: { at: 'home' },
  add: { at: 'search' },
  activity: { at: 'activity' },
  profile: { at: 'profile', theirs: false, view: 'summary' },
}

/** Remembers how it came in, so a later redraw does not restart the movement. */
function Enter({ how, children }: { how: string; children: ReactNode }) {
  const [first] = useState(how)
  return <div className={first}>{children}</div>
}

export function Home({ store, onSignOut, onReady }: { store: Store; onSignOut?: () => void; onReady?: () => void }) {
  const [library, setLibrary] = useState<Library | null>(null)
  const [error, setError] = useState('')
  // The first load is covered by the splash; a retry is not.
  const [retried, setRetried] = useState(false)
  const nav = useStack<Screen>({ at: 'home' })
  const screen = nav.top
  const [results, setResults] = useState<Found[] | null>(null)
  // Sent shows opened on this visit to Home keep their card until it is left.
  const [revealed, setRevealed] = useState<Show[]>([])
  const atHome = screen.at === 'home'
  useEffect(() => {
    if (!atHome) setRevealed([])
  }, [atHome])
  // Shows looked up this time, so each is asked for only once.
  const [fetched, setFetched] = useState<Record<number, Show>>({})
  const [failed, setFailed] = useState<number>()
  const [seenAt, setSeenAt] = useState(() => {
    try {
      return localStorage.getItem('activity-seen') ?? ''
    } catch {
      return ''
    }
  })
  const [asking, setAsking] = useState<Position & { showId: number }>()
  // Fixed while Home is showing, so a card never moves away under the thumb that just tapped it.
  const order = useRef<number[] | null>(null)
  // Saves run one after another; `pending` counts the ones not finished yet.
  const queue = useRef(Promise.resolve())
  const pending = useRef(0)
  const tapped = useRef(0)

  const latest = useRef(0)
  // How deep the stack was when last drawn, to tell going in from coming back.
  const lastDepth = useRef(1)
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
    lastDepth.current = nav.stack.length
  }, [nav.stack.length])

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

  // The show screen opens at once; what is not on the phone yet is fetched behind it.
  const known = (id: number) =>
    library?.shows.find((s) => s.id === id) ?? fetched[id] ?? library?.partnerShows?.find((s) => s.id === id)
  const missing = screen.at === 'show' && library && !known(screen.id) ? screen.id : undefined
  useEffect(() => {
    if (missing === undefined || failed === missing) return
    store.details(missing).then(
      (found) => setFetched((now) => ({ ...now, [missing]: found })),
      () => setFailed(missing),
    )
  }, [missing, failed])

  const settled = !!library || !!error
  useEffect(() => {
    if (settled) onReady?.()
  }, [settled, onReady])

  const activity = screen.at === 'activity'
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
        {error ? (
          <p className="empty">{error}</p>
        ) : retried ? (
          <Dots />
        ) : (
          <span className="sr" role="status">
            Loading…
          </span>
        )}
        {error && (
          <button
            className="drop"
            onClick={() => {
              setError('')
              setRetried(true)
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
  const root = nav.stack[0].at
  const current: Tab | undefined =
    screen.at === 'settings' ? undefined : root === 'search' ? 'add' : (root as Tab)
  const tabs = (
    <Tabs
      current={current}
      news={root !== 'activity' && newest > seenAt}
      onPick={(tab) => {
        setResults(null)
        setFailed(undefined)
        setAsking(undefined)
        nav.reset(TABS[tab])
      }}
    />
  )
  // A screen opened on top slides in; a tab fades. Going back is left to the phone's own swipe.
  const depth = nav.stack.length
  const enter = depth > lastDepth.current ? 'push' : depth < lastDepth.current ? '' : 'fade'
  const withTabs = (content: ReactNode) => (
    <>
      <Enter key={`${depth}/${screen.at}`} how={enter}>
        {content}
      </Enter>
      <div className="toast" role="status">
        {error && <span>{error}</span>}
      </div>
      {tabs}
      {library.greeting && <Welcome note={library.greeting} />}
    </>
  )

  if (screen.at !== 'home') order.current = null

  /** The screen shows the change at once; saving follows behind. */
  function save(work: () => Promise<void>, change: (now: Library) => Library) {
    if (!pending.current) setError('')
    pending.current++
    setLibrary((now) => now && change(now))
    queue.current = queue.current.then(async () => {
      let notSaved = false
      try {
        await work()
      } catch {
        notSaved = true
      }
      pending.current--
      if (notSaved) setError('Could not save. Try again.')
      if (pending.current) return
      // Also puts the screen right again after a failed save.
      try {
        await reload()
      } catch {
        setError('Could not load your shows.')
      }
    })
  }

  const today = utcDate(new Date())

  function openShow(id: number, season?: number) {
    const lists: (Show | Found)[][] = [
      library!.shows, library!.partnerShows ?? [], library!.watchlist ?? [], library!.partnerWatchlist ?? [], results ?? [],
    ]
    const hint = lists
      .flat()
      .find((s) => s.id === id)
    setFailed(undefined)
    nav.push({ at: 'show', id, season, name: hint?.name, posterUrl: hint?.posterUrl })
  }

  function start(show: Show, seen: Position[], watchedAt: string | null) {
    save(
      () => store.add(show, seen, watchedAt),
      (now) => started(now, show, seen, watchedAt),
    )
    setAsking(undefined)
    const complete = allAired(show, today) && seen.length === airedEpisodes(show, today).length
    if (complete) nav.reset({ at: 'home' }, { at: 'rate', id: show.id })
    else nav.reset({ at: 'home' })
  }

  if (screen.at === 'rate') {
    const done = library.shows.find((s) => s.id === screen.id)
    if (done) {
      return withTabs(
        <Rate
          show={done}
          partnerName={library.partnerName ?? 'Partner'}
          onLater={nav.back}
          onSave={(rating, body) => {
            save(
              () => store.review(done.id, 0, rating, body),
              (now) => reviewed(now, done.id, 0, rating, body),
            )
            nav.back()
          }}
        />,
      )
    }
  }

  if (screen.at === 'show') {
    const found = known(screen.id)
    if (!found) {
      const placeholder = { id: screen.id, name: screen.name ?? '', posterUrl: screen.posterUrl, seasons: [] }
      return withTabs(
        <main className="screen">
          <header>
            <h1>{screen.name}</h1>
            <button className="back" onClick={nav.back}>
              ‹ Back
            </button>
          </header>
          <div className="record">
            <Poster show={placeholder} season={{ number: 1, episodes: [] }} />
          </div>
          {failed === screen.id ? (
            <>
              <p className="empty">Could not open that show.</p>
              <button className="drop" onClick={() => setFailed(undefined)}>
                Try again
              </button>
            </>
          ) : (
            <Dots />
          )}
        </main>,
      )
    }
    return withTabs(
      <ShowScreen
        key={found.id}
        show={found}
        library={library}
        today={today}
        store={store}
        startSeason={screen.season}
        save={save}
        onStart={(seen, watchedAt) => start(found, seen, watchedAt)}
        onAllSeen={() => nav.push({ at: 'rate', id: found.id })}
        onRemove={() => {
          save(
            () => store.remove(found.id),
            (now) => removed(now, found.id),
          )
          nav.back()
        }}
        onBack={nav.back}
      />,
    )
  }

  if (screen.at === 'search') {
    return withTabs(<Search store={store} results={results} onResults={setResults} onPick={(id) => openShow(id)} />)
  }

  if (screen.at === 'recap') {
    return (
      <Recap
        store={store}
        library={library}
        year={recapYear(new Date())}
        onPicked={(ids) => save(() => store.setYearPicks(recapYear(new Date()), ids), (now) => ({ ...now, picks: ids }))}
        onClose={nav.back}
      />
    )
  }

  if (screen.at === 'settings') {
    return withTabs(<Settings store={store} onBack={nav.back} onSignOut={onSignOut} />)
  }

  if (screen.at === 'profile') {
    return withTabs(
      <Profile
        theirs={screen.theirs}
        library={library}
        view={screen.view}
        onView={(view) => (view === 'summary' ? nav.back() : nav.push({ ...screen, view }))}
        onOpen={openShow}
        onBack={screen.theirs ? nav.back : undefined}
        onSettings={() => nav.push({ at: 'settings' })}
        onRecap={() => nav.push({ at: 'recap' })}
        onFavorites={(ids) => save(() => store.setFavorites(ids), (now) => ({ ...now, favorites: ids }))}
      />,
    )
  }

  if (screen.at === 'activity') {
    return withTabs(
      <Activity
        library={library}
        onShow={openShow}
        onProfile={() => nav.push({ at: 'profile', theirs: true, view: 'summary' })}
      />,
    )
  }

  const later = screen.at === 'home' && !!screen.later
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
  const stopped = library.shows.filter(
    (s) =>
      library.dropped.includes(s.id) &&
      // Watched to the end counts as finished, whatever was tapped before.
      !s.seasons.every((n) =>
        n.episodes.every((e) => library.mine.some((w) => w.showId === s.id && w.season === n.number && w.episode === e.number)),
      ),
  )
  const due = (s: Show) => {
    const date = upcomingDate(s, library.mine, today)
    return date ? `${new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''
  }
  const sentToMe = [...revealed, ...(library.inbox ?? []).filter((s) => !revealed.some((r) => r.id === s.id))]
  return withTabs(
    <main>
      <header className={later ? 'lists later' : 'lists'}>
        <button aria-pressed={!later} onClick={() => nav.replace({ at: 'home' })}>
          Watching
        </button>
        <button aria-pressed={later} onClick={() => nav.replace({ at: 'home', later: true })}>
          Watchlist
          {!!library.inbox?.length && <i className="new" aria-hidden="true" />}
        </button>
      </header>
      {later && (
        <>
          {!sentToMe.length && !library.watchlist?.length && (
            <p className="empty">Tap “Watch later” on a show to keep it here.</p>
          )}
          <ul className="four done">
            {/* What the other person sent comes first, covered until it is tapped. */}
            {sentToMe.map((s) => {
              const open = revealed.some((r) => r.id === s.id)
              const from = library.partnerName ?? 'Partner'
              return (
                <li key={s.id} className={open ? 'sent open' : 'sent'}>
                  <button
                    aria-label={open ? s.name : `${from} sent u a show`}
                    onClick={() => {
                      if (open) return openShow(s.id)
                      setRevealed((now) => [...now, s])
                      save(() => store.openRecommendation(s.id), (now) => openedRecommendation(now, s))
                    }}
                  >
                    <span className="art">
                      <Poster show={s} season={{ number: 1, episodes: [] }} />
                    </span>
                  </button>
                  <small>{!open ? `${from} sent` : library.watchlist?.some((w) => w.id === s.id) ? 'Added ✓' : 'On your list'}</small>
                </li>
              )
            })}
            {library.watchlist
              ?.filter((w) => !sentToMe.some((s) => s.id === w.id))
              .map((s) => (
                <li key={s.id}>
                  <button aria-label={s.name} onClick={() => openShow(s.id)}>
                    <Poster show={s} season={{ number: 1, episodes: [] }} />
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
          <button className="watched" onClick={() => nav.reset(TABS.add)}>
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
            onOpen={(season) => openShow(show.id, season)}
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
                nav.push({ at: 'rate', id: show.id })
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
                <button aria-label={s.name} onClick={() => openShow(s.id)}>
                  <Poster show={s} season={currentSeason(s, library.mine, today)} />
                  <small>{due(s)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {stopped.length > 0 && (
        <p className="stopped">
          Stopped:{' '}
          {stopped.map((s) => (
            <button key={s.id} onClick={() => openShow(s.id)}>
              {s.name}
            </button>
          ))}
        </p>
      )}
        </>
      )}
      {library.greeting && library.myName && (
        <p className="dedication">dedicated to {library.myName.toLowerCase()}</p>
      )}
    </main>,
  )
}
