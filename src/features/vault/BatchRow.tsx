import { ChevronRight } from 'lucide-react'
import type { PrepItem, StockBatch } from '../../types'
import { STORAGE_LOCATION_LABELS } from '../../types'
import { batchLabel, getBatchShelfInfo } from '../../lib/stock'
import { ShelfDot } from './ShelfBadge'
import { daysText, formatQty, formatShortDate, LOCATION_ICONS } from './stockUi'

/** Eine Einlagerung als antippbare Zeile. `showName` für die Lagerort-Übersicht. */
export function BatchRow({
  batch,
  item,
  showName = false,
  showLocation = true,
  onOpen,
}: {
  batch: StockBatch
  item: PrepItem
  showName?: boolean
  showLocation?: boolean
  onOpen: () => void
}) {
  const shelf = getBatchShelfInfo(batch)
  const Icon = LOCATION_ICONS[batch.location]
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-stone-50"
        aria-label={`Einlagerung ${batchLabel(batch.id)}: ${showName ? item.name + ', ' : ''}${formatQty(batch.quantity)} ${item.unit}, ${daysText(shelf.daysLeft)}`}
      >
        <ShelfDot status={shelf.status} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            {showName && <span className="truncate font-medium">{item.name}</span>}
            <span className={`tabular-nums ${showName ? 'text-sm text-stone-600' : 'font-medium'}`}>
              {formatQty(batch.quantity)} {item.unit}
            </span>
            <span className="rounded bg-stone-100 px-1 font-mono text-[11px] text-stone-500">{batchLabel(batch.id)}</span>
          </span>
          <span className="block truncate text-xs text-stone-500">
            {showLocation && (
              <>
                <Icon className="mr-0.5 inline size-3" aria-hidden />
                {batch.compartment ?? STORAGE_LOCATION_LABELS[batch.location]} ·{' '}
              </>
            )}
            ein {formatShortDate(batch.storedDate)} · bis {formatShortDate(batch.expiresOn)} · {daysText(shelf.daysLeft)}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-stone-400" aria-hidden />
      </button>
    </li>
  )
}
