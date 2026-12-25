import { createClient } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'
import { sampleStore } from './data/sampleStore'
import { supabaseStore } from './data/supabaseStore'
import { Home } from './ui/Home'
import { Login } from './ui/Login'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const db = url && key ? createClient(url, key) : null
const sample = db ? null : sampleStore()

export function App() {
  // undefined: still checking, null: signed out
  const [userId, setUserId] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (!db) return
    const { data } = db.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const store = useMemo(() => (db && userId ? supabaseStore(db, userId) : sample), [userId])

  if (db && userId === undefined) return <p className="empty">Loading…</p>
  if (db && !userId) return <Login db={db} />
  return (
    <>
      <Home store={store!} />
      {db && (
        <button className="signout" onClick={() => db.auth.signOut()}>
          Sign out
        </button>
      )}
    </>
  )
}
