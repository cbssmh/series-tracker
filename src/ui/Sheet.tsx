import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Props = { label: string; onClose: () => void; className?: string; children: ReactNode }

/** The panel that comes up from the bottom, and goes back down however it was closed. */
export function Sheet({ label, onClose, className, children }: Props) {
  const back = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = back.current!
    return () => slideAway(el)
  }, [])
  return createPortal(
    <div className="sheet-back" ref={back} onClick={onClose}>
      <div className="sheet-dim" />
      <div
        className={className ? `sheet ${className}` : 'sheet'}
        role="dialog"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** A still copy plays the way out, so closing never has to wait for it. */
function slideAway(el: HTMLElement) {
  if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const scrolled = (root: Element) => [...root.querySelectorAll('.sheet, .wheel')]
  const tops = scrolled(el).map((node) => node.scrollTop)
  const copy = el.cloneNode(true) as HTMLElement
  queueMicrotask(() => {
    // Still there means it was never closed.
    if (el.isConnected) return
    copy.inert = true
    copy.setAttribute('aria-hidden', 'true')
    copy.classList.add('leaving')
    document.body.append(copy)
    scrolled(copy).forEach((node, i) => (node.scrollTop = tops[i]))
    const timing = { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' as const }
    copy.querySelector('.sheet')!.animate({ transform: 'translateY(100%)' }, timing)
    copy.animate({ opacity: 0 }, timing).onfinish = () => copy.remove()
  })
}
