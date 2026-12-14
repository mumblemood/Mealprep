import { Minus, Pencil, Plus, Snowflake } from 'lucide-react'
import type { PrepItem } from '../../types'
import { IconButton } from '../../components/ui/Button'
import { adjustPrepPortions } from '../../db/repositories'
import { getShelfInfo } from '../../lib/prepStatus'
import { parseISODate } from '../../lib/dates'
import { ShelfBadge } from './ShelfBadge'

const dateFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

function daysText(daysLeft: number): string {
  if (daysLeft < 0) return `seit ${-daysLeft} ${-daysLeft === 1 ? 'Tag' : 'Tagen'} abgelaufen`
  if (daysLeft === 0) return 'läuft heute ab'
  return `noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'}`
}

export function PrepItemCard({ item, onEdit }: { item: PrepItem; onEdit: () => void }) {
  const shelf = getShelfInfo(item)
  const empty = item.portionsAvailable <= 0
  return (
    <article className={`rounded-2xl border bg-white p-4 shadow-sm ${empty ? 'border-stone-200 opacity-70' : 'border-stone-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold">{item.name}</h3>
          <p className="text-xs text-stone-500">{item.category}</p>
        </div>
        <IconButton label={`${item.name} bearbeiten`} onClick={onEdit} className="-mr-2 -mt-2">
          <Pencil className="size-4" />
        </IconButton>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-600">
        <ShelfBadge status={shelf.status} />
        <span className="inline-flex items-center gap-1">
          <Snowflake className="size-3.5" aria-hidden />
          {dateFmt.format(parseISODate(item.frozenDate))}
        </span>
        <span>· {daysText(shelf.daysLeft)}</span>
      </div>

      {item.notes && <p className="mt-2 line-clamp-2 text-sm text-stone-600">{item.notes}</p>}

      <div className="mt-3 flex items-center justify-between rounded-xl bg-stone-100 p-1">
        <IconButton
          label="Eine Portion entnehmen"
          onClick={() => void adjustPrepPortions(item.id, -1)}
          disabled={empty}
          className="bg-white shadow-sm"
        >
          <Minus className="size-5" />
        </IconButton>
        <p className="text-center" aria-live="polite">
          <span className="text-2xl font-semibold tabular-nums">{item.portionsAvailable}</span>{' '}
          <span className="text-sm text-stone-600">{item.unit}</span>
        </p>
        <IconButton label="Eine Portion hinzufügen" onClick={() => void adjustPrepPortions(item.id, 1)} className="bg-white shadow-sm">
          <Plus className="size-5" />
        </IconButton>
      </div>
    </article>
  )
}
