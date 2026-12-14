import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import type { PrepItem, ShelfStatus } from '../../types'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { Sheet } from '../../components/ui/Sheet'
import { listPrepItems } from '../../db/repositories'
import { getShelfInfo } from '../../lib/prepStatus'
import { PrepItemCard } from './PrepItemCard'
import { emptyPrepItem, PrepItemForm } from './PrepItemForm'

type Filter = 'all' | ShelfStatus
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Alle' },
  { id: 'expired', label: 'Abgelaufen' },
  { id: 'useSoon', label: 'Bald verbrauchen' },
  { id: 'fresh', label: 'Frisch' },
]
const URGENCY: Record<ShelfStatus, number> = { expired: 0, useSoon: 1, fresh: 2 }

export function PrepVault() {
  const items = useLiveQuery(() => listPrepItems(), [])
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<{ item: Omit<PrepItem, 'updatedAt'>; isNew: boolean } | null>(null)

  const sorted = useMemo(() => {
    const withInfo = (items ?? []).map((item) => ({ item, shelf: getShelfInfo(item) }))
    withInfo.sort((a, b) => URGENCY[a.shelf.status] - URGENCY[b.shelf.status] || a.shelf.daysLeft - b.shelf.daysLeft)
    return withInfo
  }, [items])

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: sorted.length, fresh: 0, useSoon: 0, expired: 0 }
    for (const { shelf } of sorted) c[shelf.status]++
    return c
  }, [sorted])

  const visible = sorted.filter(({ shelf }) => filter === 'all' || shelf.status === filter)
  const totalPortions = sorted.reduce((sum, { item }) => sum + item.portionsAvailable, 0)

  return (
    <section>
      <PageHeader
        title="Pre-Prep-Tresor"
        subtitle={`${sorted.length} Basen · ${totalPortions} Portionen eingelagert`}
        actions={
          <Button onClick={() => setEditing({ item: emptyPrepItem(), isNew: true })}>
            <Plus className="size-4" /> Basis
          </Button>
        }
      />

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Nach Haltbarkeit filtern">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`min-h-9 shrink-0 rounded-full px-3 text-sm font-medium ${
              filter === f.id ? 'bg-green-800 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-300'
            }`}
          >
            {f.label} <span className="opacity-70">{counts[f.id]}</span>
          </button>
        ))}
      </div>

      {items === undefined ? (
        <p className="text-stone-500">Lade …</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
          {sorted.length === 0 ? 'Noch keine Basen eingelagert.' : 'Keine Basen in diesem Filter.'}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {visible.map(({ item }) => (
            <PrepItemCard key={item.id} item={item} onEdit={() => setEditing({ item, isNew: false })} />
          ))}
        </div>
      )}

      {editing && (
        <Sheet title={editing.isNew ? 'Neue Basis' : 'Basis bearbeiten'} onClose={() => setEditing(null)}>
          <PrepItemForm initial={editing.item} isNew={editing.isNew} onDone={() => setEditing(null)} />
        </Sheet>
      )}
    </section>
  )
}
