import type { ReactNode } from 'react'
import { Archive, BookOpen, CalendarDays, Settings, ShoppingCart, type LucideIcon } from 'lucide-react'
import type { Route } from '../lib/useHashRoute'

const NAV: { route: Route; label: string; icon: LucideIcon }[] = [
  { route: 'vault', label: 'Tresor', icon: Archive },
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

export function AppShell({ route, onNavigate, children }: Props) {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-green-900 px-4 py-3 text-white">
        <h1 className="text-lg font-semibold tracking-tight">MealMatrix</h1>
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
