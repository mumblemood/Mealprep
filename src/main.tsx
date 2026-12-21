import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { sharedRecipeLink, sharedRecipeText } from './lib/recipeLinkImport'
import { SHARED_TEXT_KEY } from './features/recipes/RecipeLinkImport'
import '@fontsource-variable/merriweather/index.css'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import './index.css'

// Über „Teilen“ an die App geschickter Link → Rezept-Import öffnen
// Über „Teilen“ geschickter Rezepttext → Text-Import (Text zu lang für die Adresse)
const sharedText = sharedRecipeText(window.location.search)
if (sharedText) {
  sessionStorage.setItem(SHARED_TEXT_KEY, sharedText)
  history.replaceState(null, '', `${window.location.pathname}#/recipes/paste`)
}
const shared = sharedRecipeLink(window.location.search)
if (shared) history.replaceState(null, '', `${window.location.pathname}#/recipes/import/${encodeURIComponent(shared)}`)

const root = document.getElementById('root')
if (!root) throw new Error('#root fehlt in index.html')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
