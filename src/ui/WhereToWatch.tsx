import { useEffect, useState } from 'react'
import { brief, countries, type Providers } from '../data/providers'
import type { Store } from '../data/types'

/** A few quiet lines at the foot of the screen. Extra information, so a failure just leaves it out. */
export function WhereToWatch({ store, showId, season }: { store: Store; showId: number; season: number }) {
  const key = `${showId}/${season}`
  const [got, setGot] = useState<{ key: string; data: Providers | null }>()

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
  return (
    <div className="watch-at">
      {found?.length === 0 && <p>No streaming info</p>}
      {found?.map((country) => {
        const { stream, rent } = data![country]
        const label = here.length > 1 ? `${country} ` : ''
        return (
          <div key={country}>
            {stream.length > 0 && (
              <p>
                <b>{label}Stream</b> {brief(stream)}
              </p>
            )}
            {rent.length > 0 && (
              <p>
                <b>{label}Rent/Buy</b> {brief(rent)}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
