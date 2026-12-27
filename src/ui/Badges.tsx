import { useState } from 'react'
import type { Badge } from '../data/records'
import type { Worn } from '../data/types'
import { Dots } from './Dots'
import { Sheet } from './Sheet'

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

/** A profile's title with the worn medal beside it; a tap on either shows the badge. The same on either profile. */
export function WornBadge({ title, badge, who }: { title: string; badge: Worn; who?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="worn" aria-label={`${title}, wearing ${badge.label}`} onClick={() => setOpen(true)}>
        {title}
        <BadgeIcon icon={badge.icon} />
      </button>
      {open && (
        <Sheet label={who ? `${who} the ${badge.label}` : badge.label} className="award titled" onClose={() => setOpen(false)}>
          <div className="sheet-top">
            <span />
            <button className="confirm" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
          <span className="medal">
            <BadgeIcon icon={badge.icon} />
          </span>
          <p className="epithet">
            {who ? (
              <>
                {who} <strong>the {badge.label}</strong>
              </>
            ) : (
              <strong>{badge.label}</strong>
            )}
          </p>
        </Sheet>
      )}
    </>
  )
}

const NEXT = 3
const earned = (b: Badge) => b.have >= b.need
const progress = (b: Badge) => `${b.have.toLocaleString('en-US')} / ${b.need.toLocaleString('en-US')}`

/** Medals three across; what each takes is behind a tap. */
export function BadgeList({ badges, failed, onRetry, worn, onWear }: Props) {
  const [openId, setOpenId] = useState<string>()
  const [every, setEvery] = useState(false)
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
  // Every earned one, then the three closest to being earned; the others wait behind a tap.
  const close = (b: Badge) => b.have / b.need
  const next = all
    .filter((b) => !earned(b))
    .sort((a, b) => close(b) - close(a) || a.need - a.have - (b.need - b.have))
  const got = all.filter(earned)
  // A worn one that is no longer earned stays in sight, to be taken off.
  const kept = next.filter((b, i) => i < NEXT || b.id === worn?.id)
  const shown = [...got, ...(every ? next : kept)]
  const more = next.length - kept.length
  return (
    <>
      <ul className="badges">
        {shown.map((b) => (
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
      {more > 0 && (
        <button className="drop" aria-expanded={every} onClick={() => setEvery(!every)}>
          {every ? 'Show less' : `Show all ${all.length}`}
        </button>
      )}
      {open &&
        <Sheet label={open.name} className="award" onClose={() => setOpenId(undefined)}>
          <div className="sheet-top">
            <span />
            <strong>{open.name}</strong>
            <button className="confirm" onClick={() => setOpenId(undefined)}>
              Done
            </button>
          </div>
          <span className={earned(open) ? 'medal' : 'medal locked'}>
            <BadgeIcon icon={open.icon} />
          </span>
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
        </Sheet>
      }
    </>
  )
}
