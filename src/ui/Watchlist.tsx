import { openedRecommendation } from '../data/optimistic'
import type { Library, Show, Store } from '../data/types'
import { Poster } from './Poster'
import type { Save } from './useLibrary'

type Props = {
  library: Library
  store: Store
  save: Save
  /** Sent shows opened on this visit, which keep their mark until Home is left. */
  revealed: Show[]
  onReveal: (show: Show) => void
  openShow: (id: number) => void
}

export function Watchlist({ library, store, save, revealed, onReveal, openShow }: Props) {
  const sentToMe = [...revealed, ...(library.inbox ?? []).filter((s) => !revealed.some((r) => r.id === s.id))]
  return (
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
                    aria-label={open ? s.name : `${from} sent you a show`}
                    onClick={() => {
                      if (open) return openShow(s.id)
                      onReveal(s)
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
  )
}
