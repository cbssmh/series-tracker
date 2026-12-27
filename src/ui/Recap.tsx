import { BadgeIcon } from './Badges'
import { useBadges } from './useBadges'
import { showsFinishedIn, type Badge } from '../data/records'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { duration, everMine, utcDate } from '../data/progress'
import { recapStats, together, watchedIn, type Recap as Stats } from '../data/recap'
import type { Library, Show, Store } from '../data/types'
import { DOTS, MAP } from '../data/worlddots'
import { Dots } from './Dots'
import { Poster } from './Poster'
import { saveFile } from './saveFile'
import { shareCard } from './shareCard'

type Props = {
  store: Store
  library: Library
  year: number
  onPicked: (ids: number[]) => void
  onClose: () => void
}

const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts up from nothing; lands at once when motion is turned down. */
function Count({ to, as }: { to: number; as?: (n: number) => string }) {
  const [now, setNow] = useState(() => (still() || !window.matchMedia ? to : 0))
  useEffect(() => {
    if (now === to) return
    const from = performance.now()
    let frame = requestAnimationFrame(function step(time) {
      const part = Math.min(1, Math.max(0, (time - from) / 1200))
      setNow(part === 1 ? to : Math.round(to * (1 - (1 - part) ** 3)))
      if (part < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [to])
  return <>{as ? as(now) : now}</>
}

const regions = new Intl.DisplayNames(['en'], { type: 'region' })
const country = (code: string) => {
  try {
    return regions.of(code) ?? code
  } catch {
    return code
  }
}
const shows = (n: number) => `${n} ${n === 1 ? 'show' : 'shows'}`
const later = (i: number, step = 0.35) => ({ animationDelay: `${0.2 + i * step}s` })

function MapCard({ stats }: { stats: Stats }) {
  const order = new Map(stats.countries.map((c, i) => [c.name, i]))
  return (
    <>
      <svg className="world" viewBox={`0 0 ${MAP.width} ${MAP.height}`} aria-hidden="true">
        {Object.entries(DOTS).map(([code, at]) => {
          const i = order.get(code)
          return (
            <g key={code} className={i === undefined ? undefined : 'lit'} style={i === undefined ? undefined : later(i, 0.45)}>
              {Array.from({ length: at.length / 2 }, (_, d) => (
                <circle key={d} cx={at[d * 2]} cy={at[d * 2 + 1]} r={1.5} />
              ))}
            </g>
          )
        })}
      </svg>
      <ul className="tally">
        {stats.countries.slice(0, 4).map((c, i) => (
          <li key={c.name} style={later(i, 0.45)}>
            {country(c.name)} <span>{shows(c.n)}</span>
          </li>
        ))}
      </ul>
      <strong className="big">
        <Count to={stats.countries.length} />
      </strong>
      <p>{stats.countries.length === 1 ? 'country' : 'countries'}</p>
    </>
  )
}

const RINGS = ['#0a7268', '#449d83', '#744758']

function GenreCard({ stats }: { stats: Stats }) {
  return (
    <>
      <svg className="rings" viewBox="0 0 200 200" aria-hidden="true">
        {stats.genres.map((g, i) => {
          const r = 86 - i * 24
          return (
            <g key={g.name} transform="rotate(-90 100 100)">
              <circle cx="100" cy="100" r={r} stroke="#f1dce1" />
              <circle
                className="fill" cx="100" cy="100" r={r} stroke={RINGS[i]} pathLength={100}
                strokeDasharray={`${(g.n / stats.shows) * 100} 100`} style={later(i)}
              />
            </g>
          )
        })}
      </svg>
      <strong className="big words">{stats.genres[0].name}</strong>
      <p>your top genre</p>
      <ul className="tally">
        {stats.genres.map((g, i) => (
          <li key={g.name} style={later(i)}>
            <i style={{ background: RINGS[i] }} />
            {g.name} <span>{shows(g.n)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function EraCard({ stats }: { stats: Stats }) {
  const most = Math.max(...stats.decades.map((d) => d.n))
  const top = stats.decades.find((d) => d.n === most)!
  return (
    <>
      <ul className="bars">
        {stats.decades.map((d, i) => (
          <li key={d.year} className={d === top ? 'top' : undefined}>
            <span>{d.n || ''}</span>
            <i style={{ height: `${Math.max(8, (d.n / most) * 180)}px`, ...later(i, 0.2) }} />
            <small>{d.year}s</small>
          </li>
        ))}
      </ul>
      <strong className="big">{top.year}s</strong>
      <p>your era</p>
    </>
  )
}

const small = (show: Show) => <Poster show={show} season={show.seasons[0] ?? { number: 1, episodes: [] }} />

function StarsCard({ stats }: { stats: Stats }) {
  return (
    <>
      <strong className="big">
        <Count to={stats.five.length} />
      </strong>
      <p>five-star {stats.five.length === 1 ? 'show' : 'shows'}</p>
      <ul className="shelf">
        {stats.five.slice(0, 6).map((s, i) => (
          <li key={s.id} style={later(i, 0.25)}>
            {small(s)}
            <small>★★★★★</small>
          </li>
        ))}
      </ul>
      <p className="then">
        <b>{stats.finished.length}</b> finished
      </p>
      <ul className="tiles">
        {stats.finished.slice(0, 14).map((s, i) => (
          <li key={s.id} style={later(i, 0.1)}>
            {small(s)}
          </li>
        ))}
      </ul>
    </>
  )
}

function TogetherCard({ both, name, year }: { both: Show[]; name: string; year: number }) {
  return (
    <>
      <p>
        {name} &amp; you · {year}
      </p>
      <strong className="big">
        <Count to={both.length} />
      </strong>
      <p>{both.length === 1 ? 'show' : 'shows'} you both watched</p>
      <ul className="shelf">
        {both.slice(0, 9).map((s, i) => (
          <li key={s.id} style={later(i, 0.2)}>
            {small(s)}
          </li>
        ))}
      </ul>
    </>
  )
}

/** A place for every show of the goal, filled one by one. A big goal shows the first thirty places. */
function GoalCard({ done, goal, year }: { done: Show[]; goal: number; year: number }) {
  const places = Math.min(goal, 30)
  return (
    <>
      <p>{done.length >= goal ? `${year} goal reached` : `your ${year} goal`}</p>
      <strong className="big">
        <Count to={done.length} /> / {goal}
      </strong>
      <p>{goal === 1 ? 'show' : 'shows'}</p>
      <ul className={places > 12 ? 'slots many' : 'slots'}>
        {Array.from({ length: places }, (_, i) => (
          <li key={i}>{done[i] && <div style={later(i, 0.28)}>{small(done[i])}</div>}</li>
        ))}
      </ul>
    </>
  )
}

/** Every badge earned so far, not only this year's: the day one was earned is not kept. */
function BadgesCard({ earned, worn }: { earned?: Badge[]; worn?: string }) {
  if (!earned) return <Dots />
  // The one worn leads; without one, the last in the list, where the harder ones are.
  const lead = earned.find((b) => b.id === worn) ?? earned[earned.length - 1]
  if (!lead) return null
  return (
    <>
      <span className="medal lead">
        <BadgeIcon icon={lead.icon} />
      </span>
      <strong className="lead-name">{lead.name}</strong>
      <p>
        <Count to={earned.length} /> {earned.length === 1 ? 'badge' : 'badges'} so far
      </p>
      <ul className="badges">
        {earned
          .filter((b) => b !== lead)
          .slice(0, 11)
          .map((b, i) => (
            <li key={b.id} style={{ animationDelay: `${1.1 + i * 0.18}s` }}>
              <span className="medal">
                <BadgeIcon icon={b.icon} />
              </span>
              <strong>{b.name}</strong>
            </li>
          ))}
      </ul>
    </>
  )
}

function ShareCard({ year, stats }: { year: number; stats: Stats }) {
  // Made ahead of the tap: iPhone only allows sharing right after one.
  const [file, setFile] = useState<File | null>(null)
  useEffect(() => {
    let on = true
    shareCard(year, stats).then((made) => on && setFile(made))
    return () => {
      on = false
    }
  }, [year, stats])
  return (
    <>
      <p>my {year} in shows</p>
      <strong className="big">{duration(stats.minutes) || '–'}</strong>
      <p>watched</p>
      <ul className="tally plain">
        <li>
          Shows <span>{stats.shows}</span>
        </li>
        {!!stats.countries.length && (
          <li>
            Countries <span>{stats.countries.length}</span>
          </li>
        )}
        {stats.genres[0] && (
          <li>
            Top genre <span>{stats.genres[0].name}</span>
          </li>
        )}
      </ul>
      <button className="watched" disabled={!file} onClick={() => file && saveFile(file)}>
        Save image
      </button>
    </>
  )
}

export function Recap({ store, library, year, onPicked, onClose }: Props) {
  const own = [...new Set(everMine(library).map((w) => w.showId))]
  const all = library.shows.filter((s) => own.includes(s.id))
  const [picks, setPicks] = useState<number[]>(() =>
    (library.picks?.length ? library.picks : watchedIn(everMine(library), year)).filter((id) => own.includes(id)),
  )
  const [stats, setStats] = useState<Stats>()
  // Asked for while the shows are being ticked, so it is there by the time its card is.
  const today = utcDate(new Date())
  const badges = useBadges(store, library, today, true)
  const earned = badges.value?.filter((b) => b.have >= b.need)
  // The goal of the year looked back on, which in January is last year's.
  const goal = year === new Date().getFullYear() ? library.goal : library.lastGoal
  const [busy, setBusy] = useState(false)
  const [at, setAt] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  // The card a tap is gliding to. Until it arrives, the scroll passes others that must not light up.
  const heading = useRef<number | null>(null)

  async function show() {
    setBusy(true)
    onPicked(picks)
    const chosen = all.filter((s) => picks.includes(s.id))
    // Without the details a show still counts, only not on the map or the rings.
    const facts = await store.about(picks).catch(() => ({}) as Record<number, never>)
    const full = chosen.map((s) => ({ ...s, ...facts[s.id] }))
    setStats(recapStats(library, full, utcDate(new Date()), year))
  }

  const close = (
    <button className="top-button" onClick={onClose}>
      Close
    </button>
  )

  if (!stats) {
    return (
      <main className="screen recap-pick">
        <header className="nav">
          <h1>Your {year}</h1>
          {close}
        </header>
        {busy ? (
          <Dots />
        ) : (
          <>
            <p className="none">Untick anything you didn’t watch in {year}.</p>
            <ul className="four picks">
              {all.map((s) => (
                <li key={s.id}>
                  <button
                    aria-label={s.name}
                    aria-pressed={picks.includes(s.id)}
                    onClick={() => setPicks((now) => (now.includes(s.id) ? now.filter((x) => x !== s.id) : [...now, s.id]))}
                  >
                    {small(s)}
                  </button>
                </li>
              ))}
            </ul>
            <button className="watched go" disabled={!picks.length} onClick={show}>
              Show my {year}
            </button>
          </>
        )}
      </main>
    )
  }

  const both = library.partnerName ? together(library, picks, year) : []
  const cards: [string, ReactNode][] = [
    ...(stats.countries.length ? [['map', <MapCard stats={stats} />] as [string, ReactNode]] : []),
    ...(stats.genres.length ? [['genre', <GenreCard stats={stats} />] as [string, ReactNode]] : []),
    ...(stats.decades.length ? [['era', <EraCard stats={stats} />] as [string, ReactNode]] : []),
    ['stars', <StarsCard stats={stats} />],
    ...(both.length
      ? [['together', <TogetherCard both={both} name={library.partnerName ?? 'Partner'} year={year} />] as [string, ReactNode]]
      : []),
    ...(goal
      ? [['goal', <GoalCard done={showsFinishedIn(library.shows, everMine(library), year)} goal={goal} year={year} />] as [string, ReactNode]]
      : []),
    ...(badges.failed || earned?.length === 0 ? [] : [['badges', <BadgesCard earned={earned} worn={library.badge?.id} />] as [string, ReactNode]]),
    ['share', <ShareCard year={year} stats={stats} />],
  ]
  const go = (i: number) => {
    const to = Math.max(0, Math.min(cards.length - 1, i))
    if (to === at) return
    heading.current = to
    setAt(to)
    track.current?.scrollTo?.({ left: to * track.current.clientWidth, behavior: still() ? 'auto' : 'smooth' })
  }

  return (
    <main className="recap">
      <header>
        <div className="steps">
          {cards.map(([key], i) => (
            <button key={key} aria-label={`Card ${i + 1}`} aria-current={i === at} onClick={() => go(i)} />
          ))}
        </div>
        {close}
      </header>
      <div
        className="track"
        ref={track}
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget
          if (!clientWidth) return
          if (heading.current === null) setAt(Math.round(scrollLeft / clientWidth))
          else if (Math.abs(scrollLeft - heading.current * clientWidth) < 2) heading.current = null
        }}
        // A finger takes over from the glide.
        onTouchStart={() => (heading.current = null)}
      >
        {cards.map(([key, card], i) => (
          // A card is drawn only while on screen, so its movement plays when it arrives.
          // As in stories: the left third goes back, the rest goes on.
          <section
            key={key}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) return
              const { left, width } = e.currentTarget.getBoundingClientRect()
              go(e.clientX - left < width / 3 ? i - 1 : i + 1)
            }}
          >
            {i === at && card}
          </section>
        ))}
      </div>
    </main>
  )
}
