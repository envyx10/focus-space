import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/fonts.css'
import '@/styles/tokens.css'
import '@/styles/app.css'
import App from '@/app/App'
import { I18nProvider } from '@/i18n'
import Boundary, { Broken } from '@/shared/ui/Boundary'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <Boundary fallback={<Broken whole />}>
        <App />
      </Boundary>
    </I18nProvider>
  </StrictMode>,
)

// Dev stays uncached so HMR is never served stale.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
}
