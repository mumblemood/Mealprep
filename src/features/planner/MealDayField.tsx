import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { MEAL_SLOT_LABELS, type ISODate, type MealSlot, type PlannedMeal } from '../../types'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { slotsForDay } from '../../lib/mealSlots'
import { startersOf } from '../../lib/starters'
import { formatLongDay } from '../../lib/week'
import { useMealSlots } from '../settings/useMealSlots'
import { DaySlotPicker, upcomingDays } from './DaySlotPicker'

interface Props {
  date: ISODate
  slot: MealSlot
  /** Die Mahlzeit, wie sie gerade gespeichert ist. */
  saved: Omit<PlannedMeal, 'updatedAt'>
  allMeals: PlannedMeal[]
  onChange: (to: { date: ISODate; slot: MealSlot }) => void
}

/** Tag und Mahlzeit eines geplanten Gerichts mit „Verschieben“; gespeichert wird erst mit dem Formular. */
export function MealDayField({ date, slot, saved, allMeals, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const enabled = useMealSlots()
  const starters = startersOf(allMeals, saved.id).length
  const isStarter = allMeals.some((m) => startersOf(allMeals, m.id).some((s) => s.id === saved.id))
  const hint = isStarter
    ? 'Nur diese Vorspeise wandert, das Hauptgericht bleibt.'
    : starters > 1
      ? 'Die Vorspeisen wandern mit.'
      : starters === 1
        ? 'Die Vorspeise wandert mit.'
        : null
  return (
    <section aria-label="Tag und Mahlzeit" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-stone-500">
          {formatLongDay(date)} · {MEAL_SLOT_LABELS[slot]}
        </p>
        <Button variant="secondary" className="shrink-0" aria-expanded={open} onClick={() => setOpen(!open)}>
          <CalendarDays className="size-4" aria-hidden /> Verschieben
        </Button>
      </div>
      {open && (
        <div className="space-y-3 rounded-xl border border-stone-200 p-3">
          <DaySlotPicker
            days={upcomingDays()}
            date={date}
            onDate={(d) => onChange({ date: d, slot })}
            // auch eine inzwischen ausgeschaltete Mahlzeit bleibt wählbar, wenn das Gericht dort steht
            slots={slotsForDay(enabled, [saved.slot])}
            slot={slot}
            onSlot={(s) => onChange({ date, slot: s })}
          />
          <Field label="Anderer Tag">
            <TextInput type="date" value={date} onChange={(e) => e.target.value && onChange({ date: e.target.value, slot })} />
          </Field>
          {hint && <p className="text-sm text-stone-500">{hint}</p>}
        </div>
      )}
    </section>
  )
}
