import { X } from 'lucide-react'
import type { Facet } from '../../../lib/recipeFilter'

/** Leiste der aktiven Filter – jeder mit einem Tipp entfernbar. */
export function ActiveFilters({ facets, active, onRemove, onClear }: { facets: Facet[]; active: readonly string[]; onRemove: (key: string) => void; onClear: () => void }) {
  if (active.length === 0) return null
  const byKey = new Map(facets.map((f) => [f.key, f]))
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Aktive Filter">
      {active.map((k) => {
        const f = byKey.get(k)
        const label = f?.label ?? k.replace(/^tag:/, '')
        return (
          <button
            key={k}
            type="button"
            onClick={() => onRemove(k)}
            aria-label={`Filter ${label} entfernen`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-olive pl-3 pr-2 text-sm font-medium text-chalk"
          >
            {f && <span aria-hidden>{f.emoji}</span>}
            {label}
            <X className="size-4 opacity-70" aria-hidden />
          </button>
        )
      })}
      <button type="button" onClick={onClear} className="min-h-11 px-2 text-sm font-medium text-terra-600 underline-offset-2 hover:underline">
        Alle zurücksetzen
      </button>
    </div>
  )
}
