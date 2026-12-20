import type { ReactNode } from 'react'
import { Archive, BookOpen, CalendarDays, Cloud, CloudOff, Loader2, Settings, ShoppingCart, WifiOff, type LucideIcon } from 'lucide-react'
import { useSyncStatus } from '../features/settings/useSyncStatus'
import { usePwa } from '../features/settings/usePwa'
import type { Route } from '../lib/useHashRoute'

const NAV: { route: Route; label: string; icon: LucideIcon }[] = [
  { route: 'vault', label: 'Vorrat', icon: Archive },
  { route: 'recipes', label: 'Rezepte', icon: BookOpen },
  { route: 'planner', label: 'Planer', icon: CalendarDays },
  { route: 'shopping', label: 'Einkauf', icon: ShoppingCart },
  { route: 'settings', label: 'Sync', icon: Settings },
]

interface Props {
  route: Route
  onNavigate: (r: Route) => void
  children: ReactNode
}

function StatusBadge({ onClick }: { onClick: () => void }) {
  const status = useSyncStatus()
  const { online } = usePwa()
  let icon = null
  let label = ''
  if (!online) [icon, label] = [<WifiOff key="i" className="size-4" />, 'Offline']
  else if (status.mode === 'supabase' && status.state === 'syncing') [icon, label] = [<Loader2 key="i" className="size-4 animate-spin" />, 'Sync …']
  else if (status.mode === 'supabase' && status.state === 'error') [icon, label] = [<CloudOff key="i" className="size-4" />, 'Sync-Fehler']
  else if (status.mode === 'supabase') [icon, label] = [<Cloud key="i" className="size-4" />, 'Synchron']
  if (!icon) return null
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
      {icon} {label}
    </button>
  )
}

export function AppShell({ route, onNavigate, children }: Props) {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-green-900 px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight">MealMatrix</h1>
          <StatusBadge onClick={() => onNavigate('settings')} />
        </div>
      </header>
      <main className="flex-1 px-4 pb-24 pt-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto grid max-w-3xl grid-cols-5">
          {NAV.map(({ route: r, label, icon: Icon }) => {
            const active = r === route
            return (
              <li key={r}>
                <button
                  type="button"
                  onClick={() => onNavigate(r)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                    active ? 'text-green-800' : 'text-stone-500'
                  }`}
                >
                  <Icon className="size-6" aria-hidden />
                  {label}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
