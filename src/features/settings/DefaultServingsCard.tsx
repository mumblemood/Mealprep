import { Minus, Plus, Users } from 'lucide-react'
import { IconButton } from '../../components/ui/Button'
import { MAX_SERVINGS, setDefaultServings } from '../../db/preferences'
import { useDefaultServings } from './useDefaultServings'

/** Ein gemeinsamer, synchronisierter Standardwert für Bauküche, Planer, Rezeptansicht und neue Rezepte. */
export function DefaultServingsCard() {
  const value = useDefaultServings()
  if (value === undefined) return null
  const change = (n: number) => void setDefaultServings(n)
  return (
    <section aria-labelledby="default-servings" className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="default-servings" className="flex items-center gap-2 font-semibold">
          <Users className="size-5" aria-hidden /> Standard-Portionen
        </h3>
        <div className="flex items-center gap-2">
          <IconButton label="Weniger Portionen" disabled={value <= 1} onClick={() => change(value - 1)} className="bg-white ring-1 ring-inset ring-stone-300">
            <Minus className="size-4" />
          </IconButton>
          <output aria-live="polite" aria-label="Standard-Portionen" className="w-8 text-center text-xl font-semibold tabular-nums">
            {value}
          </output>
          <IconButton label="Mehr Portionen" disabled={value >= MAX_SERVINGS} onClick={() => change(value + 1)} className="bg-white ring-1 ring-inset ring-stone-300">
            <Plus className="size-4" />
          </IconButton>
        </div>
      </div>
      <p className="text-sm text-stone-500">
        Haushaltsgröße für alle Geräte im Sync. Gilt überall als Startwert: Bauküche, neue Mahlzeiten im Planer, Rezeptansicht (Gerichte und Tafeln) und neue Rezepte. Im Einzelfall kannst du die Zahl dort weiter anpassen.
      </p>
    </section>
  )
}
