import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { savePlannedMeal } from '../../db/repositories'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { Sheet } from '../../components/ui/Sheet'
import { newId } from '../../lib/ids'
import type { MealSlot } from '../../types'
import { slotForHour } from '../../lib/mealSlots'
import { useMealSlots } from '../settings/useMealSlots'
import type { ComboDraft } from './useComboDraft'
import { DaySlotPicker, upcomingDays } from '../planner/DaySlotPicker'

interface Props {
  draft: ComboDraft
  suggestion: string
  onClose: () => void
  onPlanned: (date: string, slot: MealSlot) => void
}

/** Teller direkt in die Wochenplanung übernehmen – ohne ihn ins Rezeptbuch zu speichern. */
export function PlanComboSheet({ draft, suggestion, onClose, onPlanned }: Props) {
  const today = new Date()
  const days = upcomingDays(14, today)
  const [date, setDate] = useState(days[0]!)
  const slots = useMealSlots()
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
        <DaySlotPicker days={days} date={date} onDate={setDate} slots={slots} slot={slot} onSlot={setSlot} />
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
