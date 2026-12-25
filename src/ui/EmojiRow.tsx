import { EMOJIS, type Emoji } from '../data/types'

type Props = { label: string; chosen?: Emoji; onPick: (emoji: Emoji) => void }

export function EmojiRow({ label, chosen, onPick }: Props) {
  return (
    <div className="emojis" role="group" aria-label={label}>
      {EMOJIS.map((emoji) => (
        <button key={emoji} aria-pressed={emoji === chosen} onClick={() => onPick(emoji)}>
          {emoji}
        </button>
      ))}
    </div>
  )
}
