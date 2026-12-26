import { useState } from 'react'
import { createPortal } from 'react-dom'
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

const earned = (b: Badge) => b.have >= b.need
const progress = (b: Badge) => `${b.have.toLocaleString('en-US')} / ${b.need.toLocaleString('en-US')}`

/** Medals three across; what each takes is behind a tap. */
export function BadgeList({ badges, failed, onRetry, worn, onWear }: Props) {
  const [openId, setOpenId] = useState<string>()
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
  // Badges are counted afresh, so a worn one can stop being earned. It stays listed to be taken off.
  const all =
    worn && !badges.some((b) => b.id === worn.id)
      ? [...badges, { id: worn.id, name: worn.label, icon: worn.icon, how: 'Earned earlier', have: 0, need: 1 }]
      : badges
  const open = all.find((b) => b.id === openId)
  const wearing = !!open && worn?.id === open.id
  return (
    <>
      <ul className="badges">
        {/* Earned ones first; the order within each half stays put. */}
        {[...all].sort((a, b) => Number(earned(b)) - Number(earned(a))).map((b) => (
          <li key={b.id} className={earned(b) ? undefined : 'locked'}>
            <button aria-description={earned(b) ? 'Earned' : 'Locked'} onClick={() => setOpenId(b.id)}>
              <span className="medal">
                <BadgeIcon icon={b.icon} />
              </span>
              <strong>{b.name}</strong>
              {worn?.id === b.id ? <small className="on">Wearing</small> : !earned(b) && b.need > 1 && <small>{progress(b)}</small>}
            </button>
          </li>
        ))}
      </ul>
      {open &&
        createPortal(
          <div className="sheet-back" onClick={() => setOpenId(undefined)}>
            <div className="sheet award" role="dialog" aria-label={open.name} onClick={(e) => e.stopPropagation()}>
              <div className="sheet-top">
                <span />
                <span />
                <button className="confirm" onClick={() => setOpenId(undefined)}>
                  Done
                </button>
              </div>
              <span className={earned(open) ? 'medal' : 'medal locked'}>
                <BadgeIcon icon={open.icon} />
              </span>
              <strong>{open.name}</strong>
              <p className="sheet-note">
                {open.how}
                {!earned(open) && open.need > 1 && ` · ${progress(open)}`}
              </p>
              {(earned(open) || wearing) && (
                <button
                  className="forget"
                  onClick={() => {
                    onWear?.(wearing ? null : { id: open.id, label: open.name, icon: open.icon })
                    setOpenId(undefined)
                  }}
                >
                  {wearing ? 'Take off' : 'Wear on profile'}
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
