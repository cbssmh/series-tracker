import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { sampleStore } from './data/sampleStore'
import { forgetSuggestions, supabaseStore } from './data/supabaseStore'
import { Home } from './ui/Home'
import { Login } from './ui/Login'
import { Splash } from './ui/Splash'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const db = url && key ? createClient(url, key) : null
const sample = db ? null : sampleStore()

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

  const signedOut = !!db && userId === null
  const page =
    db && userId === undefined ? null : signedOut ? (
      <Login db={db!} />
    ) : (
      <Home store={store!} onReady={onReady} onSignOut={db ? () => db.auth.signOut() : undefined} />
    )
  return (
    <>
      {page}
      <Splash done={ready || signedOut} />
    </>
  )
}
