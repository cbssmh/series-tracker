import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { homeScreenApp } from './useEdgeSwipe'

/**
 * Screens as a stack, each coming back where it was scrolled to. In a browser the stack is
 * kept in history, so the browser's own back works; the iPhone home screen app keeps it here.
 */
export function useStack<T extends { at: string }>(root: T) {
  const [stack, setStack] = useState<T[]>([root])
  const scrolls = useRef<number[]>([])
  // Set while history is still walking back to its first entry; holds what belongs there.
  const next = useRef<T[] | null>(null)
  const [own] = useState(homeScreenApp)

  const write = (screens: T[]) => {
    if (own) return
    history.replaceState({ stack: screens.slice(0, 1) }, '')
    for (let i = 2; i <= screens.length; i++) history.pushState({ stack: screens.slice(0, i) }, '')
  }

  useEffect(() => {
    history.scrollRestoration = 'manual'
    history.replaceState({ stack: [root] }, '')
    const pop = (event: PopStateEvent) => {
      if (next.current) {
        write(next.current)
        next.current = null
      } else if (event.state?.stack) setStack(event.state.stack)
    }
    addEventListener('popstate', pop)
    return () => removeEventListener('popstate', pop)
  }, [])

  const top = stack[stack.length - 1]
  useLayoutEffect(() => {
    window.scrollTo(0, scrolls.current[stack.length - 1] ?? 0)
  }, [stack.length, top.at])

  return {
    stack,
    top,
    push(screen: T) {
      scrolls.current[stack.length - 1] = window.scrollY
      scrolls.current[stack.length] = 0
      const screens = [...stack, screen]
      if (next.current) next.current = screens
      else if (!own) history.pushState({ stack: screens }, '')
      setStack(screens)
    },
    /** Changes the screen on top without adding to the way back. */
    replace(screen: T) {
      const screens = [...stack.slice(0, -1), screen]
      history.replaceState({ stack: screens }, '')
      setStack(screens)
    },
    back() {
      if (own) setStack((now) => (now.length > 1 ? now.slice(0, -1) : now))
      else history.back()
    },
    /** Starts over, as a tab does. */
    reset(...screens: T[]) {
      scrolls.current = []
      const depth = own ? 0 : (history.state?.stack?.length ?? 1) - 1
      if (next.current) next.current = screens
      else if (depth > 0) {
        next.current = screens
        history.go(-depth)
      } else write(screens)
      setStack(screens)
    },
  }
}
