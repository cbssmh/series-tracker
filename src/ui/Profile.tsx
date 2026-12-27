import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  currentSeason,
  duration,
  everMine,
  airedEpisodes,
  everPartner,
  lastWatched,
  minutes,
  utcDate,
} from '../data/progress'
import { recapYear } from '../data/recap'
import { episodeLabel, rows, theirRatings, type Row } from '../data/rows'
import type { Library, Show, Store, Worn } from '../data/types'
import { showsFinishedIn, finishedShows, badgeName } from '../data/records'
import { BadgeList, WornBadge } from './Badges'
import { GoalSheet } from './GoalSheet'
import { useBadges } from './useBadges'
import { useMonthAtTop } from './useMonthAtTop'
import { Poster } from './Poster'
import { Lock } from './Lock'
import { stars } from './stars'
import { BackButton } from './BackButton'
import { Sheet } from './Sheet'

export type View = 'summary' | 'watching' | 'finished' | 'diary' | 'watchlist' | 'badges'

type Props = {
  library: Library
  store: Store
  today: string
  onGoal?: (shows: number | null) => void
  onWear?: (badge: Worn | null) => void
  /** The other person's profile: the same screen, read only. */
  theirs?: boolean
  view: View
  onView: (view: View) => void
  onOpen: (showId: number, season?: number) => void
  onFavorites?: (ids: number[]) => void
  onSettings?: () => void
  onBack?: () => void
  onRecap?: () => void
  /** Stands in for the diary's own bar, where the diary is not reached through the profile. */
  header?: ReactNode
  /** My watchlist, the same one as under Home. Theirs is only looked at. */
  mine?: ReactNode
}

const month = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

