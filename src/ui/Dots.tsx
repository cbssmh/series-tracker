/** Every wait after the first one looks like this: the three lights from under the cat. */
export function Dots() {
  return (
    <div className="dots waiting" role="status">
      <span className="sr">Loading…</span>
      <i />
      <i />
      <i />
    </div>
  )
}
