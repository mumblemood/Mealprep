import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Blocks, CheckCircle2, CornerDownRight, ChefHat, ChevronLeft, ChevronRight, Plus, ShoppingCart, Snowflake, Undo2 } from 'lucide-react'
import { MEAL_SLOT_LABELS, type MealSlot, type PlannedMeal } from '../../types'
import { slotsForDay } from '../../lib/mealSlots'
import { useMealSlots } from '../settings/useMealSlots'
import { Button, IconButton } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { listAllMeals, listPrepItems, listRecipes, markMealCooked, setMealsOnShoppingList, unmarkMealCooked } from '../../db/repositories'
import { addDays, parseISODate, toISODate } from '../../lib/dates'
import { newId } from '../../lib/ids'
import { encodeCombo } from '../../lib/comboShare'
import { allocatePrep } from '../../lib/planning'
import { minutesSavedWithPrepBases } from '../../lib/schedule'
import { navigate } from '../../lib/useHashRoute'
import { useSwipe } from '../../lib/useSwipe'
import { formatDay, formatRange, formatWeekday, isoWeekNumber, startOfWeek, weekDates } from '../../lib/week'
import { MealEditor } from './MealEditor'
import { PlannerMenuGroup } from '../menus/PlannerMenuGroup'
import { canAddStarter, groupSlotMeals } from '../../lib/menu'
import { AddStarterSheet } from '../menus/AddStarterSheet'
import { listMenus } from '../../db/menus'
import { COURSE_LABELS } from '../../types'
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
  const menus = useLiveQuery(() => listMenus(), [])
  const defaultServings = useDefaultServingsOr()
  const mealSlots = useMealSlots()
  const [editing, setEditing] = useState<{ draft: Omit<PlannedMeal, 'updatedAt'>; isNew: boolean } | null>(null)
  // Richtung des letzten Wochenwechsels – steuert die Einblend-Animation der neuen Woche.
  const [enterFrom, setEnterFrom] = useState<'left' | 'right' | null>(null)
  const daysRef = useRef<HTMLDivElement>(null)
  const [addingStarter, setAddingStarter] = useState<PlannedMeal | null>(null)

  const goWeek = (delta: number) => {
    setEnterFrom(delta > 0 ? 'right' : 'left')
    navigate('planner', toISODate(addDays(monday, delta * 7)))
  }
  // Nach links wischen = nächste Woche, nach rechts = vorherige (wie beim Blättern).
  const swipe = useSwipe({ onSwipe: (dir) => goWeek(dir === 'left' ? 1 : -1), dragTarget: daysRef, enabled: !editing && !addingStarter })

  const recipeMap = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const prepItems = useMemo(() => new Map((prepList ?? []).map((p) => [p.id, p])), [prepList])
  const menuMap = useMemo(() => new Map((menus ?? []).map((m) => [m.id, m])), [menus])
  const allocations = useMemo(() => allocatePrep(allMeals ?? [], recipeMap, prepItems, today), [allMeals, recipeMap, prepItems, today])

  if (!recipes || !prepList || !allMeals || !menus) return <p className="text-stone-500">Lade …</p>

  // Mehrere Mahlzeiten pro Slot sind möglich (z. B. zwei Personen im Haushalt planen gleichzeitig) – alle anzeigen.
  const mealsAt = (date: string, slot: MealSlot) =>
    allMeals
      .filter((m) => m.date === date && m.slot === slot)
      // stabil nach Name, damit Karten beim Abhaken oder Übernehmen nicht springen
      .sort((a, b) => mealName(a).localeCompare(mealName(b), 'de') || a.id.localeCompare(b.id))
  const mealName = (m: PlannedMeal) => m.custom?.name ?? m.combo?.name ?? recipeMap.get(m.recipeId)?.name ?? ''
  const weekMeals = allMeals.filter((m) => m.date >= from && m.date <= to)
  const weekOpen = weekMeals.filter((m) => !m.cookedAt)
  const weekPending = weekOpen.filter((m) => !m.onShoppingList)

  // Nur auf Knopfdruck: offene Mahlzeiten der Woche übernehmen und zur Liste wechseln
  const weekToShopping = async () => {
    await setMealsOnShoppingList(weekPending.map((m) => m.id), true)
    navigate('shopping', from, to)
  }

  const openNew = (date: string, slot: MealSlot) =>
    setEditing({
      isNew: true,
      draft: { id: newId(), date, slot, recipeId: '', servings: defaultServings, addonSelections: [], usePrepBase: false },
    })

  const renderMeal = (meal: PlannedMeal, slot: MealSlot) => {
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
            {meal.menuCourse && menuMap.has(meal.menuId ?? '') ? COURSE_LABELS[meal.menuCourse] : MEAL_SLOT_LABELS[slot]} · {meal.servings} Port.
          </p>
          <p className={`font-medium leading-snug ${meal.cookedAt ? 'text-stone-500 line-through' : ''}`}>
            {meal.custom?.name ?? meal.combo?.name ?? recipe?.name ?? 'Rezept gelöscht'}
          </p>
          <div className="mt-1 flex flex-wrap gap-1 text-xs">
            {meal.custom && (
              <span className="rounded-full bg-stone-200 px-2 py-0.5 text-stone-700">
                ohne Rezept{meal.custom.ingredients.length > 0 && ` · ${meal.custom.ingredients.length} ${meal.custom.ingredients.length === 1 ? 'Zutat' : 'Zutaten'}`}
              </span>
            )}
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
        {(recipe || meal.combo || meal.custom) && (
          <div className="mt-2 flex gap-1">
            {!meal.cookedAt && (recipe || meal.combo) && (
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
            {!meal.cookedAt && (
              <IconButton
                label={meal.onShoppingList ? 'Von der Einkaufsliste nehmen' : 'Auf die Einkaufsliste'}
                aria-pressed={Boolean(meal.onShoppingList)}
                onClick={() => void setMealsOnShoppingList([meal.id], !meal.onShoppingList)}
                className={meal.onShoppingList ? 'bg-green-700 !text-white hover:bg-green-800' : 'bg-white ring-1 ring-inset ring-stone-300'}
              >
                <ShoppingCart className="size-4" />
              </IconButton>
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
  }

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
        <Button variant="secondary" onClick={() => void weekToShopping()} disabled={weekOpen.length === 0}>
          <ShoppingCart className="size-4" />
          {weekPending.length > 0 ? `Woche auf die Einkaufsliste (${weekPending.length})` : 'Zur Einkaufsliste'}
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
              {slotsForDay(mealSlots, allMeals.filter((m) => m.date === date).map((m) => m.slot)).map((slot) => {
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
                    {groupSlotMeals(meals, (id) => menuMap.has(id)).map((group) =>
                      group.menuId ? (
                        <PlannerMenuGroup key={group.menuId} menu={menuMap.get(group.menuId)!} recipes={recipeMap} meals={group.meals} date={date} slot={slot}>
                          {group.meals.map((meal) => renderMeal(meal, slot))}
                        </PlannerMenuGroup>
                      ) : (
                        <div key={group.meals[0]!.id} className="space-y-1.5">
                          {renderMeal(group.meals[0]!, slot)}
                          {canAddStarter(group.meals[0]!, recipeMap.get(group.meals[0]!.recipeId), (id) => menuMap.has(id)) && (
                            <button
                              type="button"
                              onClick={() => setAddingStarter(group.meals[0]!)}
                              aria-label={`Vorspeise zu ${mealName(group.meals[0]!)} hinzufügen`}
                              className="ml-5 flex min-h-11 w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-xl border border-dashed border-terra/40 px-3 text-xs text-terra-600 hover:bg-terra-50"
                            >
                              <CornerDownRight className="size-4" aria-hidden /> Vorspeise hinzufügen
                            </button>
                          )}
                        </div>
                      ),
                    )}
                    <button
                      type="button"
                      onClick={() => openNew(date, slot)}
                      aria-label={`Weiteres Gericht zu ${MEAL_SLOT_LABELS[slot]} am ${formatDay(date)}`}
                      className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 text-xs text-stone-500 hover:border-green-700 hover:text-green-800"
                    >
                      <Plus className="size-4" /> Weiteres Gericht
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      </div>

      {addingStarter && recipeMap.get(addingStarter.recipeId) && (
        <AddStarterSheet
          meal={addingStarter}
          main={recipeMap.get(addingStarter.recipeId)!}
          recipes={recipes}
          allMeals={allMeals}
          onClose={() => setAddingStarter(null)}
        />
      )}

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
