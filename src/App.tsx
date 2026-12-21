import { useEffect, useState } from 'react'
import { absorbBaukastenOriginals, classifyRecipeKindsIfNeeded, db, ensureMembership, seedBaukastenIfNeeded, seedBlockRecipesIfNeeded, seedIfNeeded, seedTafelIfNeeded, tagVegetarianAndSourcesIfNeeded, tidyRecipeTagsIfNeeded } from './db'
import { AppShell } from './components/AppShell'
import { PwaUpdatePrompt } from './components/PwaUpdatePrompt'
import { PersonPrompt } from './features/household/PersonPrompt'
import { initSync } from './db/sync'
import { BuilderPage } from './features/builder/BuilderPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { PrepVault } from './features/vault/PrepVault'
import { RecipesPage } from './features/recipes/RecipesPage'
import { WeekPlanner } from './features/planner/WeekPlanner'
import { ShoppingList } from './features/shopping/ShoppingList'
import { navigate, useHashRoute } from './lib/useHashRoute'
import { effectiveFeatures, routeAllowed, startRoute } from './lib/features'
import { useStoredFeatures } from './features/settings/useFeatures'

export default function App() {
  const { route, params } = useHashRoute()
  const [ready, setReady] = useState(false)
  const stored = useStoredFeatures()
  const features = stored && effectiveFeatures(stored)
  const blocked = features !== undefined && !routeAllowed(route, params, features)

  // Ausgeschalteter Bereich (z. B. Bauküche aus) → zur Startseite statt ins Leere
  useEffect(() => {
    if (!blocked || !features) return
    window.location.replace(`#/${startRoute(features)}`)
  }, [blocked, features])

  useEffect(() => {
    seedIfNeeded(db)
      .then(() => seedBaukastenIfNeeded(db))
      .then(() => seedTafelIfNeeded(db))
      .then(() => seedBlockRecipesIfNeeded(db))
      .then(() => tidyRecipeTagsIfNeeded(db))
      .then(() => classifyRecipeKindsIfNeeded(db))
      .then(() => tagVegetarianAndSourcesIfNeeded(db))
      .then(() => absorbBaukastenOriginals(db))
      .then(() => ensureMembership(db))
      .catch((err: unknown) => console.error('Seed fehlgeschlagen', err))
      .finally(() => {
        setReady(true)
        initSync().catch((err: unknown) => console.warn('Sync-Start fehlgeschlagen', err))
      })
  }, [])

  if (!ready || !features || blocked) return <p className="p-6 text-olive-500">Lade Daten …</p>

  return (
    <AppShell route={route} features={features} onNavigate={(r) => navigate(r)}>
      {route === 'build' && <BuilderPage params={params} />}
      {route === 'vault' && <PrepVault params={params} />}
      {route === 'recipes' && <RecipesPage params={params} />}
      {route === 'planner' && <WeekPlanner params={params} />}
      {route === 'shopping' && <ShoppingList params={params} />}
      {route === 'settings' && <SettingsPage />}
      <PwaUpdatePrompt />
      {features.household && <PersonPrompt />}
    </AppShell>
  )
}
