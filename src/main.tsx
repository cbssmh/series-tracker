import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { sampleStore } from './data/sampleStore'
import { Home } from './ui/Home'
import './ui/styles.css'

const store = sampleStore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Home store={store} />
  </StrictMode>,
)
