import { useEffect, useState } from 'react'
import { db, startDatabase } from './db'
import { AppShell } from './components/AppShell'
import { StartScreen } from './components/StartScreen'
import { PwaUpdatePrompt } from './components/PwaUpdatePrompt'
import { PersonPrompt } from './features/household/PersonPrompt'
import { initSync } from './db/sync'
import { BuilderPage } from './features/builder/BuilderPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { PrepVault } from './features/vault/PrepVault'
import { RecipesPage } from './features/recipes/RecipesPage'
import { WeekPlanner } from './features/planner/WeekPlanner'
import { ShoppingList } from './features/shopping/ShoppingList'
import { navigate, navigateReplace, useHashRoute } from './lib/useHashRoute'
import { effectiveFeatures, routeAllowed, startRoute } from './lib/features'
import { useStoredFeatures } from './features/settings/useFeatures'

export default function App() {
  const { route, params } = useHashRoute()
  const [ready, setReady] = useState(false)
  const [step, setStep] = useState('Start')
  const stored = useStoredFeatures()
  const features = stored && effectiveFeatures(stored)
  const blocked = features !== undefined && !routeAllowed(route, params, features)

  // Ausgeschalteter Bereich (z. B. Bauküche aus) → zur Startseite statt ins Leere
  useEffect(() => {
    if (!blocked || !features) return
    navigateReplace(startRoute(features))
  }, [blocked, features])

  useEffect(() => {
    const { ready, settled } = startDatabase(db, setStep)
    void ready.then(() => setReady(true))
    void settled.then(() => initSync()).catch((err: unknown) => console.warn('Sync-Start fehlgeschlagen', err))
  }, [])

  if (!ready || !features || blocked) {
    return (
      <>
        <StartScreen step={step} />
        {/* auch hier, damit eine reparierte Version einen hängenden Start ablösen kann */}
        <PwaUpdatePrompt />
      </>
    )
  }

  return (
    <AppShell route={route} features={features} onNavigate={navigate}>
      {route === 'build' && <BuilderPage params={params} />}
      {route === 'vault' && <PrepVault params={params} />}
      {route === 'recipes' && <RecipesPage params={params} />}
      {route === 'planner' && <WeekPlanner params={params} />}
      {route === 'shopping' && <ShoppingList params={params} />}
      {route === 'settings' && <SettingsPage params={params} />}
      <PwaUpdatePrompt />
      {features.household && <PersonPrompt />}
    </AppShell>
  )
}
