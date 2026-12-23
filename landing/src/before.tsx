import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/fonts.css'
import '@fontsource/inter-tight/600.css'
import '@/styles/tokens.css'
import '~/styles/base.css'
import '~/styles/controls.css'
import '~/styles/install.css'
import Install from '~/Install'

// The page before the Windows installer: light on purpose, with none of the landing's sphere or motion.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Install />
  </StrictMode>,
)
