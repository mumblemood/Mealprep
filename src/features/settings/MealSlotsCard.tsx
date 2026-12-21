import { Utensils } from 'lucide-react'
import { Switch } from '../../components/ui/Switch'
import { setMealSlot } from '../../db/preferences'
import { MEAL_SLOT_LABELS, MEAL_SLOTS } from '../../types'
import { useMealSlots } from './useMealSlots'

/** Mahlzeiten im Planer ein- und ausschalten – gilt für alle Geräte im Haushalt. */
export function MealSlotsCard() {
  const enabled = useMealSlots()
  return (
    <section aria-labelledby="meal-slots" className="space-y-2 rounded-2xl border border-stone-200 bg-white p-4">
      <h3 id="meal-slots" className="flex items-center gap-2 font-semibold">
        <Utensils className="size-5" aria-hidden /> Mahlzeiten im Planer
      </h3>
      <p className="text-sm text-stone-500">
        Was du hier einschaltest, sehen alle im Haushalt. Eine Mahlzeit bleibt immer an. Schon Geplantes bleibt sichtbar, auch wenn du die Mahlzeit ausschaltest.
      </p>
      {MEAL_SLOTS.map((slot) => {
        const on = enabled.includes(slot)
        const last = on && enabled.length === 1
        return (
          <Switch
            key={slot}
            checked={on}
            disabled={last}
            onChange={(v) => void setMealSlot(slot, v)}
            label={MEAL_SLOT_LABELS[slot]}
            {...(last ? { hint: 'Mindestens eine Mahlzeit bleibt an' } : {})}
          />
        )
      })}
    </section>
  )
}
