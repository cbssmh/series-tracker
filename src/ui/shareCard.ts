// The summary as a picture. Drawn by hand: posters come from another site and would taint the canvas.
import { DOTS, MAP } from '../data/worlddots'
import type { Recap } from '../data/recap'
import { duration } from '../data/progress'

export function shareCard(year: number, stats: Recap): Promise<File | null> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const c = canvas.getContext('2d')
  if (!c) return Promise.resolve(null)
  const text = (value: string, y: number, size: number, color = '#e8edf2', weight = 600) => {
    c.fillStyle = color
    c.font = `${weight} ${size}px -apple-system, system-ui, sans-serif`
    c.textAlign = 'center'
    c.fillText(value, 540, y, 960)
  }
  c.fillStyle = '#14181c'
  c.fillRect(0, 0, 1080, 1920)
  text(`my ${year} in shows`, 190, 48, '#93a1ad')

  const scale = 960 / MAP.width
  const lit = new Set(stats.countries.map((x) => x.name))
  for (const [code, at] of Object.entries(DOTS)) {
    c.fillStyle = lit.has(code) ? '#00c46a' : '#34404a'
    for (let i = 0; i < at.length; i += 2) {
      c.beginPath()
      c.arc(60 + at[i] * scale, 260 + at[i + 1] * scale, 1.4 * scale, 0, 7)
      c.fill()
    }
  }

  const facts: [string, string][] = [
    [duration(stats.minutes) || '–', 'watched'],
    [String(stats.shows), stats.shows === 1 ? 'show' : 'shows'],
    [stats.genres[0]?.name ?? '–', 'top genre'],
    [stats.decades.length ? `${[...stats.decades].sort((a, b) => b.n - a.n)[0].year}s` : '–', 'your era'],
  ]
  facts.forEach(([value, label], i) => {
    text(value, 860 + i * 240, 110, i === 0 ? '#00c46a' : '#e8edf2', 700)
    text(label, 925 + i * 240, 40, '#93a1ad', 500)
  })
  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob && new File([blob], `${year}-shows.png`, { type: 'image/png' })), 'image/png'),
  )
}
