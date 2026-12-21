import { Leaf, Sprout, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { chipClass } from '../../components/ui/Chip'
import { DIET_FILTER_LABELS, type DietFilter } from '../../types'

const ICONS: Record<DietFilter, LucideIcon> = { all: UtensilsCrossed, vegetarian: Leaf, vegan: Sprout }

/** Schnellschalter Alles / Vegetarisch / Vegan für die Bauküche. */
export function DietToggle({ value, onChange }: { value: DietFilter; onChange: (d: DietFilter) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Ernährung">
      {(Object.keys(DIET_FILTER_LABELS) as DietFilter[]).map((d) => {
        const Icon = ICONS[d]
        return (
          <button key={d} type="button" role="radio" aria-checked={value === d} className={chipClass(value === d)} onClick={() => onChange(d)}>
            <Icon className="size-4" aria-hidden /> {DIET_FILTER_LABELS[d]}
          </button>
        )
      })}
    </div>
  )
}
