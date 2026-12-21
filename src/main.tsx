import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { sharedRecipeLink } from './lib/recipeLinkImport'
import '@fontsource-variable/merriweather/index.css'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import './index.css'

// Über „Teilen“ an die App geschickter Link → Rezept-Import öffnen
const shared = sharedRecipeLink(window.location.search)
if (shared) history.replaceState(null, '', `${window.location.pathname}#/recipes/import/${encodeURIComponent(shared)}`)

const root = document.getElementById('root')
if (!root) throw new Error('#root fehlt in index.html')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
