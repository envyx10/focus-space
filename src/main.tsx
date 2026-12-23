import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/fonts.css'
import '@/styles/tokens.css'
import '@/styles/app.css'
import App from '@/app/App'
import { whenSettled } from '@/app/whenSettled'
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

// Dev stays uncached so HMR is never served stale. Not right away: as it installs, the worker downloads the app's shell
// to open offline next time, and on a first visit that must not compete with the page being shown.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  whenSettled(() => void navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
