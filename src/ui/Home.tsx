import { useEffect, useRef, useState, type ReactNode } from 'react'
import { airedEpisodes, allAired, utcDate } from '../data/progress'
import { dismissed, removed, reviewed, started, wanted } from '../data/optimistic'
import type { Found, Position, Show, Store } from '../data/types'
import { OFFLINE, useLibrary } from './useLibrary'
import { Watching, type Asking } from './Watching'
import { Watchlist } from './Watchlist'
import { Search } from './Search'
import { Profile, type View } from './Profile'
import { Rate } from './Rate'
import { ListTitle } from './ListTitle'
import { Activity } from './Activity'
import { Tabs, type Tab } from './Tabs'
import { Settings } from './Settings'
import { ShowScreen } from './ShowScreen'
import { Poster } from './Poster'
import { Recap } from './Recap'
import { recapOpen, recapYear } from '../data/recap'
import { Dots } from './Dots'
import { SentSheet } from './SentSheet'
import { Welcome } from './Welcome'
import { useStack } from './useStack'
import { useEdgeSwipe } from './useEdgeSwipe'
import { useScrolled } from './useScrolled'
import { PersonScreen } from './PersonScreen'
import { liked } from '../data/liked'
import { BackButton } from './BackButton'

/** Everything a screen needs to be drawn again when coming back to it. */
type Screen =
  | { at: 'home'; later?: boolean }
  | { at: 'search' }
  | { at: 'activity'; diary?: boolean }
  | { at: 'profile'; theirs: boolean; view: View }
  | { at: 'settings' }
  | { at: 'recap' }
  | { at: 'show'; id: number; season?: number; name?: string; posterUrl?: string; cast?: boolean }
  | { at: 'person'; id: number; name: string }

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
  // The first load is covered by the splash; a retry is not.
  const [retried, setRetried] = useState(false)
  const nav = useStack<Screen>({ at: 'home' })
  const screen = nav.top
  const [results, setResults] = useState<Found[] | null>(null)
  useScrolled()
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
  const [asking, setAsking] = useState<Asking>()
  // The show just finished, whose rating is asked in a sheet over wherever it was.
  const [rating, setRating] = useState<number>()
  useEffect(() => setRating(undefined), [nav.stack.length])
  // Fixed while Home is showing, so a card never moves away under the thumb that just tapped it.
  const order = useRef<number[] | null>(null)
  const turned = useRef(false)
  const tapped = useRef(0)
  const { library, error, save, retry } = useLibrary(store, () => {
    order.current = null
  })

  // How deep the stack was when last drawn, to tell going in from coming back.
  const lastDepth = useRef(1)
  const byButton = useRef(false)
  const goBack = () => {
    byButton.current = true
    nav.back()
  }
  // A swipe back moves like the Back button does.
  useEdgeSwipe(() => {
    if (nav.stack.length > 1) goBack()
  })
  useEffect(() => {
    lastDepth.current = nav.stack.length
    byButton.current = false
  }, [nav.stack.length])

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
  const newest =
    library?.partner.reduce((max, w) => {
      const at = w.watchedAt ?? w.loggedAt ?? ''
      return at > max ? at : max
    }, '') ?? ''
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
              setRetried(true)
              retry()
            }}
          >
            Try again
          </button>
        )}
        {/* Signed out without a connection, there would be no way back in. */}
        {error && error !== OFFLINE && onSignOut && (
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
  const done = library.shows.find((s) => s.id === rating)
  // What was sent to me is asked about one at a time, never over the rating question.
  const sentShow = done ? undefined : library.inbox?.[0]
  const tabs = (
    <Tabs
      current={current}
      news={root !== 'activity' && newest > seenAt}
      onPick={(tab) => {
        setResults(null)
        setFailed(undefined)
        setAsking(undefined)
        setRating(undefined)
        turned.current = false
        // The tab already open goes back to its top, as on the iPhone.
        window.scrollTo(0, 0)
        nav.reset(TABS[tab])
      }}
    />
  )
  // A screen opened on top slides in, and back the other way from a button; a tab fades.
  // A browser's own swipe back gets nothing added: it already moves it.
  const depth = nav.stack.length
  const enter = depth > lastDepth.current ? 'push' : depth < lastDepth.current ? (byButton.current ? 'pull' : '') : 'fade'
  const withTabs = (content: ReactNode) => (
    <>
      <Enter key={`${depth}/${screen.at}`} how={enter}>
        {content}
      </Enter>
      <div className="toast" role="status">
        {error && <span>{error}</span>}
      </div>
      {tabs}
      {done && (
        <Rate
          show={done}
          mine={library.reviews.find((r) => r.mine && r.showId === done.id && r.season === 0)}
          partnerName={library.partnerName ?? 'Partner'}
          onLater={() => setRating(undefined)}
          onSave={(stars, body, stay) => {
            save(
              () => store.review(done.id, 0, stars, body),
              (now) => reviewed(now, done.id, 0, stars, body),
            )
            if (!stay) setRating(undefined)
          }}
        />
      )}
      {sentShow && (
        <SentSheet
          key={sentShow.id}
          from={library.partnerName ?? 'Partner'}
          show={sentShow}
          onWant={() =>
            save(
              // The list needs the whole show, and what was sent carries only its name and poster.
              async () => store.want(await store.details(sentShow.id)),
              (now) => wanted(now, sentShow),
            )
          }
          onPass={() => save(() => store.dismissRecommendation(sentShow.id), (now) => dismissed(now, sentShow.id))}
        />
      )}
      {library.greeting && <Welcome note={library.greeting} />}
    </>
  )

  if (screen.at !== 'home') order.current = null
  // Turning between two lists under one title slides; arriving at the tab does not.
  if (screen.at !== 'home' && screen.at !== 'activity') turned.current = false

  const today = utcDate(new Date())

  function openShow(id: number, season?: number, from?: Found) {
    const lists: (Show | Found)[][] = [
      library!.shows, library!.partnerShows ?? [], library!.watchlist ?? [], library!.partnerWatchlist ?? [], library!.inbox ?? [], results ?? [],
    ]
    const hint = from ?? lists.flat().find((s) => s.id === id)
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
    // Stay on the show; finishing it asks for a rating over it.
    if (complete) setRating(show.id)
  }

  if (screen.at === 'show') {
    const found = known(screen.id)
    if (!found) {
      const placeholder = { id: screen.id, name: screen.name ?? '', posterUrl: screen.posterUrl, seasons: [] }
      return withTabs(
        <main className="screen">
          <header className="nav">
            <h1>{screen.name}</h1>
            <BackButton onClick={goBack} />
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
        onAllSeen={() => setRating(found.id)}
        onRemove={() => {
          save(
            () => store.remove(found.id),
            (now) => removed(now, found.id),
          )
          goBack()
        }}
        onBack={goBack}
        cast={screen.cast}
        onCast={(cast) => nav.replace({ ...screen, cast })}
        onPerson={(person) => nav.push({ at: 'person', id: person.id, name: person.name })}
      />,
    )
  }

  if (screen.at === 'person') {
    return withTabs(
      <PersonScreen store={store} id={screen.id} name={screen.name} onPick={(s) => openShow(s.id, undefined, s)} onBack={goBack} />,
    )
  }

  if (screen.at === 'search') {
    const listed = new Set([...library.shows, ...(library.watchlist ?? [])].map((s) => s.id))
    return withTabs(
      <Search
        store={store}
        results={results}
        onResults={setResults}
        onPick={(s) => openShow(s.id, undefined, s)}
        liked={liked(library)}
        listed={listed}
      />,
    )
  }

  if (screen.at === 'recap') {
    return (
      <Recap
        store={store}
        library={library}
        year={recapYear(new Date())}
        onPicked={(ids) => save(() => store.setYearPicks(recapYear(new Date()), ids), (now) => ({ ...now, picks: ids }))}
        onClose={goBack}
      />
    )
  }

  // One watchlist, under Home and on my profile.
  const myWatchlist = (
    <Watchlist
      library={library}
      openShow={openShow}
    />
  )

  if (screen.at === 'settings') {
    return withTabs(<Settings store={store} onBack={goBack} onSignOut={onSignOut} />)
  }

  if (screen.at === 'profile') {
    return withTabs(
      <Profile
        theirs={screen.theirs}
        mine={myWatchlist}
        library={library}
        store={store}
        today={today}
        onGoal={(shows) =>
          save(() => store.setGoal(new Date().getFullYear(), shows), (now) => ({ ...now, goal: shows ?? undefined }))
        }
        onWear={(badge) => save(() => store.setBadge(badge), (now) => ({ ...now, badge: badge ?? undefined }))}
        view={screen.view}
        onView={(view) => (view === 'summary' ? goBack() : nav.push({ ...screen, view }))}
        onOpen={openShow}
        onBack={screen.theirs ? goBack : undefined}
        onSettings={() => nav.push({ at: 'settings' })}
        onRecap={recapOpen(new Date()) ? () => nav.push({ at: 'recap' }) : undefined}
        onFavorites={(ids) => save(() => store.setFavorites(ids), (now) => ({ ...now, favorites: ids }))}
      />,
    )
  }

  if (screen.at === 'activity') {
    const { diary } = screen
    const title = (
      <ListTitle
        name={diary ? 'Diary' : 'Activity'}
        other={diary ? 'Activity' : 'Diary'}
        onTurn={() => {
          turned.current = true
          window.scrollTo(0, 0)
          nav.replace({ at: 'activity', diary: !diary })
        }}
      />
    )
    return withTabs(
      <div key={diary ? 'mine' : 'theirs'} className={turned.current ? (diary ? 'push' : 'pull') : undefined}>
        {diary ? (
          // My diary, the same one as on my profile.
          <Profile header={title} library={library} store={store} today={today} view="diary" onView={() => {}} onOpen={openShow} />
        ) : (
          <Activity
            header={title}
            library={library}
            onShow={openShow}
            onProfile={() => nav.push({ at: 'profile', theirs: true, view: 'summary' })}
          />
        )}
      </div>,
    )
  }

  const later = screen.at === 'home' && !!screen.later
  return withTabs(
    <main className="home">
      <ListTitle
        name={later ? 'Watchlist' : 'Watching'}
        other={later ? 'Watching' : 'Watchlist'}
        onTurn={() => {
          turned.current = true
          window.scrollTo(0, 0)
          nav.replace(later ? { at: 'home' } : { at: 'home', later: true })
        }}
      />
      <div key={later ? 'later' : 'now'} className={turned.current ? (later ? 'push' : 'pull') : undefined}>
        {later ? (
          myWatchlist
        ) : (
          <Watching
            library={library}
            store={store}
            save={save}
            today={today}
            asking={asking}
            setAsking={setAsking}
            order={order}
            tapped={tapped}
            openShow={openShow}
            onAdd={() => nav.reset(TABS.add)}
            onAllSeen={setRating}
          />
        )}
        {library.greeting && library.myName && (
          <p className="dedication">dedicated to {library.myName.toLowerCase()}</p>
        )}
      </div>
    </main>,
  )
}
