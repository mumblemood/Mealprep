import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Blocks, BookOpen, CheckCircle2, CornerDownRight, ChevronLeft, ChevronRight, Plus, ShoppingCart, Snowflake, Undo2 } from 'lucide-react'
import { MEAL_SLOT_LABELS, type MealSlot, type PlannedMeal } from '../../types'
import { slotsForDay } from '../../lib/mealSlots'
import { useMealSlots } from '../settings/useMealSlots'
import { Button, IconButton } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { listAllMeals, listPrepItems, listRecipes, markMealCooked, setMealsOnShoppingList, unmarkMealCooked } from '../../db/repositories'
import { addDays, parseISODate, toISODate } from '../../lib/dates'
import { newId } from '../../lib/ids'
import { encodeCombo } from '../../lib/comboShare'
import { allocatePrep, plannedMealName } from '../../lib/planning'
import { minutesSavedWithPrepBases } from '../../lib/schedule'
import { isRestoredEntry } from '../../lib/scrollMemory'
import { navigate, routeHash } from '../../lib/useHashRoute'
import { useSwipe } from '../../lib/useSwipe'
import { formatDay, formatRange, formatWeekday, isoWeekNumber, startOfWeek, weekDates } from '../../lib/week'
import { MealEditor } from './MealEditor'
import { canAddStarter, formatShare, groupStarters, portionShares } from '../../lib/starters'
import { AddStarterSheet } from './AddStarterSheet'
import { COURSE_LABELS } from '../../types'
import { useCourseShares } from '../settings/useCourseShares'
import { useDefaultServingsOr } from '../settings/useDefaultServings'

