import { RootHeader } from './RootHeader'

/** One title that turns over: it names this list, and a tap shows the other. */
export function ListTitle({ name, other, fresh, onTurn }: { name: string; other: string; fresh?: boolean; onTurn: () => void }) {
  return (
    <RootHeader className="root lists">
      <h1>
        <button aria-label={`${name}. Switch to ${other}`} onClick={onTurn}>
          {name} <span aria-hidden="true">⇄</span>
          {fresh && <i className="new" aria-hidden="true" />}
        </button>
      </h1>
    </RootHeader>
  )
}
