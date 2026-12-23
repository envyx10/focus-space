import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/fonts.css'
import '@fontsource/inter-tight/600.css'
import '@/styles/tokens.css'
import '~/styles/base.css'
import '~/styles/controls.css'
import '~/styles/install.css'
import Install from '~/Install'
import { tr } from '~/i18n'

// i18n.ts gives every page the landing's English title: this page has its own.
document.title = tr('Antes de instalar — Focus/Space', 'Before you install — Focus/Space')

// The page before the Windows installer: light on purpose, with none of the landing's sphere or motion.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Install />
  </StrictMode>,
)
