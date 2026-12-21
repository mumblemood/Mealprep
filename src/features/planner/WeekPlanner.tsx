import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Blocks, CheckCircle2, ChefHat, ChevronLeft, ChevronRight, Plus, ShoppingCart, Snowflake, Undo2 } from 'lucide-react'
import { MEAL_SLOT_LABELS, MEAL_SLOTS, type MealSlot, type PlannedMeal } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { listAllMeals, listPrepItems, listRecipes, markMealCooked, unmarkMealCooked } from '../../db/repositories'
import { addDays, parseISODate, toISODate } from '../../lib/dates'
import { newId } from '../../lib/ids'
import { encodeCombo } from '../../lib/comboShare'
import { allocatePrep } from '../../lib/planning'
import { minutesSavedWithPrepBases } from '../../lib/schedule'
import { navigate } from '../../lib/useHashRoute'
import { useSwipe } from '../../lib/useSwipe'
import { formatDay, formatRange, formatWeekday, isoWeekNumber, startOfWeek, weekDates } from '../../lib/week'
import { MealEditor } from './MealEditor'
import { useDefaultServingsOr } from '../settings/useDefaultServings'

export function WeekPlanner({ params }: { params: string[] }) {
  const today = toISODate(new Date())
  const monday = startOfWeek(params[0] && /^\d{4}-\d{2}-\d{2}$/.test(params[0]) ? parseISODate(params[0]) : new Date())
  const days = weekDates(monday)
  const from = days[0]!
  const to = days[6]!

  const recipes = useLiveQuery(() => listRecipes(), [])
  const prepList = useLiveQuery(() => listPrepItems(), [])
  const allMeals = useLiveQuery(() => listAllMeals(), [])
  const defaultServings = useDefaultServingsOr()
  const [editing, setEditing] = useState<{ draft: Omit<PlannedMeal, 'updatedAt'>; isNew: boolean } | null>(null)
  // Richtung des letzten Wochenwechsels – steuert die Einblend-Animation der neuen Woche.
  const [enterFrom, setEnterFrom] = useState<'left' | 'right' | null>(null)
  const daysRef = useRef<HTMLDivElement>(null)

  const goWeek = (delta: number) => {
    setEnterFrom(delta > 0 ? 'right' : 'left')
    navigate('planner', toISODate(addDays(monday, delta * 7)))
  }
  // Nach links wischen = nächste Woche, nach rechts = vorherige (wie beim Blättern).
  const swipe = useSwipe({ onSwipe: (dir) => goWeek(dir === 'left' ? 1 : -1), dragTarget: daysRef, enabled: !editing })

  const recipeMap = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const prepItems = useMemo(() => new Map((prepList ?? []).map((p) => [p.id, p])), [prepList])
  const allocations = useMemo(() => allocatePrep(allMeals ?? [], recipeMap, prepItems, today), [allMeals, recipeMap, prepItems, today])

  if (!recipes || !prepList || !allMeals) return <p className="text-stone-500">Lade …</p>

  // Mehrere Mahlzeiten pro Slot sind möglich (z. B. zwei Personen im Haushalt planen gleichzeitig) – alle anzeigen.
  const mealsAt = (date: string, slot: MealSlot) =>
    allMeals.filter((m) => m.date === date && m.slot === slot).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.id.localeCompare(b.id))
  const weekMeals = allMeals.filter((m) => m.date >= from && m.date <= to)

  const openNew = (date: string, slot: MealSlot) =>
    setEditing({
      isNew: true,
      draft: { id: newId(), date, slot, recipeId: '', servings: defaultServings, addonSelections: [], usePrepBase: false },
    })

  return (
    <section {...swipe} className="touch-pan-y">
      <div className="mb-4 flex items-center gap-2">
        <IconButton label="Vorherige Woche" onClick={() => goWeek(-1)} className="bg-white ring-1 ring-stone-300">
          <ChevronLeft className="size-5" />
        </IconButton>
        <div className="flex-1 text-center">
          <h2 className="text-xl font-semibold tracking-tight">KW {isoWeekNumber(monday)}</h2>
          <p className="text-sm text-stone-500">{formatRange(from, to)}</p>
        </div>
        <IconButton label="Nächste Woche" onClick={() => goWeek(1)} className="bg-white ring-1 ring-stone-300">
          <ChevronRight className="size-5" />
        </IconButton>
      </div>
      <div className="mb-4 flex flex-wrap justify-center gap-2">
        {!days.includes(today) && (
          <Button variant="secondary" onClick={() => navigate('planner')}>
            Heute
          </Button>
        )}
        <Button variant="secondary" onClick={() => navigate('shopping', from, to)} disabled={weekMeals.length === 0}>
          <ShoppingCart className="size-4" /> Einkaufsliste für diese Woche
        </Button>
      </div>

      <div className="overflow-x-clip">
      <div
        key={from}
        ref={daysRef}
        data-testid="week-days"
        className={`space-y-3 ${enterFrom === 'right' ? 'motion-safe:animate-week-from-right' : enterFrom === 'left' ? 'motion-safe:animate-week-from-left' : ''}`}
      >
        {days.map((date) => (
          <div key={date} className={`rounded-2xl border bg-white p-3 ${date === today ? 'border-green-700 ring-2 ring-green-700/15' : 'border-stone-200'}`}>
            <p className="mb-2 text-sm font-semibold">
              {formatWeekday(date)} <span className="font-normal text-stone-500">{formatDay(date)}</span>
              {date === today && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">heute</span>}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {MEAL_SLOTS.map((slot) => {
                const meals = mealsAt(date, slot)
                if (meals.length === 0) {
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => openNew(date, slot)}
                      className="flex min-h-16 items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 text-sm text-stone-500 hover:border-green-700 hover:text-green-800"
                    >
                      <Plus className="size-4" /> {MEAL_SLOT_LABELS[slot]}
                    </button>
                  )
                }
                return (
                  <div key={slot} className="space-y-2">
                    {meals.length > 1 && (
                      <p className="rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800 ring-1 ring-inset ring-amber-200">
                        {meals.length} Gerichte für {MEAL_SLOT_LABELS[slot]} geplant
                      </p>
                    )}
                    {meals.map((meal) => {
                      const recipe = recipeMap.get(meal.recipeId)
                      const alloc = allocations.get(meal.id) ?? []
                      const prepOk = meal.usePrepBase && alloc.length > 0 && alloc.every((a) => a.covered)
                      const saved =
                        prepOk && recipe
                          ? minutesSavedWithPrepBases(
                              recipe,
                              alloc.map((a) => a.prepItemId),
                            )
                          : 0
                      const addons = meal.addonSelections
                        .map((s) => {
                          const a = recipe?.optionalAddons.find((x) => x.id === s.addonId)
                          return a ? `${a.name} ×${s.servings}` : null
                        })
                        .filter(Boolean)
                      return (
                        <div
                          key={meal.id}
                          className={`rounded-xl border p-2.5 ${meal.cookedAt ? 'border-green-200 bg-green-50/60' : 'border-stone-200 bg-stone-50'}`}
                        >
                          <button type="button" className="w-full text-left" onClick={() => setEditing({ draft: meal, isNew: false })}>
                            <p className="text-xs text-stone-500">
                              {MEAL_SLOT_LABELS[slot]} · {meal.servings} Port.
                            </p>
                            <p className={`font-medium leading-snug ${meal.cookedAt ? 'text-stone-500 line-through' : ''}`}>
                              {meal.combo?.name ?? recipe?.name ?? 'Rezept gelöscht'}
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1 text-xs">
                              {meal.combo && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-terra-50 px-2 py-0.5 text-terra-600">
                                  <Blocks className="size-3" aria-hidden /> Baukasten
                                </span>
                              )}
                              {meal.usePrepBase && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${prepOk ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}
                                >
                                  <Snowflake className="size-3" aria-hidden />
                                  {meal.cookedAt ? 'Basis abgebucht' : prepOk ? `Basis · spart ${saved} Min.` : 'Basis fehlt'}
                                </span>
                              )}
                              {addons.map((a) => (
                                <span key={a} className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800 ring-1 ring-amber-200">
                                  + {a}
                                </span>
                              ))}
                            </div>
                          </button>
                          {(recipe || meal.combo) && (
                            <div className="mt-2 flex gap-1">
                              {!meal.cookedAt && (
                                <Button
                                  variant="secondary"
                                  className="min-h-9 flex-1 px-2 text-xs"
                                  onClick={() =>
                                    meal.combo
                                      ? navigate('build', 'cook', encodeCombo({ ...meal.combo, servings: meal.servings }))
                                      : recipe && navigate('recipes', recipe.id, 'cook', `p${prepOk ? 1 : 0}-a${meal.addonSelections.length ? 1 : 0}`)
                                  }
                                >
                                  <ChefHat className="size-4" /> Kochen
                                </Button>
                              )}
                              {meal.cookedAt ? (
                                <Button variant="ghost" className="min-h-9 flex-1 px-2 text-xs" onClick={() => void unmarkMealCooked(meal.id)}>
                                  <Undo2 className="size-4" /> Rückgängig
                                </Button>
                              ) : (
                                <Button variant="secondary" className="min-h-9 flex-1 px-2 text-xs" onClick={() => void markMealCooked(meal.id)}>
                                  <CheckCircle2 className="size-4" /> Gekocht
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      </div>

      {editing && (
        <Sheet title={editing.isNew ? 'Mahlzeit planen' : 'Mahlzeit bearbeiten'} onClose={() => setEditing(null)}>
          <MealEditor
            draft={editing.draft}
            isNew={editing.isNew}
            recipes={recipes}
            prepItems={prepItems}
            allMeals={allMeals}
            today={today}
            onDone={() => setEditing(null)}
          />
        </Sheet>
      )}
    </section>
  )
}
