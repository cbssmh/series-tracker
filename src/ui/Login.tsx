import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'

/** An iPhone browser tab. The Home Screen app keeps its own sign-in, so install comes first. */
function needsInstall() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const installed = 'standalone' in navigator && navigator.standalone === true
  return ios && !installed
}

export function Login({ db }: { db: SupabaseClient }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    const { error } = await db.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('password')),
    })
    setBusy(false)
    setError(error ? 'Could not sign in. Check your email and password.' : '')
  }

  return (
    <form className="login" onSubmit={submit}>
      <h2>Series Tracker</h2>
      <input name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="username" required />
      <input name="password" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required />
      <button className="watched" disabled={busy}>Sign in</button>
      {error && <p role="alert">{error}</p>}
      {needsInstall() && (
        <p className="install">
          Add it to your Home Screen first: <b>Share</b> → <b>Add to Home Screen</b>, then sign in from the icon.
        </p>
      )}
    </form>
  )
}
