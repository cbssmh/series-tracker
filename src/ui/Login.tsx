import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'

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
    </form>
  )
}
