import { useEffect, useRef } from 'react'

/** An iPhone app opened from the home screen. */
export const homeScreenApp = () => (navigator as Navigator & { standalone?: boolean }).standalone === true

const EDGE = 24 // how close to the left side the finger must start
const FAR = 60 // how far right it must travel

/** Something under the finger that can still be scrolled back takes the swipe first. */
function scrollsBack(from: EventTarget | null): boolean {
  for (let el = from instanceof Element ? from : null; el; el = el.parentElement) if (el.scrollLeft > 0) return true
  return false
}

/**
 * The home screen app keeps no browser history, because iOS would slide in a saved picture
 * of the last page, often a blank one. So the swipe from the left edge is read here.
 */
export function useEdgeSwipe(onBack: () => void) {
  const back = useRef(onBack)
  back.current = onBack
  useEffect(() => {
    if (!homeScreenApp()) return
    let start: { x: number; y: number } | null = null
    const down = (event: TouchEvent) => {
      const [t] = event.touches
      start = event.touches.length === 1 && t.clientX <= EDGE && !scrollsBack(event.target) ? { x: t.clientX, y: t.clientY } : null
    }
    const up = (event: TouchEvent) => {
      const [t] = event.changedTouches
      if (start && t.clientX - start.x >= FAR && t.clientX - start.x > 1.5 * Math.abs(t.clientY - start.y)) back.current()
      start = null
    }
    const cancel = () => (start = null)
    addEventListener('touchstart', down, { passive: true })
    addEventListener('touchend', up, { passive: true })
    addEventListener('touchcancel', cancel, { passive: true })
    return () => {
      removeEventListener('touchstart', down)
      removeEventListener('touchend', up)
      removeEventListener('touchcancel', cancel)
    }
  }, [])
}
