import { useEffect } from 'react'

/** Marks the page once it has moved, for the top bar to show its glass. */
export function useScrolled() {
  useEffect(() => {
    const mark = () => document.documentElement.classList.toggle('scrolled', window.scrollY > 4)
    mark()
    addEventListener('scroll', mark, { passive: true })
    return () => removeEventListener('scroll', mark)
  }, [])
}
