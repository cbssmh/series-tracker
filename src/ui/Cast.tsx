import type { Person, Store } from '../data/types'
import { Dots } from './Dots'
import { useAsked } from './useAsked'

export function Cast({ store, showId, onPick }: { store: Store; showId: number; onPick: (person: Person) => void }) {
  const { value, failed, retry } = useAsked(() => store.cast(showId), showId)
  if (failed) {
    return (
      <>
        <p className="empty">Could not load the cast.</p>
        <button className="drop" onClick={retry}>
          Try again
        </button>
      </>
    )
  }
  if (!value) return <Dots />
  if (!value.length) return <p className="empty">No cast listed.</p>
  return (
    <ul className="cast">
      {value.map((p) => (
        <li key={p.id}>
          <button onClick={() => onPick(p)}>
            {p.photoUrl ? <img src={p.photoUrl} alt="" /> : <span className="face">{[...p.name][0]}</span>}
            <span>{p.name}</span>
            {p.role && <small>{p.role}</small>}
          </button>
        </li>
      ))}
    </ul>
  )
}
