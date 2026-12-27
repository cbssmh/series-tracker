import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Opens and closes by its height, so the rows below glide instead of jumping. */
export function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(open)
  // What it held while open is what folds away.
  const kept = useRef(children)
  if (open) kept.current = children
  if (open && !shown) setShown(true)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.inert = !open
    if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (!open) setShown(false)
      return
    }
    const full = { height: `${el.scrollHeight}px`, opacity: 1 }
    const none = { height: '0px', opacity: 0 }
    const move = el.animate(open ? [none, full] : [full, none], {
      duration: 280,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      fill: open ? 'none' : 'forwards',
    })
    if (!open) move.onfinish = () => setShown(false)
    return () => move.cancel()
  }, [open, shown])

  if (!open && !shown) return null
  return (
    <div className="unfold" ref={box}>
      {open ? children : kept.current}
    </div>
  )
}