/** Routen: `#/planner[/:datum]`, `/:datum/meal/:mealId` (Detailansicht der Mahlzeit offen, z. B. aus der Einkaufsliste). */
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
  const mealSlots = useMealSlots()
  const courseShares = useCourseShares()
  const [editing, setEditing] = useState<{ draft: Omit<PlannedMeal, 'updatedAt'>; isNew: boolean } | null>(null)
  // Richtung des letzten Wochenwechsels – steuert die Einblend-Animation der neuen Woche.
  const [enterFrom, setEnterFrom] = useState<'left' | 'right' | null>(null)
  const daysRef = useRef<HTMLDivElement>(null)
  // Per Link geöffnete Mahlzeit; `closedLink` merkt sich, dass die Detailansicht geschlossen wurde.
  const linkedId = params[1] === 'meal' ? params[2] : undefined
  const [closedLink, setClosedLink] = useState<string | null>(null)
  const linkedMeal = linkedId ? allMeals?.find((m) => m.id === linkedId) : undefined
  const [addingStarter, setAddingStarter] = useState<PlannedMeal | null>(null)

  // Verlinkte Mahlzeit in den Blick holen, damit sie nach dem Schließen sichtbar ist
  const linkedLoaded = recipes && prepList ? linkedMeal?.id : undefined
  useEffect(() => {
    if (linkedLoaded) document.getElementById(`meal-${linkedLoaded}`)?.scrollIntoView?.({ block: 'center' })
  }, [linkedLoaded])

  // Ohne Datum geöffnet: beim heutigen Tag starten. Montag steht ohnehin oben, und wer
  // zurückkommt, landet wieder an seiner alten Stelle.
  const startAtToday = !params[0] && recipes !== undefined && prepList !== undefined && allMeals !== undefined
  useEffect(() => {
    if (!startAtToday || isRestoredEntry() || today === from) return
    document.getElementById(`day-${today}`)?.scrollIntoView?.({ block: 'start' })
  }, [startAtToday]) // nur beim Öffnen, nicht bei jeder Änderung am Plan

  const open = editing ?? (linkedMeal && linkedMeal.id !== closedLink ? { draft: linkedMeal, isNew: false } : null)
  const closeEditor = () => {
    setEditing(null)
    setClosedLink(linkedId ?? null)
  }

  const goWeek = (delta: number) => {
    setEnterFrom(delta > 0 ? 'right' : 'left')
    navigate('planner', toISODate(addDays(monday, delta * 7)))
  }
  // Nach links wischen = nächste Woche, nach rechts = vorherige (wie beim Blättern).
  const swipe = useSwipe({ onSwipe: (dir) => goWeek(dir === 'left' ? 1 : -1), dragTarget: daysRef, enabled: !open && !addingStarter })

  const recipeMap = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const prepItems = useMemo(() => new Map((prepList ?? []).map((p) => [p.id, p])), [prepList])
  const allocations = useMemo(() => allocatePrep(allMeals ?? [], recipeMap, prepItems, today, courseShares), [allMeals, recipeMap, prepItems, today, courseShares])
  const shares = useMemo(() => portionShares(allMeals ?? [], recipeMap, courseShares), [allMeals, recipeMap, courseShares])

  if (!recipes || !prepList || !allMeals) return <p className="text-stone-500">Lade …</p>

  // Mehrere Mahlzeiten pro Slot sind möglich (z. B. zwei Personen im Haushalt planen gleichzeitig) – alle anzeigen.
  const mealsAt = (date: string, slot: MealSlot) =>
    allMeals
      .filter((m) => m.date === date && m.slot === slot)
      // stabil nach Name, damit Karten beim Abhaken oder Übernehmen nicht springen
      .sort((a, b) => mealName(a).localeCompare(mealName(b), 'de') || a.id.localeCompare(b.id))
  const mealName = (m: PlannedMeal) => plannedMealName(m, recipeMap)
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

  const openRecipe = (meal: Omit<PlannedMeal, 'updatedAt'>) => {
    const share = shares.get(meal.id) ?? 1
    if (meal.combo) navigate('build', 'cook', encodeCombo({ ...meal.combo, servings: meal.servings }), ...(share !== 1 ? [String(Math.round(share * 100))] : []))
    else navigate('recipes', meal.recipeId, 'meal', meal.id)
  }
  // Aus der Detailansicht: „Zurück“ soll wieder in der Detailansicht landen
  const openRecipeFromDetails = (meal: Omit<PlannedMeal, 'updatedAt'>) => {
    history.replaceState(history.state, '', routeHash('planner', meal.date, 'meal', meal.id))
    openRecipe(meal)
  }

  const renderMeal = (meal: PlannedMeal, slot: MealSlot, isStarter = false) => {
    const recipe = recipeMap.get(meal.recipeId)
    const share = shares.get(meal.id) ?? 1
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
        id={`meal-${meal.id}`}
        className={`rounded-xl border p-2.5 ${meal.id === linkedId ? 'ring-2 ring-terra/50 ' : ''}${meal.cookedAt ? 'border-green-200 bg-green-50/60' : 'border-stone-200 bg-stone-50'}`}
      >
        <button type="button" className="w-full text-left" onClick={() => setEditing({ draft: meal, isNew: false })}>
          <p className="text-xs text-stone-500">
            {isStarter ? COURSE_LABELS.starter : MEAL_SLOT_LABELS[slot]} · {meal.servings} Port.{share !== 1 && ` · ${formatShare(share)} Menge`}
          </p>
          <p className={`font-medium leading-snug ${meal.cookedAt ? 'text-stone-500 line-through' : ''}`}>
            {meal.custom?.name ?? meal.combo?.name ?? recipe?.name ?? 'Rezept gelöscht'}
          </p>
          <div className="mt-1 flex flex-wrap gap-1 text-xs">
            {meal.onShoppingList && !meal.cookedAt && (
              <span role="img" aria-label="Auf der Einkaufsliste" title="Auf der Einkaufsliste" className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-green-800">
                <ShoppingCart className="size-3.5" aria-hidden />
              </span>
            )}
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
            {(recipe || meal.combo) && (
              <Button
                variant="secondary"
                className="min-h-9 flex-1 px-2 text-xs"
                aria-label={`Rezept öffnen: ${mealName(meal)}`}
                onClick={() => openRecipe(meal)}
              >
                <BookOpen className="size-4" aria-hidden /> Rezept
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
          <div key={date} id={`day-${date}`} className={`scroll-mt-20 rounded-2xl border bg-white p-3 ${date === today ? 'border-green-700 ring-2 ring-green-700/15' : 'border-stone-200'}`}>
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
                    {groupStarters(meals).map(({ meal, starters }) => (
                      <div key={meal.id} className="space-y-1.5">
                        {renderMeal(meal, slot)}
                        {starters.length > 0 && (
                          <div className="ml-5 space-y-1.5 border-l-2 border-terra/30 pl-2" aria-label={`Vorspeise zu ${mealName(meal)}`}>
                            {starters.map((st) => renderMeal(st, slot, true))}
                          </div>
                        )}
                        {starters.length === 0 && canAddStarter(meal) && (
                          <button
                            type="button"
                            onClick={() => setAddingStarter(meal)}
                            aria-label={`Vorspeise zu ${mealName(meal)} hinzufügen`}
                            className="ml-5 flex min-h-11 w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-xl border border-dashed border-terra/40 px-3 text-xs text-terra-600 hover:bg-terra-50"
                          >
                            <CornerDownRight className="size-4" aria-hidden /> Vorspeise hinzufügen
                          </button>
                        )}
                      </div>
                    ))}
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

      {addingStarter && (
        <AddStarterSheet
          meal={addingStarter}
          mainName={mealName(addingStarter) || 'Gericht'}
          recipes={recipes}
          allMeals={allMeals}
          onClose={() => setAddingStarter(null)}
        />
      )}

      {open && (
        <Sheet title={open.isNew ? 'Mahlzeit planen' : 'Mahlzeit bearbeiten'} onClose={closeEditor}>
          <MealEditor
            key={open.draft.id}
            draft={open.draft}
            isNew={open.isNew}
            recipes={recipes}
            prepItems={prepItems}
            allMeals={allMeals}
            today={today}
            onDone={closeEditor}
            onOpenRecipe={openRecipeFromDetails}
          />
        </Sheet>
      )}
    </section>
  )
}
