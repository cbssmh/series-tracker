import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { sampleStore } from './data/sampleStore'
import { forgetSuggestions, supabaseStore } from './data/supabaseStore'
import { Home } from './ui/Home'
import { Login } from './ui/Login'
import { Splash } from './ui/Splash'
import { OFFLINE } from './ui/useLibrary'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const db = url && key ? createClient(url, key) : null
const sample = db ? null : sampleStore()

// Where supabase-js keeps the sign-in. Still there without a session: it was not given up, the server was out of reach.
const SIGN_IN = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : ''
function keptSignIn() {
  try {
    return !!localStorage.getItem(SIGN_IN)
  } catch {
    return false
  }
}

/** Whether the phone has a connection. If it comes back while the app is `stuck` without one, starts over. */
function useOnline(stuck: MutableRefObject<boolean>) {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => {
      if (navigator.onLine && stuck.current) location.reload()
      else setOnline(navigator.onLine)
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

export function App() {
  // undefined: still checking, null: signed out
  const [userId, setUserId] = useState<string | null | undefined>(undefined)

  // True once the first screen has something to show.
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    if (!db) return
    const { data } = db.auth.onAuthStateChange((event, session) => {
      setUserId(session?.user.id ?? null)
      if (!session) setReady(false)
      if (event === 'SIGNED_OUT') forgetSuggestions()
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const store = useMemo(() => (db && userId ? supabaseStore(db, userId) : sample), [userId])

  const stuck = useRef(false)
  const online = useOnline(stuck)
  // Nobody can sign in without a connection, so say that instead of asking them to.
  const offline = !!db && typeof userId !== 'string' && (!online || (userId === null && keptSignIn()))
  stuck.current = offline
  const signedOut = !!db && userId === null
  const page = offline ? (
    <main>
      <p className="empty">{OFFLINE}</p>
      <button className="drop" onClick={() => location.reload()}>
        Try again
      </button>
    </main>
  ) : db && userId === undefined ? null : signedOut ? (
      <Login db={db!} />
    ) : (
      <Home store={store!} onReady={onReady} onSignOut={db ? () => db.auth.signOut() : undefined} />
    )
  return (
    <>
      {page}
      <Splash done={ready || signedOut || offline} />
    </>
  )
}
