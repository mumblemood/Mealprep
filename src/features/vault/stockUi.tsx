import { Package, Refrigerator, Snowflake, type LucideIcon } from 'lucide-react'
import type { StorageLocation } from '../../types'
import { parseISODate } from '../../lib/dates'

export const LOCATION_ICONS: Record<StorageLocation, LucideIcon> = {
  freezer: Snowflake,
  fridge: Refrigerator,
  pantry: Package,
}

const dateFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
const shortFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })

export const formatDate = (iso: string) => dateFmt.format(parseISODate(iso))
export const formatShortDate = (iso: string) => shortFmt.format(parseISODate(iso))

export function daysText(daysLeft: number): string {
  if (daysLeft < 0) return `seit ${-daysLeft} ${-daysLeft === 1 ? 'Tag' : 'Tagen'} abgelaufen`
  if (daysLeft === 0) return 'läuft heute ab'
  return `noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'}`
}

export const formatQty = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })

/** Filter-Chips (horizontal scrollbar). */
export function ChipRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { id: T; label: string; count?: number }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-9 shrink-0 rounded-full px-3 text-sm font-medium ${
            value === o.id ? 'bg-green-800 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-300'
          }`}
        >
          {o.label} {o.count !== undefined && <span className="opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}
