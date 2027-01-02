import { useEffect, useRef, useState, type PointerEvent } from 'react'
import cat from '../assets/cat.webp?inline'
import eyesClosed from '../assets/cat-eyes-closed.webp?inline'

/** Left alone this long, she dozes off. */
export const DOZE = 15000
const GRAVITY = 1800
const NEAR = 6 // a finger that moves less than this has tapped

type Float = { key: number; mark: string; left: number; top: number }
type Held = { x: number; y: number; sx: number; sy: number; last: number; moved: boolean }

const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/** A small cat under the suggestions, to be petted, picked up and put down. Nothing is recorded. */
export function Kiki() {
  const [shut, setShut] = useState(false)
  const [floats, setFloats] = useState<Float[]>([])
  const yard = useRef<HTMLDivElement>(null)
  const pet = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLSpanElement>(null)
  // Across the ground as a share of the room there is, and height above it.
  const at = useRef({ x: 0.9, y: 0 })
  const held = useRef<Held | null>(null)
  const asleep = useRef(false)
  const count = useRef(0)
  const frame = useRef(0)
  const timers = useRef<{ [name: string]: ReturnType<typeof setTimeout> | undefined }>({})

  function place() {
    const el = pet.current!
    el.style.left = `${at.current.x * (yard.current!.clientWidth - el.offsetWidth)}px`
    el.style.bottom = `${at.current.y}px`
  }

  function float(mark: string) {
    const el = pet.current!
    const key = ++count.current
    setFloats((now) => [...now, { key, mark, left: el.offsetLeft + el.offsetWidth * 0.75, top: el.offsetTop - 4 }])
    timers.current[`float${key}`] = setTimeout(() => setFloats((now) => now.filter((f) => f.key !== key)), 1200)
  }

  function blink(ms: number) {
    clearTimeout(timers.current.blink)
    setShut(true)
    timers.current.blink = setTimeout(() => !asleep.current && setShut(false), ms)
  }

  function wake() {
    asleep.current = false
    setShut(false)
    clearTimeout(timers.current.doze)
    clearInterval(timers.current.snore)
    timers.current.doze = setTimeout(() => {
      asleep.current = true
      setShut(true)
      timers.current.snore = setInterval(() => float('z'), 1600)
    }, DOZE)
  }

  const move = (frames: Keyframe[], duration: number) => {
    if (!still()) body.current?.animate?.(frames, { duration, easing: 'ease-out' })
  }

  function stroke() {
    blink(700)
    float('♥')
    move(
      [
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(0) scale(1.08, 0.9)' },
        { transform: 'translateY(-14px) scale(0.95, 1.06)' },
        { transform: 'translateY(0) scale(1)' },
      ],
      520,
    )
  }

  function land() {
    at.current.y = 0
    place()
    move([{ transform: 'scale(1.16, 0.82)' }, { transform: 'scale(0.95, 1.05)' }, { transform: 'scale(1)' }], 320)
    blink(240)
  }

  function fall() {
    if (still()) return land()
    let speed = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.max(0, Math.min(0.032, (now - last) / 1000))
      last = now
      speed += GRAVITY * dt
      at.current.y -= speed * dt
      if (at.current.y <= 0) return land()
      place()
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  function down(event: PointerEvent) {
    event.currentTarget.setPointerCapture?.(event.pointerId)
    cancelAnimationFrame(frame.current)
    wake()
    held.current = { ...at.current, sx: event.clientX, sy: event.clientY, last: event.clientX, moved: false }
  }

  function drag(event: PointerEvent) {
    const grip = held.current
    if (!grip) return
    const dx = event.clientX - grip.sx
    const dy = event.clientY - grip.sy
    if (Math.hypot(dx, dy) > NEAR) grip.moved = true
    if (!grip.moved) return
    const room = yard.current!.clientWidth - pet.current!.offsetWidth
    const high = yard.current!.clientHeight - pet.current!.offsetHeight
    at.current = { x: Math.max(0, Math.min(1, grip.x + dx / room)), y: Math.max(0, Math.min(high, grip.y - dy)) }
    place()
    // She swings behind the finger.
    const tilt = Math.max(-18, Math.min(18, (grip.last - event.clientX) * 2.5))
    grip.last = event.clientX
    if (!still()) body.current!.style.transform = `rotate(${tilt}deg) scale(0.96, 1.05)`
  }

  function up() {
    const grip = held.current
    if (!grip) return
    held.current = null
    body.current!.style.transform = ''
    wake()
    if (!grip.moved) stroke()
    // Tapped in mid-air, she still has to come down.
    if (grip.moved || grip.y > 0) fall()
  }

  useEffect(() => {
    place()
    wake()
    const loop = () => {
      timers.current.idle = setTimeout(() => {
        if (!asleep.current && !held.current) blink(160)
        loop()
      }, 3000 + Math.random() * 3000)
    }
    loop()
    addEventListener('resize', place)
    const pending = timers.current
    return () => {
      removeEventListener('resize', place)
      cancelAnimationFrame(frame.current)
      Object.values(pending).forEach(clearTimeout)
    }
  }, [])

  return (
    <div className="yard" ref={yard}>
      <button
        type="button"
        ref={pet}
        className={shut ? 'kiki shut' : 'kiki'}
        aria-label="Kiki"
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={up}
        onPointerCancel={up}
        // A keyboard or VoiceOver sends a click with no pointer before it.
        onClick={(event) => {
          if (event.detail) return
          wake()
          stroke()
        }}
      >
        <span ref={body}>
          <img src={cat} alt="" />
          <img className="closed" src={eyesClosed} alt="" />
        </span>
      </button>
      {floats.map((f) => (
        <i key={f.key} className={f.mark === 'z' ? 'float snore' : 'float'} style={{ left: f.left, top: f.top }} aria-hidden="true">
          {f.mark}
        </i>
      ))}
    </div>
  )
}
