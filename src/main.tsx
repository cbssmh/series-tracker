import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './ui/styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// iPhone only shows the pressed look when something listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true })

// Not in the single-file preview, which has no server to ask.
if (import.meta.env.MODE === 'production' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sw.js')
    .then((worker) =>
      // A home-screen app is rarely loaded afresh, so look for a new version when it comes back.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') worker.update().catch(() => {})
      }),
    )
    .catch(() => {})
}
