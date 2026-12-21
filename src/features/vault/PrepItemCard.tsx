import { useState } from 'react'
import { BookOpen, Minus, Pencil, Plus } from 'lucide-react'
import { navigate } from '../../lib/useHashRoute'
import { STOCK_KIND_LABELS, type PrepItem, type StockBatch } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { consumeItem } from '../../db/repositories'
import { compareBatchesFifo, getBatchShelfInfo } from '../../lib/stock'
import { BatchRow } from './BatchRow'
import { ShelfBadge } from './ShelfBadge'
import { daysText, formatQty } from './stockUi'

const COLLAPSED = 3

interface Props {
  item: PrepItem
  /** Aktive Einlagerungen dieses Lebensmittels. */
  batches: StockBatch[]
  /** Rezepte, in denen dieser Baustein verwendet werden kann. */
  recipeNames?: string[]
  /** Rezept zum Selbermachen. */
  ownRecipe?: { id: string; name: string }
  onEdit: () => void
  onStore: () => void
  onOpenBatch: (batch: StockBatch) => void
}

export function PrepItemCard({ item, batches, recipeNames, ownRecipe, onEdit, onStore, onOpenBatch }: Props) {
  const [expanded, setExpanded] = useState(false)
  const sorted = [...batches].sort(compareBatchesFifo)
  const first = sorted[0]
  const shelf = first ? getBatchShelfInfo(first) : undefined
  const empty = item.portionsAvailable <= 0
  const visible = expanded ? sorted : sorted.slice(0, COLLAPSED)

  return (
    <article className={`min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm ${empty ? 'opacity-70' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold">{item.name}</h3>
          <p className="text-xs text-stone-500">
            {STOCK_KIND_LABELS[item.kind ?? 'prep']} · {item.category}
          </p>
        </div>
        <IconButton label={`${item.name} bearbeiten`} onClick={onEdit} className="-mr-2 -mt-2">
          <Pencil className="size-4" />
        </IconButton>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-600">
        {shelf ? (
          <>
            <ShelfBadge status={shelf.status} />
            <span>nächste: {daysText(shelf.daysLeft)}</span>
          </>
        ) : (
          <span className="rounded-full bg-stone-100 px-2 py-0.5 font-medium">leer</span>
        )}
      </div>

      {item.notes && <p className="mt-2 line-clamp-2 text-sm text-stone-600">{item.notes}</p>}

      {ownRecipe && (
        <button
          type="button"
          onClick={() => navigate('recipes', ownRecipe.id)}
          aria-label={`Rezept für ${item.name}`}
          className="-ml-1 mt-1 inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full px-2 text-sm font-medium text-green-800 hover:bg-green-50"
        >
          <BookOpen className="size-4 shrink-0" aria-hidden />
          <span className="truncate">Rezept: {ownRecipe.name}</span>
        </button>
      )}

      {recipeNames && recipeNames.length > 0 && (
        <p className="mt-1 line-clamp-2 text-xs text-stone-500">
          <span className="font-medium text-stone-700">Für:</span> {recipeNames.join(' · ')}
        </p>
      )}

      {sorted.length > 0 && (
        <ul className="-mx-2 mt-2 divide-y divide-stone-100" aria-label={`Einlagerungen von ${item.name}`}>
          {visible.map((b) => (
            <BatchRow key={b.id} batch={b} item={item} onOpen={() => onOpenBatch(b)} />
          ))}
        </ul>
      )}
      {sorted.length > COLLAPSED && (
        <button type="button" className="mt-1 min-h-9 text-sm font-medium text-green-800" onClick={() => setExpanded((e) => !e)}>
          {expanded ? 'Weniger anzeigen' : `Alle ${sorted.length} Einlagerungen anzeigen`}
        </button>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-stone-100 p-1">
        <IconButton
          label="Eine Portion entnehmen"
          title="Eine Portion entnehmen (älteste zuerst)"
          onClick={() => void consumeItem(item.id, 1)}
          disabled={empty}
          className="bg-white shadow-sm"
        >
          <Minus className="size-5" />
        </IconButton>
        <p className="text-center" aria-live="polite">
          <span className="text-2xl font-semibold tabular-nums">{formatQty(item.portionsAvailable)}</span>{' '}
          <span className="text-sm text-stone-600">{item.unit}</span>
        </p>
        <Button onClick={onStore} className="min-h-11 bg-white !text-green-900 shadow-sm hover:bg-green-50" aria-label={`${item.name} einlagern`}>
          <Plus className="size-4" /> Einlagern
        </Button>
      </div>
    </article>
  )
}
