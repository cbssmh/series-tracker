import { useEffect, useState } from 'react'
import cat from '../assets/cat.webp?inline'
import eyesClosed from '../assets/cat-eyes-closed.webp?inline'

/** A load quicker than this shows no cat at all. */
export const WAIT = 300
const FADE = 280

/** The page already shows the cat on a real launch (see vite.config.ts); it is read before React replaces it. */
const onScreen = () => document.querySelector('.splash.boot') !== null

/** The cat over the whole screen while the app gets its first data. */
export function Splash({ done }: { done: boolean }) {
  const [boot, setBoot] = useState(onScreen)
  // A cat already on screen is carried on, not taken away for the wait.
  const [phase, setPhase] = useState<'wait' | 'show' | 'leave' | 'gone'>(boot ? 'show' : 'wait')

  useEffect(() => {
    if (done) {
      // Nothing is held back: the screen is already drawn underneath while the cat fades.
      setPhase((now) => (now === 'wait' || now === 'gone' ? 'gone' : 'leave'))
      return
    }
    // Loading again (signing in after signing out) earns the cat again.
    setPhase((now) => (now === 'gone' ? 'wait' : now))
    const timer = setTimeout(() => setPhase((now) => (now === 'wait' ? 'show' : now)), WAIT)
    return () => clearTimeout(timer)
  }, [done])

  // Only the first cat was already there; a later one comes in as usual.
  useEffect(() => {
    if (phase === 'gone') setBoot(false)
  }, [phase])

  useEffect(() => {
    if (phase !== 'leave') return
    const timer = setTimeout(() => setPhase('gone'), FADE)
    return () => clearTimeout(timer)
  }, [phase])

  if (phase === 'wait' || phase === 'gone') return null
  return (
    <div className={['splash', boot && 'boot', phase === 'leave' && 'leaving'].filter(Boolean).join(' ')} aria-hidden="true">
      <div className="cat">
        <img src={cat} alt="" />
        <img className="closed" src={eyesClosed} alt="" />
      </div>
      <div className="dots">
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}
