import { chipClass } from '../../components/ui/Chip'
import { addDays, toISODate } from '../../lib/dates'
import { formatDay, formatWeekday } from '../../lib/week'
import { MEAL_SLOT_LABELS, type MealSlot } from '../../types'

/** Die nächsten Tage ab heute, für die Schnell-Auswahl beim Einplanen. */
export function upcomingDays(count = 14, from = new Date()): string[] {
  return Array.from({ length: count }, (_, i) => toISODate(addDays(from, i)))
}

interface Props {
  days: string[]
  date: string
  onDate: (date: string) => void
  slots: readonly MealSlot[]
  slot: MealSlot
  onSlot: (slot: MealSlot) => void
}

/** Tag- und Mahlzeit-Auswahl (nur die eingeschalteten Mahlzeiten) für Einplanen-Dialoge. */
export function DaySlotPicker({ days, date, onDate, slots, slot, onSlot }: Props) {
  const [today, tomorrow] = upcomingDays(2)
  return (
    <>
      <div>
        <p className="mb-1.5 text-sm font-medium text-olive-500">Tag</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Tag">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={date === d}
              onClick={() => onDate(d)}
              className={`${chipClass(date === d)} flex-col !gap-0 py-1 leading-tight`}
            >
              <span>{d === today ? 'Heute' : d === tomorrow ? 'Morgen' : formatWeekday(d)}</span>
              <span className="text-xs font-normal opacity-75">{formatDay(d)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Mahlzeit">
        {slots.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={slot === s} onClick={() => onSlot(s)} className={`${chipClass(slot === s)} justify-center`}>
            {MEAL_SLOT_LABELS[s]}
          </button>
        ))}
      </div>
    </>
  )
}
