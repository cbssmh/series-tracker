/** The same button on every screen that was opened on top of another. */
export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="top-button" aria-label="Back" onClick={onClick}>
      ‹
    </button>
  )
}
