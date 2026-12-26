/** The same round glass button on every screen that was opened on top of another. */
export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="glass round" aria-label="Back" onClick={onClick}>
      ‹
    </button>
  )
}
