import { useMemo, useState } from 'react'
import { Sheet } from '../../components/ui/Sheet'
import { addStarterToMeal, setRecipeCourse } from '../../db/starters'
import { isStarterCandidate } from '../../lib/starters'
import { lastPlannedDates } from '../../lib/recipeSearch'
import type { PlannedMeal, Recipe } from '../../types'
import { QuickRecipeForm } from './QuickRecipeForm'
import { RecipePicker } from './RecipePicker'

interface Props {
  meal: PlannedMeal
  /** Name des Gerichts, zu dem die Vorspeise kommt (mit oder ohne Rezept). */
  mainName: string
  recipes: Recipe[]
  allMeals: PlannedMeal[]
  onClose: () => void
}

const STARTER_FILTER = { label: 'Nur Vorspeisen', test: isStarterCandidate }

/**
 * Vorspeise zu einer geplanten Hauptspeise: Auswahl ist auf Vorspeisen gefiltert,
 * der Filter lässt sich abwählen, um ein beliebiges Gericht als Vorspeise zu nehmen.
 */
export function AddStarterSheet({ meal, mainName, recipes, allMeals, onClose }: Props) {
  const [creating, setCreating] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const lastPlanned = useMemo(() => lastPlannedDates(allMeals), [allMeals])
  const pool = useMemo(() => recipes.filter((r) => r.id !== meal.recipeId && r.kind !== 'component' && r.kind !== 'base'), [recipes, meal.recipeId])

  const add = async (starter: { recipeId: string } | { custom: string }) => {
    try {
      await addStarterToMeal(meal.id, starter)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <Sheet title="Vorspeise hinzufügen" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-stone-600">
          Vor <span className="font-medium text-stone-800">{mainName}</span> · {meal.servings} Port. Wie stark die Zutatenmengen beider Gerichte verkleinert werden, stellst du unter Optionen › Essen & Planer ein.
        </p>
        {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
        {creating !== null ? (
          <QuickRecipeForm
            initialName={creating}
            onCancel={() => setCreating(null)}
            onCreated={(r) => void setRecipeCourse(r.id, 'starter').then(() => add({ recipeId: r.id }))}
          />
        ) : (
          <RecipePicker
            recipes={pool}
            lastPlanned={lastPlanned}
            selectedId=""
            onSelect={(r) => void add({ recipeId: r.id })}
            onCreate={setCreating}
            onFreeEntry={(name) => (name.trim() ? void add({ custom: name }) : setError('Erst den Namen ins Suchfeld schreiben, dann „nur eintragen“.'))}
            filter={STARTER_FILTER}
          />
        )}
      </div>
    </Sheet>
  )
}
