import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { slotForHour } from '../../lib/mealSlots'
import type { MealSlot } from '../../types'
import { useMealSlots } from '../settings/useMealSlots'
import { DaySlotPicker, upcomingDays } from '../planner/DaySlotPicker'

interface Props {
  title: string
  /** Name des Menüs, oben im Dialog. */
  name: string
  submitLabel: string
  /** Vorauswahl (z. B. beim Verschieben). */
  initial?: { date: string; slot: MealSlot }
  /** Option „Zutaten gleich auf die Einkaufsliste“ anbieten. */
  offerShopping?: boolean
  onSubmit: (target: { date: string; slot: MealSlot; onShoppingList: boolean }) => Promise<void> | void
  onClose: () => void
}

/** Tag und Mahlzeit für ein Menü wählen – zum Einplanen und zum gemeinsamen Verschieben. */
export function MenuPlanSheet({ title, name, submitLabel, initial, offerShopping = false, onSubmit, onClose }: Props) {
  const now = new Date()
  const days = upcomingDays(14, now)
  if (initial && !days.includes(initial.date)) days.unshift(initial.date)
  const slots = useMealSlots()
  const [date, setDate] = useState(initial?.date ?? days[0]!)
  const [picked, setSlot] = useState<MealSlot | null>(initial?.slot ?? null)
  const slot = picked && slots.includes(picked) ? picked : slotForHour(now.getHours(), slots)
  const [toShopping, setToShopping] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault()
          Promise.resolve(onSubmit({ date, slot, onShoppingList: toShopping })).catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
        }}
      >
        <p className="font-semibold leading-snug">🍽️ {name}</p>
        <DaySlotPicker days={days} date={date} onDate={setDate} slots={slots} slot={slot} onSlot={setSlot} />
        {offerShopping && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-green-700" checked={toShopping} onChange={(e) => setToShopping(e.target.checked)} />
            Zutaten beider Gänge gleich auf die Einkaufsliste übernehmen
          </label>
        )}
        {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
        <Button type="submit" className="w-full">
          <CalendarPlus className="size-4" aria-hidden /> {submitLabel}
        </Button>
      </form>
    </Sheet>
  )
}
