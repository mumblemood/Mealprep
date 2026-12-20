import { chipClass } from '../../../components/ui/Chip'
import type { Facet } from '../../../lib/recipeFilter'

/** Filter-Chip mit Symbol und Trefferzahl; ausgegraut, wenn die Kombination leer wäre. */
export function FacetChip({ facet, count, active, onToggle }: { facet: Facet; count: number; active: boolean; onToggle: () => void }) {
  const empty = !active && count === 0
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={empty}
      onClick={onToggle}
      className={`${chipClass(active)} disabled:cursor-not-allowed disabled:opacity-40`}
    >
      <span aria-hidden>{facet.emoji}</span>
      {facet.label}
      <span className={`tabular-nums text-xs ${active ? 'text-chalk/70' : 'text-olive-500'}`}>{count}</span>
    </button>
  )
}
