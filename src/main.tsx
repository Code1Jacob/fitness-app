import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// Dev-only handle for seeding test data from the browser console or automated screenshots
if (import.meta.env.DEV) {
  import('./lib/db').then(({ db }) => {
    ;(window as unknown as { __db: unknown }).__db = db
  })
}
