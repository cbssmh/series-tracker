import type { Library } from '../data/types'
import { Poster } from './Poster'

type Props = { library: Library; openShow: (id: number) => void }

export function Watchlist({ library, openShow }: Props) {
  return (
    <>
      {!library.watchlist?.length && <p className="empty">Tap “Watch later” on a show to keep it here.</p>}
      <ul className="four done">
        {library.watchlist?.map((s) => (
          <li key={s.id}>
            <button aria-label={s.name} onClick={() => openShow(s.id)}>
              <Poster show={s} season={{ number: 1, episodes: [] }} width={342} />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
