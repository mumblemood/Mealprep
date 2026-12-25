import type { ReactNode } from 'react'
import { Archive, BookOpen, Blocks, CalendarDays, Cloud, CloudOff, Loader2, Settings, ShoppingCart, WifiOff, type LucideIcon } from 'lucide-react'
import { BrandMark } from './BrandMark'
import { useSyncStatus } from '../features/settings/useSyncStatus'
import { usePwa } from '../features/settings/usePwa'
import type { Route } from '../lib/useHashRoute'
import { startRoute } from '../lib/features'
import type { FeatureFlags } from '../types'

/** `title` steht oben neben dem Logo, wenn er vom kurzen Namen in der Leiste abweicht. */
const NAV: { route: Route; label: string; title?: string; icon: LucideIcon }[] = [
  { route: 'build', label: 'Bauküche', icon: Blocks },
  { route: 'vault', label: 'Vorrat', icon: Archive },
  { route: 'recipes', label: 'Rezepte', icon: BookOpen },
  { route: 'planner', label: 'Planer', icon: CalendarDays },
  { route: 'shopping', label: 'Einkauf', title: 'Einkaufsliste', icon: ShoppingCart },
  { route: 'settings', label: 'Optionen', icon: Settings },
]

interface Props {
  route: Route
  features: FeatureFlags
  onNavigate: (r: Route, ...params: string[]) => void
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
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 min-h-8 rounded-full bg-olive/5 px-3 py-1 text-xs font-medium text-olive ring-1 ring-inset ring-chalk-300">
      {icon} {label}
    </button>
  )
}

export function AppShell({ route, features, onNavigate, children }: Props) {
  const nav = NAV.filter(({ route: r }) => (r === 'build' ? features.builder : r === 'vault' ? features.vault : true))
  const home = startRoute(features)
  const current = NAV.find((n) => n.route === route)
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col">
      <header className="sticky top-0 z-10 border-b border-chalk-300 bg-chalk/90 px-4 py-3 text-olive backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <button type="button" onClick={() => onNavigate(home)} className="-ml-1 flex size-11 shrink-0 items-center justify-center" aria-label="Bauküche – zur Startseite">
              <BrandMark className="size-9 drop-shadow-sm" title="" />
            </button>
            <h1 className="truncate font-display text-2xl font-bold tracking-tight">{current?.title ?? current?.label}</h1>
          </div>
          <StatusBadge onClick={() => onNavigate('settings', 'sync')} />
        </div>
      </header>
      <main className="flex-1 px-4 pb-24 pt-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-chalk-300 bg-chalk/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-3xl" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map(({ route: r, label, icon: Icon }) => {
            const active = r === route
            return (
              <li key={r}>
                <button
                  type="button"
                  onClick={() => onNavigate(r)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 py-2 text-xs font-semibold ${
                    active ? 'text-olive' : 'text-olive-500'
                  }`}
                >
                  <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? 'bg-sage' : ''}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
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
