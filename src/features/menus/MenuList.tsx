import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, UtensilsCrossed } from 'lucide-react'
import { IconButton } from '../../components/ui/Button'
import { listMenus } from '../../db/menus'
import { listRecipes } from '../../db/repositories'
import { menuWarnings } from '../../lib/menu'
import { navigateBack } from '../../lib/useHashRoute'
import { MENU_DIET_LABELS, MENU_TIMING_LABELS } from '../../types'
import { MenuCard } from './RecipeMenusSection'

/** Route `#/recipes/menu`: alle Menüs aus Vorspeise und Hauptspeise. */
export function MenuList() {
  const menus = useLiveQuery(() => listMenus(), [])
  const recipes = useLiveQuery(() => listRecipes(), [])
  if (!menus || !recipes) return <p className="text-stone-500">Lade …</p>
  const byId = new Map(recipes.map((r) => [r.id, r]))
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <IconButton label="Zurück zu den Rezepten" onClick={() => navigateBack('recipes')} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <UtensilsCrossed className="size-6 text-terra" aria-hidden /> Menüs
        </h2>
      </div>
      {menus.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-stone-600 ring-1 ring-inset ring-chalk-300">
          Noch keine Menüs. Öffne ein Rezept und tippe auf „Vorspeise hinzufügen“ oder „Mit Hauptspeise verbinden“.
        </p>
      ) : (
        <ul className="space-y-2">
          {menus.map((m) => (
            <li key={m.id}>
              <MenuCard
                menu={m}
                recipes={byId}
                warnings={menuWarnings(m, byId)}
                meta={`${m.targetServings} Port. · ${MENU_DIET_LABELS[m.dietMode]} · ${MENU_TIMING_LABELS[m.timingMode]}`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
