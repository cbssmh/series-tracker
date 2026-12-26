import { useEffect, useState } from 'react'
import { toCsv, type Backup } from '../data/export'
import type { Store } from '../data/types'

type Props = { store: Store; onBack: () => void; onSignOut?: () => void }

/** The share sheet where the phone has one (a home-screen app cannot download well), else a download. */
async function save(name: string, type: string, text: string) {
  const file = new File([text], name, { type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // closed the sheet
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

export function Settings({ store, onBack, onSignOut }: Props) {
  // Read on opening: iPhone only allows sharing right after a tap, with no waiting in between.
  const [backup, setBackup] = useState<Backup>()
  const [failed, setFailed] = useState(false)
  const load = () => {
    setFailed(false)
    store.export().then(setBackup, () => setFailed(true))
  }
  useEffect(load, [store])
  const day = backup?.exportedAt.slice(0, 10)

  return (
    <main className="screen">
      <header>
        <h1>Settings</h1>
        <button className="back" onClick={onBack}>
          ‹ Back
        </button>
      </header>
      <div className="settings">
        <button
          disabled={!backup}
          onClick={() => backup && save(`series-tracker-${day}.csv`, 'text/csv', toCsv(backup))}
        >
          Export CSV <small>to read</small>
        </button>
        <button
          disabled={!backup}
          onClick={() =>
            backup &&
            save(`series-tracker-${day}.backup.json`, 'application/json', JSON.stringify(backup, null, 2))
          }
        >
          Export JSON <small>full backup</small>
        </button>
        {failed && (
          <p role="alert">
            Could not read your data. <button onClick={load}>Try again</button>
          </p>
        )}
        {onSignOut && <button onClick={onSignOut}>Sign out</button>}
      </div>
      <header>
        <h1>Credits</h1>
      </header>
      <p className="credit">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      <p className="credit">Streaming data: JustWatch</p>
    </main>
  )
}
