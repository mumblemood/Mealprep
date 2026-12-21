import { useMemo, useState } from 'react'
import { Sheet } from '../../components/ui/Sheet'
import { addStarterToMeal, setRecipeCourse } from '../../db/menus'
import { isStarterCandidate } from '../../lib/menu'
import { lastPlannedDates } from '../../lib/recipeSearch'
import type { PlannedMeal, Recipe } from '../../types'
import { QuickRecipeForm } from '../planner/QuickRecipeForm'
import { RecipePicker } from '../planner/RecipePicker'

interface Props {
  meal: PlannedMeal
  main: Recipe
  recipes: Recipe[]
  allMeals: PlannedMeal[]
  onClose: () => void
}

const STARTER_FILTER = { label: 'Nur Vorspeisen', test: isStarterCandidate }

/**
 * Vorspeise zu einer geplanten Hauptspeise: Auswahl ist auf Vorspeisen gefiltert,
 * der Filter lässt sich abwählen, um ein beliebiges Gericht als Vorspeise zu nehmen.
 */
export function AddStarterSheet({ meal, main, recipes, allMeals, onClose }: Props) {
  const [creating, setCreating] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const lastPlanned = useMemo(() => lastPlannedDates(allMeals), [allMeals])
  const pool = useMemo(() => recipes.filter((r) => r.id !== main.id && r.kind !== 'component'), [recipes, main.id])

  const add = async (starter: Recipe) => {
    try {
      await addStarterToMeal(meal.id, starter.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <Sheet title="Vorspeise hinzufügen" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-stone-600">
          Vor <span className="font-medium text-stone-800">{main.name}</span> · {meal.servings} Port.
        </p>
        {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
        {creating !== null ? (
          <QuickRecipeForm
            initialName={creating}
            onCancel={() => setCreating(null)}
            onCreated={(r) => void setRecipeCourse(r.id, 'starter').then(() => add(r))}
          />
        ) : (
          <RecipePicker recipes={pool} lastPlanned={lastPlanned} selectedId="" onSelect={(r) => void add(r)} onCreate={setCreating} filter={STARTER_FILTER} />
        )}
      </div>
    </Sheet>
  )
}
