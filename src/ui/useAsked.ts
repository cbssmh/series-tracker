import { useEffect, useState } from 'react'

/** Something fetched for the screen: the answer, or that it failed, and a way to ask again. */
export function useAsked<T>(ask: (() => Promise<T>) | undefined, key: string | number) {
  const [state, setState] = useState<{ key: string | number; value?: T; failed?: boolean }>({ key })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (!ask) return
    let current = true
    setState({ key })
    ask().then(
      (value) => current && setState({ key, value }),
      () => current && setState({ key, failed: true }),
    )
    return () => {
      current = false
    }
  }, [key, turn, !ask])
  const now = state.key === key ? state : { key }
  return { value: now.value, failed: !!now.failed, retry: () => setTurn((n) => n + 1) }
}
