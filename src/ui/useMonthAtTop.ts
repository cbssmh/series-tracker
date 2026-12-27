import { useEffect, useState } from 'react'

/** The diary month whose heading has gone up under the top bar; nothing while the first is in sight. */
export function useMonthAtTop(on: boolean): string | undefined {
  const [month, setMonth] = useState<string>()
  useEffect(() => {
    if (!on) return
    const mark = () => {
      // The bar is the clock's height and one 44px row under 12px of room.
      const inset = parseFloat(getComputedStyle(document.querySelector('main')!).paddingTop) || 0
      const gone = [...document.querySelectorAll<HTMLElement>('.diary-month > .month')].filter(
        (el) => el.getBoundingClientRect().bottom < inset + 44,
      )
      setMonth(window.scrollY > 4 ? gone.at(-1)?.textContent || undefined : undefined)
    }
    mark()
    addEventListener('scroll', mark, { passive: true })
    return () => {
      removeEventListener('scroll', mark)
      setMonth(undefined)
    }
  }, [on])
  return month
}
