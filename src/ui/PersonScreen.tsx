import type { Found, Store } from '../data/types'
import { Dots } from './Dots'
import { PosterList } from './PosterList'
import { useAsked } from './useAsked'
import { BackButton } from './BackButton'

type Props = { store: Store; id: number; name: string; onPick: (show: Found) => void; onBack: () => void }

export function PersonScreen({ store, id, name, onPick, onBack }: Props) {
  const { value, failed, retry } = useAsked(() => store.credits(id), id)
  return (
    <main className="screen">
      <header className="nav">
        <h1>{name}</h1>
        <BackButton onClick={onBack} />
      </header>
      {failed ? (
        <>
          <p className="empty">Could not load their shows.</p>
          <button className="drop" onClick={retry}>
            Try again
          </button>
        </>
      ) : !value ? (
        <Dots />
      ) : value.length ? (
        <PosterList every shows={value} onPick={onPick} />
      ) : (
        <p className="empty">No other series listed.</p>
      )}
    </main>
  )
}
