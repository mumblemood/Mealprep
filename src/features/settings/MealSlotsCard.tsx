import { Utensils } from 'lucide-react'
import { Switch } from '../../components/ui/Switch'
import { setExtraMealSlot } from '../../db/preferences'
import { MEAL_SLOT_LABELS, OPTIONAL_MEAL_SLOTS, type MealSlot } from '../../types'
import { useExtraMealSlots } from './useMealSlots'

const HINTS: Partial<Record<MealSlot, string>> = {
  breakfast: 'Eigene Zeile vor dem Mittagessen',
  snack: 'Eigene Zeile zwischen Mittag und Abend',
}

/** Frühstück und Snack im Planer zuschalten – gilt für alle Geräte im Haushalt. */
export function MealSlotsCard() {
  const extra = useExtraMealSlots()
  return (
    <section aria-labelledby="meal-slots" className="space-y-2 rounded-2xl border border-stone-200 bg-white p-4">
      <h3 id="meal-slots" className="flex items-center gap-2 font-semibold">
        <Utensils className="size-5" aria-hidden /> Mahlzeiten im Planer
      </h3>
      <p className="text-sm text-stone-500">Mittag und Abend sind immer da. Was du hier zuschaltest, sehen alle im Haushalt.</p>
      {OPTIONAL_MEAL_SLOTS.map((slot) => (
        <Switch
          key={slot}
          checked={extra.includes(slot)}
          onChange={(on) => void setExtraMealSlot(slot, on)}
          label={MEAL_SLOT_LABELS[slot]}
          hint={HINTS[slot]}
        />
      ))}
    </section>
  )
}
