import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { brief, countries, type Providers } from '../data/providers'
import type { Store } from '../data/types'

/**
 * One capsule naming the services, with the countries and rentals behind it.
 * Extra information, so a failure just leaves it out.
 */
export function WhereToWatch({ store, showId, season }: { store: Store; showId: number; season: number }) {
  const key = `${showId}/${season}`
  const [got, setGot] = useState<{ key: string; data: Providers | null }>()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let current = true
    store.providers(showId, season).then(
      (data) => current && setGot({ key, data }),
      () => current && setGot({ key, data: null }),
    )
    return () => {
      current = false
    }
  }, [store, showId, season, key])

  const data = got?.key === key ? got.data : undefined
  if (data === null) return null
  const here = countries()
  const found = data && here.filter((c) => data[c] && (data[c].stream.length > 0 || data[c].rent.length > 0))
  const streams = [...new Set(found?.flatMap((c) => data![c].stream))]
  const rents = [...new Set(found?.flatMap((c) => data![c].rent))]

  const line = streams.length ? brief(streams) : `Rent/Buy ${brief(rents)}`

  return (
    <div className="watch-at">
      {found?.length === 0 && <p>No streaming info</p>}
      {!!found?.length && (
        <button className="glass" aria-label={`Where to watch: ${line}`} onClick={() => setOpen(true)}>
          <span>{line}</span> <i aria-hidden="true">›</i>
        </button>
      )}
      {open &&
        createPortal(
          <div className="sheet-back" onClick={() => setOpen(false)}>
            <div className="sheet" role="dialog" aria-label="Where to watch" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-top">
                <span />
                <strong>Where to watch</strong>
                <button className="confirm" onClick={() => setOpen(false)}>
                  Done
                </button>
              </div>
              <dl className="offers">
                {found?.map((country) => {
                  const { stream, rent } = data![country]
                  const label = here.length > 1 ? `${country} ` : ''
                  return [
                    stream.length > 0 && (
                      <div key={`${country}-stream`}>
                        <dt>{label}Stream</dt>
                        <dd>{brief(stream, Infinity)}</dd>
                      </div>
                    ),
                    rent.length > 0 && (
                      <div key={`${country}-rent`}>
                        <dt>{label}Rent/Buy</dt>
                        <dd>{brief(rent, Infinity)}</dd>
                      </div>
                    ),
                  ]
                })}
              </dl>
              <p className="sheet-note">Streaming data: JustWatch</p>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
