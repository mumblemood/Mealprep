import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { savePlannedMeal } from '../../db/repositories'
import { Button } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { Field, TextInput } from '../../components/ui/Field'
import { Sheet } from '../../components/ui/Sheet'
import { addDays, toISODate } from '../../lib/dates'
import { newId } from '../../lib/ids'
import { formatDay, formatWeekday } from '../../lib/week'
import { MEAL_SLOT_LABELS, type MealSlot } from '../../types'
import { slotForHour } from '../../lib/mealSlots'
import { useEnabledMealSlots } from '../settings/useMealSlots'
import type { ComboDraft } from './useComboDraft'

interface Props {
  draft: ComboDraft
  suggestion: string
  onClose: () => void
  onPlanned: (date: string, slot: MealSlot) => void
}

/** Teller direkt in die Wochenplanung übernehmen – ohne ihn ins Rezeptbuch zu speichern. */
export function PlanComboSheet({ draft, suggestion, onClose, onPlanned }: Props) {
  const today = new Date()
  const days = Array.from({ length: 14 }, (_, i) => toISODate(addDays(today, i)))
  const [date, setDate] = useState(days[0]!)
  const slots = useEnabledMealSlots()
  const [picked, setSlot] = useState<MealSlot | null>(null)
  // Vorauswahl nach Uhrzeit, sobald die zugeschalteten Mahlzeiten geladen sind
  const slot = picked ?? slotForHour(today.getHours(), slots)
  const [name, setName] = useState(suggestion)
  const [toShopping, setToShopping] = useState(false)

  const submit = async () => {
    await savePlannedMeal({
      id: newId(),
      date,
      slot,
      recipeId: '',
      combo: { name: name.trim() || suggestion, picks: { ...draft.picks }, spice: draft.spice, focus: draft.focus },
      servings: draft.servings,
      addonSelections: [],
      usePrepBase: false,
      onShoppingList: toShopping,
    })
    onPlanned(date, slot)
  }

  return (
    <Sheet title="Teller einplanen" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Field label="Name im Plan">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium text-olive-500">Tag</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Tag">
            {days.map((d, i) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={date === d}
                onClick={() => setDate(d)}
                className={`${chipClass(date === d)} flex-col !gap-0 py-1 leading-tight`}
              >
                <span>{i === 0 ? 'Heute' : i === 1 ? 'Morgen' : formatWeekday(d)}</span>
                <span className="text-xs font-normal opacity-75">{formatDay(d)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Mahlzeit">
          {slots.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={slot === s} onClick={() => setSlot(s)} className={`${chipClass(slot === s)} justify-center`}>
              {MEAL_SLOT_LABELS[s]}
            </button>
          ))}
        </div>
        <p className="text-sm text-olive-700">{draft.servings} {draft.servings === 1 ? 'Portion' : 'Portionen'}</p>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-terra" checked={toShopping} onChange={(e) => setToShopping(e.target.checked)} />
          Zutaten gleich auf die Einkaufsliste übernehmen
        </label>
        <Button type="submit" className="w-full">
          <CalendarPlus className="size-4" aria-hidden /> Einplanen
        </Button>
      </form>
    </Sheet>
  )
}
