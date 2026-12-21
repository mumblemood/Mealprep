import { useState, type ReactNode } from 'react'
import { AlertTriangle, CalendarClock, ChefHat, Minus, Plus, Unlink, UtensilsCrossed } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { decoupleMenuMeals, moveMenuMeals, setMenuMealsServings } from '../../db/menus'
import { menuWarnings } from '../../lib/menu'
import { navigate } from '../../lib/useHashRoute'
import type { MealSlot, Menu, PlannedMeal, Recipe } from '../../types'
import { MenuPlanSheet } from './MenuPlanSheet'

interface Props {
  menu: Menu
  recipes: ReadonlyMap<string, Recipe>
  meals: PlannedMeal[]
  date: string
  slot: MealSlot
  children: ReactNode
}

/**
 * Klammer um die Gänge eines Menüs im Wochenplan: gemeinsam kochen, skalieren,
 * verschieben oder entkoppeln; Ofen-/Diät-Hinweise stehen direkt dabei.
 */
export function PlannerMenuGroup({ menu, recipes, meals, date, slot, children }: Props) {
  const [moving, setMoving] = useState(false)
  const servings = meals[0]?.servings ?? menu.targetServings
  const open = meals.some((m) => !m.cookedAt)
  const warnings = menuWarnings(menu, recipes).filter((w) => w.severity === 'warning')
  const at = { date, slot }

  return (
    <div className="min-w-0 space-y-2 rounded-2xl border-2 border-terra/40 bg-terra-50/50 p-2" role="group" aria-label={`Menü: ${menu.name}`}>
      <div className="flex items-center gap-2 px-1">
        <UtensilsCrossed className="size-4 shrink-0 text-terra-600" aria-hidden />
        <button type="button" className="min-h-11 min-w-0 flex-1 text-left" onClick={() => navigate('recipes', 'menu', menu.id)}>
          <span className="block text-xs font-medium uppercase tracking-wide text-terra-600">Menü: Vorspeise + Hauptspeise</span>
          <span className="block break-words text-sm font-semibold leading-snug">{menu.name}</span>
        </button>
      </div>
      {warnings.length > 0 && (
        <ul className="space-y-1">
          {warnings.map((w, i) => (
            <li key={i} className="flex gap-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {w.message}
            </li>
          ))}
        </ul>
      )}
      {children}
      {open && (
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="secondary" className="min-h-11 flex-1 px-2 text-xs" onClick={() => navigate('recipes', 'menu', menu.id, 'cook')}>
            <ChefHat className="size-4" /> Menü kochen
          </Button>
          <div className="flex items-center rounded-xl bg-white ring-1 ring-inset ring-stone-300" role="group" aria-label="Portionen beider Gänge">
            <IconButton label="Beide Gänge: weniger Portionen" disabled={servings <= 1} onClick={() => void setMenuMealsServings(menu.id, at, servings - 1)}>
              <Minus className="size-4" />
            </IconButton>
            <span className="min-w-6 text-center text-xs font-semibold tabular-nums">{servings}</span>
            <IconButton label="Beide Gänge: mehr Portionen" onClick={() => void setMenuMealsServings(menu.id, at, servings + 1)}>
              <Plus className="size-4" />
            </IconButton>
          </div>
          <IconButton label="Menü verschieben" onClick={() => setMoving(true)} className="bg-white ring-1 ring-inset ring-stone-300">
            <CalendarClock className="size-4" />
          </IconButton>
          <IconButton
            label="Gänge entkoppeln"
            onClick={() => window.confirm('Klammer lösen? Beide Gänge bleiben als einzelne Gerichte im Plan.') && void decoupleMenuMeals(menu.id, at)}
            className="bg-white ring-1 ring-inset ring-stone-300"
          >
            <Unlink className="size-4" />
          </IconButton>
        </div>
      )}
      {moving && (
        <MenuPlanSheet
          title="Menü verschieben"
          name={menu.name}
          submitLabel="Beide Gänge verschieben"
          initial={at}
          onClose={() => setMoving(false)}
          onSubmit={async (to) => {
            await moveMenuMeals(menu.id, at, to)
            setMoving(false)
          }}
        />
      )}
    </div>
  )
}
