import { dayLabel, diary, finishedSeasons } from '../data/progress'
import type { Library } from '../data/types'
import { Poster } from './Poster'

const stars = (rating: number) => '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '')

type Props = { library: Library; onOpen: (showId: number, season: number) => void }

export function My({ library, onOpen }: Props) {
  const shelf = finishedSeasons(library.shows, library.mine)
  const days = diary(library.mine)
  return (
    <main className="screen">
      <header>
        <h1>Finished seasons</h1>
      </header>
      {!shelf.length && <p className="none">Seasons you finish show up here.</p>}
      <ul className="shelf">
        {shelf.map(({ show, season }) => {
          const review = library.reviews.find((r) => r.mine && r.showId === show.id && r.season === season.number)
          return (
            <li key={`${show.id}/${season.number}`}>
              <button aria-label={`${show.name} season ${season.number}`} onClick={() => onOpen(show.id, season.number)}>
                <Poster show={show} season={season} />
                <span>{review ? stars(review.rating) : 'Rate ★'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <header>
        <h1>Diary</h1>
      </header>
      {!days.length && <p className="none">Episodes you check off show up here.</p>}
      {days.map(({ day, entries }) => (
        <section key={day.getTime()} className="day">
          <h3>{dayLabel(day, new Date())}</h3>
          <ul>
            {entries.map((w) => {
              const show = library.shows.find((s) => s.id === w.showId)
              if (!show) return null
              const mine = library.reactions.find(
                (r) => r.mine && r.showId === w.showId && r.season === w.season && r.episode === w.episode,
              )
              return (
                <li key={`${w.showId}/${w.season}/${w.episode}`}>
                  <button onClick={() => onOpen(w.showId, w.season)}>
                    <span>{show.name}</span>
                    <small>
                      S{w.season} E{w.episode}
                    </small>
                    <span className="mark">{mine?.emoji}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </main>
  )
}
