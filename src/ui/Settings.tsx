import { useEffect, useState } from 'react'
import tmdb from '../assets/tmdb.png'
import { toCsv, type Backup } from '../data/export'
import type { Store } from '../data/types'
import { saveFile } from './saveFile'
import { BackButton } from './BackButton'

type Props = { store: Store; onBack: () => void; onSignOut?: () => void }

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
      <header className="nav">
        <h1>Settings</h1>
        <BackButton onClick={onBack} />
      </header>
      <div className="settings">
        <button
          disabled={!backup}
          onClick={() => backup && saveFile(new File([toCsv(backup)], `series-tracker-${day}.csv`, { type: 'text/csv' }))}
        >
          Export CSV <small>to read</small>
        </button>
        <button
          disabled={!backup}
          onClick={() =>
            backup &&
            saveFile(new File([JSON.stringify(backup, null, 2)], `series-tracker-${day}.backup.json`, { type: 'application/json' }))
          }
        >
          Export JSON <small>full backup</small>
        </button>
        {failed && (
          <p role="alert">
            Could not read your data. <button onClick={load}>Try again</button>
          </p>
        )}
      </div>
      {onSignOut && (
        <button className="drop" onClick={onSignOut}>
          Sign out
        </button>
      )}
      <footer className="credits">
        <img src={tmdb} alt="TMDB" />
        <p className="credit">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        <p className="credit">Streaming data: JustWatch</p>
      </footer>
    </main>
  )
}
