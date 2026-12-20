import type { PrepItem, StockBatch, StorageLocation } from '../../types'
import { STORAGE_LOCATION_LABELS } from '../../types'
import { buildStockOverview } from '../../lib/stock'
import { BatchRow } from './BatchRow'
import { formatQty, LOCATION_ICONS } from './stockUi'

/** Lagerort-Ansicht: was liegt wo? Nach Ort und Fach gruppiert, dringendes zuerst. */
export function StockOverview({
  batches,
  items,
  location,
  onOpenBatch,
}: {
  batches: StockBatch[]
  items: ReadonlyMap<string, PrepItem>
  location: StorageLocation | 'all'
  onOpenBatch: (b: StockBatch) => void
}) {
  const groups = buildStockOverview(batches, items).filter((g) => location === 'all' || g.location === location)
  if (groups.length === 0)
    return (
      <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
        {location === 'all' ? 'Noch nichts eingelagert.' : `Im ${STORAGE_LOCATION_LABELS[location]} liegt nichts.`}
      </p>
    )
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => {
        const Icon = LOCATION_ICONS[g.location]
        return (
          <section key={g.location} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm" aria-label={STORAGE_LOCATION_LABELS[g.location]}>
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <Icon className="size-5 text-green-800" aria-hidden />
              {STORAGE_LOCATION_LABELS[g.location]}
              <span className="text-sm font-normal text-stone-500">· {g.total} Einlagerungen</span>
            </h3>
            {g.compartments.map((c) => {
              const totals = new Map<string, number>()
              for (const e of c.entries) totals.set(e.item.unit, (totals.get(e.item.unit) ?? 0) + e.batch.quantity)
              return (
                <div key={c.compartment} className="mt-3">
                  <h4 className="flex justify-between text-xs font-semibold uppercase tracking-wide text-stone-500">
                    <span>{c.compartment}</span>
                    <span className="font-normal normal-case">
                      {[...totals].map(([unit, n]) => `${formatQty(n)} ${unit}`).join(' · ')}
                    </span>
                  </h4>
                  <ul className="-mx-2 divide-y divide-stone-100">
                    {c.entries.map((e) => (
                      <BatchRow key={e.batch.id} batch={e.batch} item={e.item} showName showLocation={false} onOpen={() => onOpenBatch(e.batch)} />
                    ))}
                  </ul>
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
