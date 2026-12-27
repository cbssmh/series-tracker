/** One title that turns over: it names this list, and a tap shows the other. */
export function ListTitle({ name, other, onTurn }: { name: string; other: string; onTurn: () => void }) {
  return (
    <header className="root lists">
      <h1>
        <button aria-label={`${name}. Switch to ${other}`} onClick={onTurn}>
          {name} <span aria-hidden="true">⇄</span>
        </button>
      </h1>
    </header>
  )
}
