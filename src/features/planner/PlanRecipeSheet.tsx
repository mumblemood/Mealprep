import { useState } from 'react'
import { CalendarPlus, Minus, Plus } from 'lucide-react'
import { savePlannedMeal } from '../../db/repositories'
import { Button, IconButton } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { newId } from '../../lib/ids'
import { slotForHour } from '../../lib/mealSlots'
import type { MealSlot, Recipe } from '../../types'
import { useMealSlots } from '../settings/useMealSlots'
import { DaySlotPicker, upcomingDays } from './DaySlotPicker'

interface Props {
  recipe: Recipe
  servings: number
  onClose: () => void
  onPlanned: (date: string, slot: MealSlot) => void
}

/** Rezept aus der Detailansicht einplanen: Tag, Mahlzeit und Portionen wählen. */
export function PlanRecipeSheet({ recipe, servings: initialServings, onClose, onPlanned }: Props) {
  const now = new Date()
  const days = upcomingDays(14, now)
  const slots = useMealSlots()
  const [date, setDate] = useState(days[0]!)
  const [picked, setSlot] = useState<MealSlot | null>(null)
  // Vorauswahl nach Uhrzeit, sobald die eingeschalteten Mahlzeiten geladen sind
  const slot = picked && slots.includes(picked) ? picked : slotForHour(now.getHours(), slots)
  const [servings, setServings] = useState(Math.max(1, Math.round(initialServings)))
  const hasBases = recipe.usablePrepBases.length > 0
  const [usePrepBase, setUsePrepBase] = useState(hasBases)
  const [toShopping, setToShopping] = useState(false)

  const submit = async () => {
    await savePlannedMeal({
      id: newId(),
      date,
      slot,
      recipeId: recipe.id,
      servings,
      addonSelections: [],
      usePrepBase: hasBases && usePrepBase,
      onShoppingList: toShopping,
    })
    onPlanned(date, slot)
  }

  return (
    <Sheet title="Rezept einplanen" onClose={onClose}>
      <form
        className="space-y-4"
        aria-label="Rezept einplanen"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <p className="font-semibold leading-snug">{recipe.name}</p>
        <DaySlotPicker days={days} date={date} onDate={setDate} slots={slots} slot={slot} onSlot={setSlot} />
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-stone-600">{recipe.kind === 'platter' ? 'Personen' : 'Portionen'}</span>
          <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1" role="group" aria-label="Portionen">
            <IconButton label="Portionen verringern" onClick={() => setServings((n) => Math.max(1, n - 1))} disabled={servings <= 1} className="bg-white">
              <Minus className="size-4" />
            </IconButton>
            <span className="min-w-8 text-center font-semibold tabular-nums">{servings}</span>
            <IconButton label="Portionen erhöhen" onClick={() => setServings((n) => Math.min(20, n + 1))} disabled={servings >= 20} className="bg-white">
              <Plus className="size-4" />
            </IconButton>
          </div>
        </div>
        {hasBases && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-green-700" checked={usePrepBase} onChange={(e) => setUsePrepBase(e.target.checked)} />
            Vorhandene Baukasten-Basis verwenden
          </label>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-green-700" checked={toShopping} onChange={(e) => setToShopping(e.target.checked)} />
          Zutaten gleich auf die Einkaufsliste übernehmen
        </label>
        <Button type="submit" className="w-full">
          <CalendarPlus className="size-4" aria-hidden /> Einplanen
        </Button>
      </form>
    </Sheet>
  )
}
