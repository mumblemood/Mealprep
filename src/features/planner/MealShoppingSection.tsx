import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Snowflake } from 'lucide-react'
import type { PlannedMeal } from '../../types'
import { Switch } from '../../components/ui/Switch'
import { db } from '../../db'
import { listAllMeals, listPrepItems, listRecipes, setMealsOnShoppingList } from '../../db/repositories'
import { parseISODate, toISODate } from '../../lib/dates'
import { plannedMealName } from '../../lib/planning'
import { applyShoppingEdits } from '../../lib/shoppingEdits'
import { buildShoppingList } from '../../lib/shoppingList'
import { splitAtHome } from '../../lib/shoppingStock'
import { applyMealDraft } from '../../lib/starters'
import { startOfWeek, weekDates } from '../../lib/week'
import { useBlockCatalog } from '../builder/useBlockCatalog'
import { useCourseShares } from '../settings/useCourseShares'
import { RemovedItemRow, ShoppingItemRow } from '../shopping/ShoppingItemRow'
import { useHomeStock } from '../shopping/useHomeStock'

/**
 * Einkauf zu einer geplanten Mahlzeit: Zutaten auf die Einkaufsliste setzen oder
 * herunternehmen und die zugehörigen Einträge direkt bearbeiten. Bei schon
 * geplanten Mahlzeiten gilt der Schalter sofort, bei neuen erst mit „Einplanen“.
 */
export function MealShoppingSection({ meal, isNew, onToggle }: { meal: Omit<PlannedMeal, 'updatedAt'>; isNew: boolean; onToggle: (on: boolean) => void }) {
  // Gekochte Mahlzeiten zählen auf der Einkaufsliste nicht mehr
  if (meal.cookedAt) return null
  const on = Boolean(meal.onShoppingList)
  const toggle = (next: boolean) => {
    onToggle(next)
    if (!isNew) void setMealsOnShoppingList([meal.id], next)
  }
  return (
    <section aria-label="Einkaufsliste" className="space-y-2 rounded-xl border border-stone-200 p-2">
      <Switch checked={on} onChange={toggle} label="Zutaten auf die Einkaufsliste" />
      {on && !isNew && <MealShoppingItems meal={meal} />}
    </section>
  )
}

function MealShoppingItems({ meal }: { meal: Omit<PlannedMeal, 'updatedAt'> }) {
  const recipes = useLiveQuery(() => listRecipes(), [])
  const prepList = useLiveQuery(() => listPrepItems(), [])
  const allMeals = useLiveQuery(() => listAllMeals(), [])
  const checks = useLiveQuery(() => db.shoppingChecks.toArray(), [])
  const homeStock = useHomeStock()
  const catalog = useBlockCatalog()
  const courseShares = useCourseShares()

  const recipeMap = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const checked = useMemo(() => new Set((checks ?? []).filter((c) => c.checked).map((c) => c.id)), [checks])
  const list = useMemo(() => {
    if (!recipes || !prepList || !allMeals || !checks || !homeStock) return null
    // Wie die Einkaufsliste der Woche, aber schon mit den aktuellen Eingaben dieser Mahlzeit
    const week = weekDates(startOfWeek(parseISODate(meal.date)))
    const result = buildShoppingList({
      meals: applyMealDraft(allMeals, meal),
      recipes: recipeMap,
      prepItems: new Map(prepList.map((p) => [p.id, p])),
      from: week[0]!,
      to: week[6]!,
      today: toISODate(new Date()),
      catalog,
      courseShares,
    })
    const { items, byCategory, removed } = applyShoppingEdits(result.byCategory, checks)
    const split = splitAtHome(byCategory, checks, homeStock)
    return {
      items: items.filter((i) => i.mealIds.includes(meal.id)),
      removed: removed.filter((i) => i.mealIds.includes(meal.id)),
      atHome: new Map(split.atHome.map((a) => [a.item.key, a.have])),
      boughtAnyway: split.boughtAnyway,
      covered: result.coveredByPrep.filter((c) => c.mealId === meal.id),
    }
  }, [recipes, recipeMap, prepList, allMeals, checks, homeStock, meal, catalog, courseShares])

  if (!list || !allMeals) return <p className="px-1 text-sm text-stone-500">Lade …</p>

  const mealMap = new Map(allMeals.map((m) => [m.id, m]))
  /** Andere Gerichte derselben Woche, die denselben Eintrag brauchen. */
  const sharedNote = (mealIds: string[]) => {
    const names = mealIds.filter((id) => id !== meal.id).map((id) => plannedMealName(mealMap.get(id) ?? { recipeId: '' }, recipeMap) || 'Gericht')
    return names.length > 0 ? `Menge auch für ${[...new Set(names)].join(' · ')}` : undefined
  }

  return (
    <>
      {list.items.length > 0 ? (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white" aria-label="Einträge auf der Einkaufsliste">
          {list.items.map((item) => (
            <ShoppingItemRow
              key={item.key}
              item={item}
              checked={checked.has(item.key)}
              boughtAnyway={list.boughtAnyway.has(item.key)}
              note={[list.atHome.has(item.key) && `Schon da? Im Vorrat: ${list.atHome.get(item.key)}`, sharedNote(item.mealIds)].filter(Boolean).join(' · ')}
            />
          ))}
        </ul>
      ) : (
        <p className="px-1 text-sm text-stone-500">Für dieses Gericht steht nichts auf der Liste.</p>
      )}
      {list.removed.length > 0 && (
        <div className="px-1 text-sm">
          <p className="font-medium text-stone-600">Von der Liste genommen</p>
          <ul className="divide-y divide-stone-100">
            {list.removed.map((item) => (
              <RemovedItemRow key={item.key} item={item} />
            ))}
          </ul>
        </div>
      )}
      {list.covered.length > 0 && (
        <p className="flex items-start gap-1.5 px-1 text-sm text-sky-900">
          <Snowflake className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Schon im Vorrat: {[...new Set(list.covered.map((c) => c.name))].join(', ')}</span>
        </p>
      )}
    </>
  )
}
