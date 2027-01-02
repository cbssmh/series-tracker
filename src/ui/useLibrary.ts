import { useEffect, useRef, useState } from 'react'
import type { Library, Store } from '../data/types'

export const OFFLINE = 'No internet connection.'
const notLoaded = () => (navigator.onLine ? 'Could not load your shows.' : OFFLINE)

export type Save = (work: () => Promise<void>, change: (now: Library) => Library) => void

/** Gets the records from the store and puts changes back. `onResume` runs when the app comes back to the front. */
export function useLibrary(store: Store, onResume: () => void) {
  const [library, setLibrary] = useState<Library | null>(null)
  const [error, setError] = useState('')
  // Saves run one after another; `pending` counts the ones not finished yet.
  const queue = useRef(Promise.resolve())
  const pending = useRef(0)
  const latest = useRef(0)
  const resumed = useRef(onResume)
  resumed.current = onResume
  const reload = () => {
    const turn = ++latest.current
    // A slower, older answer must not overwrite a newer one.
    return store.load().then((next) => {
      // While something is still being saved, the screen is ahead of the server.
      if (turn === latest.current && !pending.current) setLibrary(next)
    })
  }
  const refreshing = useRef(false)
  // Runs behind the screen; a failure just leaves what is already shown.
  async function refresh() {
    if (refreshing.current) return
    refreshing.current = true
    try {
      if (await store.refresh()) await reload()
    } catch {
      /* try again next time */
    }
    refreshing.current = false
  }
  useEffect(() => {
    reload()
      .then(refresh)
      .catch((e) =>
        setError(e?.message === 'not-allowed' ? 'This account is not on the allowed list.' : notLoaded()),
      )
    // A home-screen app stays open for days, so catch up whenever it comes back.
    const resume = () => {
      if (document.visibilityState !== 'visible') return
      resumed.current()
      reload().then(refresh).catch(() => {})
    }
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [store])

  /** The screen shows the change at once; saving follows behind. */
  function save(work: () => Promise<void>, change: (now: Library) => Library) {
    if (!pending.current) setError('')
    pending.current++
    setLibrary((now) => now && change(now))
    queue.current = queue.current.then(async () => {
      let notSaved = false
      try {
        await work()
      } catch {
        notSaved = true
      }
      pending.current--
      if (notSaved) setError('Could not save. Try again.')
      if (pending.current) return
      // Also puts the screen right again after a failed save.
      try {
        await reload()
      } catch {
        setError('Could not load your shows.')
      }
    })
  }

  function retry() {
    setError('')
    reload()
      .then(refresh)
      .catch(() => setError(notLoaded()))
  }

  return { library, error, save, retry }
}