export function Profile({ library, store, today, onGoal, onWear, theirs = false, view, onView, onOpen, onFavorites, onSettings, onBack, onRecap, header, mine }: Props) {
  const [editing, setEditing] = useState(false)
  const [setting, setSetting] = useState(false)
  // Only my own badges are worked out: theirs would miss the ratings still locked to me.
  const badges = useBadges(store, library, today, !theirs)
  const at = useMonthAtTop(view === 'diary')
  // The month whose time is being glanced at.
  const [glance, setGlance] = useState<string>()
  useEffect(() => {
    if (!glance) return
    const timer = setTimeout(() => setGlance(undefined), 2000)
    return () => clearTimeout(timer)
  }, [glance])
  const name = theirs ? (library.partnerName ?? 'Partner') : 'Profile'
  const shows = theirs ? [...library.shows, ...(library.partnerShows ?? [])] : library.shows
  const watches = theirs ? library.partner : library.mine
  const byId = (id: number) => shows.find((s) => s.id === id)
  const favorites = ((theirs ? library.partnerFavorites : library.favorites) ?? [])
    .map(byId)
    .filter((s): s is Show => !!s)
  const poster = (show: Show) => <Poster show={show} season={currentSeason(show, watches, utcDate(new Date()))} />
  const open = (id: number, season?: number) => onOpen(id, season)

  const rated = library.reviews.filter((r) => r.mine !== theirs)
  // What was finished and the diary cover every viewing; progress only the current one.
  const ever = theirs ? everPartner(library) : everMine(library)
  // Only shows with every aired episode watched, as the badges count; the one watched last first.
  const lastSeen = (id: number) =>
    Math.max(0, ...ever.filter((w) => w.showId === id && w.watchedAt).map((w) => Date.parse(w.watchedAt!)))
  const done = [...new Map(finishedShows(shows, ever, today).map((s) => [s.id, s])).values()]
  const finished = done.sort((a, b) => lastSeen(b.id) - lastSeen(a.id)).map((show) => {
    const id = show.id
    const whole = rated.find((r) => r.showId === id && r.season === 0)
    const numbers = [...new Set(airedEpisodes(show, today).map((e) => e.season))]
    const latest = Math.max(...numbers, 0)
    const season = show.seasons.find((s) => s.number === latest) ?? show.seasons[0]
    const rating = whole?.rating || rated.find((r) => r.showId === id && r.season === latest)?.rating
    // Their rating is only sent once I have watched as far; until then there is just a lock.
    const unseen =
      theirs && !season.episodes.every((e) => everMine(library).some((w) => w.showId === id && w.season === season.number && w.episode === e.number))
    return {
      show,
      season,
      seasons: whole ? 'Series' : episodeLabel(numbers).replaceAll('E', 'S'),
      mark: rating ? stars(rating) : theirs ? '' : 'Rate ★',
      locked: !rating && unseen,
      // Not one day known for it, so it is in no diary. Only said on my own, where it can be put right.
      noDate: !theirs && ever.some((w) => w.showId === id) && !ever.some((w) => w.showId === id && w.watchedAt),
    }
  })

  const lines = rows(ever, shows).filter((r) => byId(r.showId))
  const months: { name: string; lines: Row[] }[] = []
  for (const row of lines) {
    const name = month(row.day)
    if (months.at(-1)?.name === name) months.at(-1)!.lines.push(row)
    else months.push({ name, lines: [row] })
  }

  function toggle(id: number) {
    const ids = favorites.map((s) => s.id)
    if (ids.includes(id)) onFavorites?.(ids.filter((x) => x !== id))
    else if (ids.length < 4) onFavorites?.([...ids, id])
  }

  const line = (row: Row) => {
    const show = byId(row.showId)!
    const here = (k: { showId: number; season: number; episode: number }) =>
      k.showId === row.showId && row.entries.some((e) => e.season === k.season && e.episode === k.episode)
    const emojis = library.reactions.filter((r) => r.mine !== theirs && here(r)).map((r) => r.emoji)
    const rating = theirRatings(row, lines, shows, library.reviews, !theirs)[0]?.rating
    return (
      <li key={`${row.day.getTime()}/${row.showId}/${row.entries[0].round ?? 1}`}>
        <button onClick={() => open(row.showId, row.season)}>
          <span className="date">{row.day.getDate()}</span>
          {poster(show)}
          <span className="what">
            <strong>{show.name}</strong>
            <small>
              {row.again && <span title="Watched again">↻ </span>}
              {row.label} {emojis.join('')}
            </small>
            {!!rating && <small className="rated">{stars(rating)}</small>}
          </span>
        </button>
        {theirs && library.locked.some(here) && <Lock name={name} />}
      </li>
    )
  }

  const grid = (list: typeof finished) => (
    <ul className="four done">
      {list.map(({ show, season, seasons, mark, locked, noDate }) => (
        <li key={show.id}>
          <button aria-label={show.name} onClick={() => open(show.id, season.number)}>
            <Poster show={show} season={season} />
            <span>{mark}</span>
            <small>{seasons}</small>
            {noDate && <small>No date</small>}
          </button>
          {locked && <Lock name={name} />}
        </li>
      ))}
    </ul>
  )

  const saved = theirs ? library.partnerBadge : library.badge
  const worn = saved && { ...saved, label: badgeName(saved.id, saved.label) }
  const year = new Date().getFullYear()
  const goal = library.goal
  const thisYear = goal ? showsFinishedIn(shows, ever, year) : 0
  const top = (title: string, back?: () => void, action?: ReactNode, badge?: Worn) => (
    <header className={back ? 'nav' : 'root'}>
      <h1>
        {title}
        {badge && <WornBadge badge={badge} />}
      </h1>
      {back ? (
        <BackButton onClick={back} />
      ) : (
        action
      )}
    </header>
  )
  const section = (title: string, to: View, count = 0) => (
    <header>
      <h1 style={{ flex: 1 }}>
        <button className="more" onClick={() => onView(to)}>
          {title}{' '}
          <span>
            {!!count && <small>{count} </small>}›
          </span>
        </button>
      </h1>
    </header>
  )
  const whose = theirs ? `${name} · ` : ''

  // What is on the go, the one watched last first. A show with every episode watched is under Finished.
  // A real watch date counts first. Without one, when the show was added.
  const since = (theirs ? library.partnerSince : library.since) ?? {}
  const added = (id: number) => Date.parse(since[id] ?? '') || 0
  const stopped = (theirs ? library.partnerDropped : library.dropped) ?? []
  const watching = shows
    .filter((s, i) => shows.findIndex((o) => o.id === s.id) === i)
    .filter((s) => !stopped.includes(s.id) && ever.some((w) => w.showId === s.id))
    .sort((a, b) => lastSeen(b.id) - lastSeen(a.id) || added(b.id) - added(a.id))
    .flatMap((show) => {
      const season = currentSeason(show, watches, utcDate(new Date()))
      const last = lastWatched(watches, show.id)
      const seen = season.episodes.filter((e) =>
        watches.some((w) => w.showId === show.id && w.season === season.number && w.episode === e.number),
      ).length
      // Every listed episode watched: the stars, not a bar. While watching again, the bar is back.
      const has = (list: typeof watches) =>
        show.seasons.every((n) =>
          n.episodes.every((e) => list.some((w) => w.showId === show.id && w.season === n.number && w.episode === e.number)),
        )
      const again = ((theirs ? library.partnerPast : library.past) ?? []).some((w) => w.showId === show.id)
      const all = has(again ? watches : ever)
      return all ? [] : [{ show, season, last, seen }]
    })
  const onTheGo = (list: typeof watching, every = false) => (
    <ul className={every ? 'row-of every' : 'row-of'}>
      {list.map(({ show, season, last, seen }) => (
        <li key={show.id}>
          <button aria-label={show.name} onClick={() => open(show.id, season.number)}>
            <Poster show={show} season={season} />
            <progress value={seen} max={season.episodes.length || 1} />
            <small>{last ? `S${last.season} E${last.episode}` : 'Again'}</small>
          </button>
        </li>
      ))}
    </ul>
  )
  const watchlist = (theirs ? library.partnerWatchlist : library.watchlist) ?? []
  // Mine holds what was sent to me too, as under Home; a show in both is one.
  const kept = theirs ? watchlist : [...watchlist, ...(library.inbox ?? [])]
  const waiting = new Set(kept.map((s) => s.id)).size
  const later = (list: Show[]) => (
    <ul className="four done">
      {list.map((show) => (
        <li key={show.id}>
          <button aria-label={show.name} onClick={() => open(show.id)}>
            <Poster show={show} season={{ number: 1, episodes: [] }} />
          </button>
        </li>
      ))}
    </ul>
  )

  if (view === 'badges') {
    return (
      <main className="screen">
        {top('Awards', () => onView('summary'))}
        <button className="goal" onClick={() => setSetting(true)}>
          {/* The ring fills with the shows finished this year. */}
          <span className="ring" style={{ '--done': `${goal ? Math.min(thisYear / goal, 1) * 100 : 0}%` } as CSSProperties}>
            <span>
              {goal ? (
                <>
                  <strong>{thisYear}</strong>
                  <small>
                    of {goal} {goal === 1 ? 'show' : 'shows'}
                  </small>
                </>
              ) : (
                <strong>+</strong>
              )}
            </span>
          </span>
          <small>{goal ? `${year} goal` : `Set a ${year} goal`}</small>
        </button>
        {setting && (
          <GoalSheet
            year={year}
            value={goal}
            onSave={(shows) => {
              onGoal?.(shows)
              setSetting(false)
            }}
            onClose={() => setSetting(false)}
          />
        )}
        <BadgeList badges={badges.value} failed={badges.failed} onRetry={badges.retry} worn={library.badge} onWear={onWear} />
      </main>
    )
  }

  if (view === 'watchlist') {
    return (
      <main className="screen">
        {top(`${whose}Watchlist`, () => onView('summary'))}
        {theirs ? (
          <>
            {!watchlist.length && <p className="none">Shows saved for later show up here.</p>}
            {later(watchlist)}
          </>
        ) : (
          mine
        )}
      </main>
    )
  }

  if (view === 'watching') {
    return (
      <main className="screen">
        {top(`${whose}Started`, () => onView('summary'))}
        {!watching.length && <p className="none">Nothing on the go.</p>}
        {onTheGo(watching, true)}
      </main>
    )
  }

  if (view === 'finished') {
    return (
      <main className="screen">
        {top(`${whose}Finished`, () => onView('summary'))}
        {!finished.length && <p className="none">Shows finished show up here.</p>}
        {grid(finished)}
      </main>
    )
  }

  if (view === 'diary') {
    return (
      <main className="screen">
        {header ?? top(at ? `${whose}${at}` : `${whose}Diary`, () => onView('summary'))}
        {header && at && (
          <header className="nav compact">
            <h1>{at}</h1>
          </header>
        )}
        {!lines.length && <p className="none">Watches with a date show up here.</p>}
        {months.map((m) => (
          <section key={m.name} className="diary-month">
            <button className="month" onClick={() => setGlance(m.name)}>
              {m.name}
            </button>
            <ul className={glance === m.name ? 'journal veiled' : 'journal'}>{m.lines.map(line)}</ul>
            {glance === m.name && <Glance lines={m.lines} shows={shows} onClose={() => setGlance(undefined)} />}
          </section>
        ))}
      </main>
    )
  }

  return (
    <main className="screen">
      {top(
        name,
        onBack,
        <span className="tools">
          {/* Only December and January, up here so that nothing moves when it goes. */}
          {!theirs && onRecap && (
            <button className="top-button" aria-label={`Your ${recapYear(new Date())}`} onClick={onRecap}>
              ✦ {recapYear(new Date())}
            </button>
          )}
          <button className="top-button gear" aria-label="Settings" onClick={onSettings}>
            ⚙︎
          </button>
        </span>,
        worn,
      )}
      <header>
        <h1>Favorites</h1>
        {!theirs && library.shows.length > 0 && (
          <button className="back" onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
      </header>
      <ul className="four">
        {[0, 1, 2, 3].map((i) => (
          <li key={i}>
            {favorites[i] ? (
              <button
                aria-label={favorites[i].name}
                onClick={() => open(favorites[i].id)}
              >
                {poster(favorites[i])}
              </button>
            ) : theirs ? (
              <div className="slot" />
            ) : (
              <button className="slot" aria-label="Add a favorite" onClick={() => setEditing(true)}>
                +
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing &&
        <Sheet label="Favorites" className="tall" onClose={() => setEditing(false)}>
          <div className="sheet-top">
            <span />
            <strong>Favorites</strong>
            <button className="confirm" onClick={() => setEditing(false)}>
              Done
            </button>
          </div>
          <p className="sheet-note">Pick up to 4. Tap again to take one out.</p>
          <ul className="results choose">
            {library.shows.map((s) => (
              <li key={s.id}>
                <button aria-pressed={favorites.some((f) => f.id === s.id)} onClick={() => toggle(s.id)}>
                  {poster(s)}
                  <span>{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      }
      {/* Favorites and Started are the only posters here, eight at most; the rest is a line each. */}
      {section('Started', 'watching', watching.length)}
      {!watching.length && <p className="none">Nothing on the go.</p>}
      {onTheGo(watching.slice(0, 4))}
      {section('Finished', 'finished', finished.length)}
      {section('Watchlist', 'watchlist', waiting)}
      {section('Diary', 'diary')}
      {!theirs && section('Awards', 'badges', badges.value?.filter((b) => b.have >= b.need).length)}
    </main>
  )
}

/** How much a month came to, over its blurred lines, for as long as a glance takes. */
function Glance({ lines, shows, onClose }: { lines: Row[]; shows: Show[]; onClose: () => void }) {
  const count = lines.reduce((n, r) => n + r.entries.length, 0)
  const time = duration(minutes(lines.flatMap((r) => r.entries), shows))
  return (
    <div className="glance" role="status" onClick={onClose}>
      {time && <strong>{time}</strong>}
      <span>
        {count} {count === 1 ? 'episode' : 'episodes'}
      </span>
    </div>
  )
}
