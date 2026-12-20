import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { GROUP_LABELS, type Facet, type FacetGroupId } from '../../../lib/recipeFilter'
import { FacetChip } from './FacetChip'

const PANEL_GROUPS: FacetGroupId[] = ['art', 'zubereitung', 'eigenschaft', 'diaet', 'zeit', 'quelle', 'weitere']

/**
 * Alle übrigen Tags, nach Gruppen sortiert, jede Gruppe einklappbar.
 * Leere Facetten (im ganzen Bestand ohne Rezept) bleiben weg.
 */
export function FilterPanel({
  facets,
  counts,
  totals,
  active,
  onToggle,
}: {
  facets: Facet[]
  counts: ReadonlyMap<string, number>
  totals: ReadonlyMap<string, number>
  active: readonly string[]
  onToggle: (key: string) => void
}) {
  const [open, setOpen] = useState<ReadonlySet<FacetGroupId>>(() => new Set(['art']))
  const toggleGroup = (g: FacetGroupId) =>
    setOpen((s) => {
      const next = new Set(s)
      if (next.has(g)) next.delete(g)
      else next.add(g)
      return next
    })

  return (
    <div className="space-y-2">
      {PANEL_GROUPS.map((g) => {
        const items = facets.filter((f) => f.group === g && ((totals.get(f.key) ?? 0) > 0 || active.includes(f.key)))
        if (items.length === 0) return null
        const activeHere = items.filter((f) => active.includes(f.key)).length
        const isOpen = open.has(g) || activeHere > 0
        const id = `filtergruppe-${g}`
        return (
          <section key={g} className="rounded-2xl bg-white ring-1 ring-inset ring-chalk-300">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => toggleGroup(g)}
                className="flex min-h-11 w-full items-center justify-between gap-2 px-4 text-left font-medium"
              >
                <span>
                  {GROUP_LABELS[g]}
                  {activeHere > 0 && <span className="ml-2 rounded-full bg-terra px-2 py-0.5 text-xs text-white">{activeHere}</span>}
                </span>
                <ChevronDown className={`size-5 text-olive-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
              </button>
            </h3>
            {isOpen && (
              <div id={id} className="flex flex-wrap gap-2 px-3 pb-3">
                {items.map((f) => (
                  <FacetChip key={f.key} facet={f} count={counts.get(f.key) ?? 0} active={active.includes(f.key)} onToggle={() => onToggle(f.key)} />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
