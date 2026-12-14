import { useMemo, useState } from 'react'
import { Minus, Plus, Snowflake } from 'lucide-react'
import { MEAL_SLOT_LABELS, type PlannedMeal, type PrepItem, type Recipe } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, Select } from '../../components/ui/Field'
import { Switch } from '../../components/ui/Switch'
import { deletePlannedMeal, savePlannedMeal } from '../../db/repositories'
import { allocatePrep } from '../../lib/planning'
import { minutesSavedWithPrepBases } from '../../lib/schedule'
import { formatLongDay } from '../../lib/week'
import { formatAmount } from '../recipes/listUtils'

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1" role="group" aria-label={label}>
      <IconButton label={`${label} verringern`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="size-9 bg-white">
        <Minus className="size-4" />
      </IconButton>
      <span className="min-w-8 text-center font-semibold tabular-nums">{value}</span>
      <IconButton label={`${label} erhöhen`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="size-9 bg-white">
        <Plus className="size-4" />
      </IconButton>
    </div>
  )
}

interface Props {
  draft: Omit<PlannedMeal, 'updatedAt'>
  isNew: boolean
  recipes: Recipe[]
  prepItems: Map<string, PrepItem>
  allMeals: PlannedMeal[]
  today: string
  onDone: () => void
}

export function MealEditor({ draft, isNew, recipes, prepItems, allMeals, today, onDone }: Props) {
  const [meal, setMeal] = useState(draft)
  const recipe = recipes.find((r) => r.id === meal.recipeId)
  const recipeMap = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes])

  // Bestand prüfen, als ob diese Mahlzeit die Basis verwenden würde
  const allocation = useMemo(() => {
    if (!recipe || recipe.usablePrepBases.length === 0) return []
    const probe = { ...meal, usePrepBase: true, updatedAt: '' }
    const others = allMeals.filter((m) => m.id !== meal.id)
    return allocatePrep([...others, probe], recipeMap, prepItems, today).get(meal.id) ?? []
  }, [recipe, meal, allMeals, recipeMap, prepItems, today])
  const available = allocation.length > 0 && allocation.every((a) => a.covered)
  const saved = recipe ? minutesSavedWithPrepBases(recipe, recipe.usablePrepBases.map((b) => b.prepItemId)) : 0

  const changeRecipe = (id: string) => {
    const next = recipes.find((r) => r.id === id)
    setMeal((m) => ({ ...m, recipeId: id, servings: next?.servings ?? m.servings, addonSelections: [], usePrepBase: false }))
  }

  const setAddon = (addonId: string, servings: number) =>
    setMeal((m) => ({
      ...m,
      addonSelections: [...m.addonSelections.filter((s) => s.addonId !== addonId), ...(servings > 0 ? [{ addonId, servings }] : [])],
    }))

  const save = async () => {
    if (!recipe) return
    await savePlannedMeal({
      ...meal,
      usePrepBase: meal.usePrepBase && recipe.usablePrepBases.length > 0,
      addonSelections: meal.addonSelections.map((s) => ({ ...s, servings: Math.min(s.servings, meal.servings) })),
    })
    onDone()
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500">
        {formatLongDay(meal.date)} · {MEAL_SLOT_LABELS[meal.slot]}
      </p>
      <Field label="Rezept">
        <Select value={meal.recipeId} onChange={(e) => changeRecipe(e.target.value)}>
          <option value="" disabled>
            Rezept wählen …
          </option>
          {recipes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>
      </Field>

      {recipe && (
        <>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-600">Portionen</span>
            <Stepper label="Portionen" value={meal.servings} min={1} max={20} onChange={(n) => setMeal((m) => ({ ...m, servings: n }))} />
          </div>

          {recipe.usablePrepBases.length > 0 && (
            <div className={`rounded-xl p-2 ${available ? 'bg-sky-50' : 'bg-stone-100'}`}>
              <Switch
                checked={meal.usePrepBase}
                onChange={(v) => setMeal((m) => ({ ...m, usePrepBase: v }))}
                label={`Vorhandene Pre-Prep-Basis verwenden${saved ? ` (spart ${saved} Min.)` : ''}`}
                hint={allocation
                  .map((a) => {
                    const item = prepItems.get(a.prepItemId)
                    const name = item?.name ?? 'Basis'
                    return a.covered
                      ? `${name}: ${formatAmount(a.need)} von ${formatAmount(a.availableBefore)} ${item?.unit ?? ''} frei`
                      : `${name}: ${formatAmount(a.need)} nötig, nur ${formatAmount(a.availableBefore)} frei – wird eingekauft`
                  })
                  .join(' · ')}
              />
              {!available && meal.usePrepBase && (
                <p className="mt-1 flex items-center gap-1 px-1 text-xs text-amber-800">
                  <Snowflake className="size-3.5" aria-hidden /> Nicht genug im Tresor – die Zutaten landen auf der Einkaufsliste.
                </p>
              )}
            </div>
          )}

          {recipe.optionalAddons.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-stone-600">Add-ons (für wie viele Portionen?)</p>
              {recipe.optionalAddons.map((addon) => {
                const sel = meal.addonSelections.find((s) => s.addonId === addon.id)?.servings ?? 0
                return (
                  <div key={addon.id} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-1.5">
                    <span className="font-medium">{addon.name}</span>
                    <Stepper label={addon.name} value={Math.min(sel, meal.servings)} min={0} max={meal.servings} onChange={(n) => setAddon(addon.id, n)} />
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      <div className="flex justify-between gap-2 pt-2">
        {!isNew ? (
          <Button
            variant="danger"
            onClick={() => {
              void deletePlannedMeal(meal.id).then(onDone)
            }}
          >
            Entfernen
          </Button>
        ) : (
          <span />
        )}
        <Button onClick={() => void save()} disabled={!recipe}>
          {isNew ? 'Einplanen' : 'Speichern'}
        </Button>
      </div>
    </div>
  )
}
