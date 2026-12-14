import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, seedIfNeeded } from './db'
import { AppShell } from './components/AppShell'
import { Placeholder } from './components/Placeholder'
import { useHashRoute } from './lib/useHashRoute'

export default function App() {
  const [route, navigate] = useHashRoute()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    seedIfNeeded(db)
      .catch((err: unknown) => console.error('Seed fehlgeschlagen', err))
      .finally(() => setReady(true))
  }, [])

  const counts = useLiveQuery(async () => ({
    prep: await db.prepItems.count(),
    recipes: await db.recipes.count(),
  }))

  if (!ready) return <p className="p-6 text-stone-500">Lade Daten …</p>

  return (
    <AppShell route={route} onNavigate={navigate}>
      {route === 'vault' && (
        <Placeholder title="Pre-Prep-Tresor" phase={2}>
          <p className="mt-3 text-sm">{counts?.prep ?? 0} Basen gespeichert</p>
        </Placeholder>
      )}
      {route === 'recipes' && (
        <Placeholder title="Rezepte" phase={2}>
          <p className="mt-3 text-sm">{counts?.recipes ?? 0} Rezepte gespeichert</p>
        </Placeholder>
      )}
      {route === 'planner' && <Placeholder title="Wochenplaner" phase={4} />}
      {route === 'shopping' && <Placeholder title="Einkaufsliste" phase={4} />}
      {route === 'settings' && <Placeholder title="Sync & Einstellungen" phase={5} />}
    </AppShell>
  )
}
