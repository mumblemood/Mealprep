import type { ShelfStatus } from '../../types'
import { SHELF_STATUS_LABELS } from '../../lib/prepStatus'

const STYLES: Record<ShelfStatus, string> = {
  fresh: 'bg-green-100 text-green-800 ring-green-600/30',
  useSoon: 'bg-amber-100 text-amber-800 ring-amber-600/30',
  expired: 'bg-red-100 text-red-800 ring-red-600/30',
}
const DOT: Record<ShelfStatus, string> = { fresh: 'bg-green-600', useSoon: 'bg-amber-500', expired: 'bg-red-600' }

export function ShelfBadge({ status }: { status: ShelfStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}>
      <span className={`size-2 rounded-full ${DOT[status]}`} aria-hidden />
      {SHELF_STATUS_LABELS[status]}
    </span>
  )
}

export function ShelfDot({ status }: { status: ShelfStatus }) {
  return <span className={`size-2.5 shrink-0 rounded-full ${DOT[status]}`} title={SHELF_STATUS_LABELS[status]} aria-hidden />
}
