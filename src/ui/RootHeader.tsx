import { useEffect, useState, type ReactNode } from 'react'

/** A tab's large title. Once it has scrolled away, a small one with the same buttons stays on top. */
export function RootHeader({ className, children }: { className: string; children: ReactNode }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    // The large title's own row is 44px; past that it is under the clock.
    const mark = () => setGone(window.scrollY > 44)
    mark()
    addEventListener('scroll', mark, { passive: true })
    return () => removeEventListener('scroll', mark)
  }, [])
  return (
    <>
      <header className={className}>{children}</header>
      {gone && <header className={`${className} compact`}>{children}</header>}
    </>
  )
}
