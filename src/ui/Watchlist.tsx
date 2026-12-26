import { dismissed } from '../data/optimistic'
import type { Library, Store } from '../data/types'
import { Poster } from './Poster'
import type { Save } from './useLibrary'

type Props = {
  library: Library
  store: Store
  save: Save
  /** Sent shows already uncovered on this phone. */
  uncovered: Set<string>
  onUncover: (id: number) => void
  openShow: (id: number) => void
}

export function Watchlist({ library, store, save, uncovered, onUncover, openShow }: Props) {
  const sentToMe = library.inbox ?? []
  const from = library.partnerName ?? 'Partner'
  return (
    <>
      {!sentToMe.length && !library.watchlist?.length && (
        <p className="empty">Tap “Watch later” on a show to keep it here.</p>
      )}
      <ul className="four done">
        {/* What the other person sent comes first, covered until tapped, and stays until added or dismissed. */}
        {sentToMe.map((s) => {
          const open = uncovered.has(String(s.id))
          return (
            <li key={s.id} className={open ? 'sent open' : 'sent'}>
              <button
                aria-label={open ? s.name : `${from} sent you a show`}
                onClick={() => (open ? openShow(s.id) : onUncover(s.id))}
              >
                <span className="art">
                  <Poster show={s} season={{ number: 1, episodes: [] }} />
                </span>
              </button>
              {open && (
                <button
                  className="dismiss"
                  aria-label={`Dismiss ${s.name}`}
                  onClick={() => save(() => store.dismissRecommendation(s.id), (now) => dismissed(now, s.id))}
                >
                  ×
                </button>
              )}
              <small>{from} sent</small>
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
  )
}
