import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/App'
import { supabase } from '@/lib/supabase'
import { applyAppearance, readAppearance } from '@/features/settings/appearance'
import '@/index.css'

applyAppearance(readAppearance())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App client={supabase} />
  </StrictMode>,
)
