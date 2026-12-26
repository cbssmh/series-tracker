import type { Badge } from '../data/records'
import type { Worn } from '../data/types'
import { Dots } from './Dots'

/** An emoji, an actor's initials, or their photo. */
export function BadgeIcon({ icon }: { icon: string }) {
  return icon.startsWith('http') ? (
    <img className="badge-icon" src={icon} alt="" />
  ) : (
    <span className="badge-icon" aria-hidden="true">
      {icon}
    </span>
  )
}

type Props = {
  badges?: Badge[]
  failed?: boolean
  onRetry: () => void
  worn?: Worn
  onWear?: (badge: Worn | null) => void
}

export function BadgeList({ badges, failed, onRetry, worn, onWear }: Props) {
  if (failed) {
    return (
      <>
        <p className="empty">Could not load your badges.</p>
        <button className="drop" onClick={onRetry}>
          Try again
        </button>
      </>
    )
  }
  if (!badges) return <Dots />
  const earned = (b: Badge) => b.have >= b.need
  return (
    <ul className="badges">
      {/* Earned ones first; the order within each half stays put. */}
      {[...badges].sort((a, b) => Number(earned(b)) - Number(earned(a))).map((b) => (
        <li key={b.id} className={earned(b) ? undefined : 'locked'}>
          <span className="medal">
            <BadgeIcon icon={b.icon} />
          </span>
          <span className="what">
            <strong>{b.name}</strong>
            <small>
              {b.how}
              {!earned(b) && b.need > 1 && ` · ${b.have.toLocaleString('en-US')} / ${b.need.toLocaleString('en-US')}`}
            </small>
            {!earned(b) && <progress value={b.have} max={b.need} />}
          </span>
          {earned(b) && (
            <button
              aria-label={`${worn?.id === b.id ? 'Take off' : 'Wear'} ${b.name}`}
              aria-pressed={worn?.id === b.id}
              onClick={() => onWear?.(worn?.id === b.id ? null : { id: b.id, label: b.name, icon: b.icon })}
            >
              {worn?.id === b.id ? 'Wearing' : 'Wear'}
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
