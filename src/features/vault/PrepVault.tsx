import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, HandHeart, Plus } from 'lucide-react'
import {
  STORAGE_LOCATION_LABELS,
  STORAGE_LOCATIONS,
  type PrepItem,
  type ShelfStatus,
  type StockBatch,
  type StockKind,
  type StorageLocation,
} from '../../types'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { Sheet } from '../../components/ui/Sheet'
import { listPrepItems, listRecipes, listStockBatches } from '../../db/repositories'
import { recipesByPrepItem } from '../../lib/baukasten'
import { recipesForDiet } from '../../lib/diet'
import { useMyDiet } from '../settings/useMyDiet'
import { prepItemRecipeId } from '../../lib/blockRecipes'
import { DEFAULT_PREP_RECIPES } from '../../seed/prepRecipes'
import { compareBatchesFifo, getBatchShelfInfo, isBatchActive, urgentBatches } from '../../lib/stock'
import { BatchForm } from './BatchForm'
import { BatchRow } from './BatchRow'
import { IntakeForm } from './IntakeForm'
import { PrepItemCard } from './PrepItemCard'
import { emptyPrepItem, PrepItemForm } from './PrepItemForm'
import { StockOverview } from './StockOverview'
import { SpiceRack } from '../spices/SpiceRack'
import { FridgeView } from '../pantry/FridgeView'
import { ChipRow, formatQty } from './stockUi'
import { useFeatures } from '../settings/useFeatures'

type View = 'items' | 'fridge' | 'locations' | 'spices'
type KindFilter = 'all' | StockKind
type StatusFilter = 'all' | ShelfStatus | 'empty'
type Editing =
  | { type: 'item'; item: Omit<PrepItem, 'updatedAt'>; isNew: boolean }
  | { type: 'batch'; itemId?: string; batch?: StockBatch }
  | { type: 'intake' }

const URGENCY: Record<StatusFilter, number> = { expired: 0, useSoon: 1, fresh: 2, empty: 3, all: 4 }

/** Routen: `#/vault` · `#/vault/fridge` (Kühlschrank: antippen, was da ist). */
export function PrepVault({ params = [] }: { params?: string[] }) {
  const items = useLiveQuery(() => listPrepItems(), [])
  const batches = useLiveQuery(() => listStockBatches(), [])
  const recipes = useLiveQuery(() => listRecipes(), [])
  const diet = useMyDiet() ?? 'all'
  const usedIn = useMemo(() => recipesByPrepItem(recipesForDiet(recipes ?? [], diet)), [recipes, diet])
  const recipeById = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const ownRecipe = (item: PrepItem) => {
    const id = prepItemRecipeId(item, recipes ?? [], DEFAULT_PREP_RECIPES)
    const r = id ? recipeById.get(id) : undefined
    return r && { id: r.id, name: r.name }
  }
  const [storedView, setStoredView] = useState<View>(params[0] === 'fridge' ? 'fridge' : 'items')
  const setView = (v: View) => {
    setStoredView(v)
    // Kühlschrank direkt verlinkbar halten, ohne einen Verlaufseintrag je Reiter
    window.history.replaceState(window.history.state, '', v === 'fridge' ? '#/vault/fridge' : '#/vault')
  }
  const linked = params[0]
  useEffect(() => {
    if (linked === 'fridge') setStoredView('fridge')
  }, [linked])
  const { useSoonHints, locations, bulkIntake, componentRecipes } = useFeatures()
  const view: View = storedView === 'locations' && !locations ? 'items' : storedView
  const [kind, setKind] = useState<KindFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [location, setLocation] = useState<StorageLocation | 'all'>('all')
  const [editing, setEditing] = useState<Editing | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  const itemMap = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items])
  const active = useMemo(() => (batches ?? []).filter(isBatchActive), [batches])
  const kindOf = (i: PrepItem) => i.kind ?? 'prep'
  const kindItems = useMemo(() => (items ?? []).filter((i) => kind === 'all' || kindOf(i) === kind), [items, kind])
  const kindBatches = useMemo(
    () => active.filter((b) => { const i = itemMap.get(b.itemId); return i && (kind === 'all' || kindOf(i) === kind) }),
    [active, itemMap, kind],
  )

  const compartments = useMemo(() => {
    const result = Object.fromEntries(STORAGE_LOCATIONS.map((l) => [l, new Set<string>()])) as Record<StorageLocation, Set<string>>
    for (const b of batches ?? []) if (b.compartment) result[b.location].add(b.compartment)
    return Object.fromEntries(STORAGE_LOCATIONS.map((l) => [l, [...result[l]].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }))])) as Record<
      StorageLocation,
      string[]
    >
  }, [batches])

  const rows = useMemo(() => {
    const byItem = new Map<string, StockBatch[]>()
    for (const b of active) byItem.set(b.itemId, [...(byItem.get(b.itemId) ?? []), b])
    return kindItems
      .map((item) => {
        const list = byItem.get(item.id) ?? []
        const first = [...list].sort(compareBatchesFifo)[0]
        const shelf = first ? getBatchShelfInfo(first) : undefined
        return { item, batches: list, status: (shelf?.status ?? 'empty') as StatusFilter, daysLeft: shelf?.daysLeft ?? Infinity }
      })
      .sort((a, b) => URGENCY[a.status] - URGENCY[b.status] || a.daysLeft - b.daysLeft || a.item.name.localeCompare(b.item.name, 'de'))
  }, [active, kindItems])

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: rows.length, fresh: 0, useSoon: 0, expired: 0, empty: 0 }
    for (const r of rows) c[r.status]++
    return c
  }, [rows])

  const urgent = useMemo(() => urgentBatches(kindBatches, itemMap, new Date(), 4), [kindBatches, itemMap])
  const visible = rows.filter((r) => status === 'all' || r.status === status)
  const prepPortions = active.filter((b) => kindOf(itemMap.get(b.itemId) ?? ({} as PrepItem)) === 'prep').reduce((s, b) => s + b.quantity, 0)
  const frozenCount = active.filter((b) => b.location === 'freezer').length
  const loading = items === undefined || batches === undefined

  const close = () => setEditing(null)

  return (
    <section>
      <PageHeader
        title="Vorrat"
        subtitle={`${formatQty(prepPortions)} ${componentRecipes ? 'Baukasten-Portionen' : 'vorgekochte Portionen'} · ${locations ? `${frozenCount} Einlagerungen im Gefrierschrank` : `${active.length} Einlagerungen`}`}
        actions={
          <>
            {bulkIntake && (
              <Button variant="secondary" onClick={() => setEditing({ type: 'intake' })}>
                <HandHeart className="size-4" /> Mehrere einlagern
              </Button>
            )}
            <Button onClick={() => setEditing({ type: 'item', item: emptyPrepItem(), isNew: true })}>
              <Plus className="size-4" /> Neu
            </Button>
          </>
        }
      />

      {flash && (
        <p role="status" className="mb-3 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-900 ring-1 ring-green-200">
          {flash}
        </p>
      )}

      {useSoonHints && urgent.length > 0 && (
        <section className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3" aria-label="Zuerst verbrauchen">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertTriangle className="size-4" aria-hidden /> Zuerst verbrauchen
          </h3>
          <ul className="-mx-2 mt-1 divide-y divide-amber-100">
            {urgent.map((e) => (
              <BatchRow key={e.batch.id} batch={e.batch} item={e.item} showName onOpen={() => setEditing({ type: 'batch', batch: e.batch })} />
            ))}
          </ul>
        </section>
      )}

      <div className={`mb-3 grid gap-1 rounded-xl bg-stone-200 p-1 ${locations ? 'grid-cols-4' : 'grid-cols-3'}`} role="tablist" aria-label="Ansicht">
        {(
          [
            ['items', 'Lebensmittel'],
            ['fridge', 'Kühlschrank'],
            ['locations', 'Lagerorte'],
            ['spices', 'Gewürzregal'],
          ] as const
        ).filter(([id]) => id !== 'locations' || locations).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => setView(id)}
            className={`min-h-11 rounded-lg px-0.5 text-[13px] font-medium sm:text-sm ${view === id ? 'bg-white shadow-sm' : 'text-stone-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === 'spices' ? (
        <SpiceRack />
      ) : view === 'fridge' ? (
        <FridgeView />
      ) : (
        <>
          <ChipRow<KindFilter>
            label="Nach Art filtern"
            value={kind}
            onChange={setKind}
            options={[
              { id: 'all', label: 'Alles' },
              { id: 'prep', label: componentRecipes ? 'Baukasten' : 'Vorgekocht' },
              { id: 'product', label: 'Produkte' },
            ]}
          />

          {view === 'items' ? (
            <ChipRow<StatusFilter>
              label="Nach Haltbarkeit filtern"
              value={status}
              onChange={setStatus}
              options={[
                { id: 'all', label: 'Alle', count: counts.all },
                { id: 'expired', label: 'Abgelaufen', count: counts.expired },
                { id: 'useSoon', label: 'Bald verbrauchen', count: counts.useSoon },
                { id: 'fresh', label: 'Frisch', count: counts.fresh },
                { id: 'empty', label: 'Leer', count: counts.empty },
              ]}
            />
          ) : (
            <ChipRow<StorageLocation | 'all'>
              label="Nach Lagerort filtern"
              value={location}
              onChange={setLocation}
              options={[
                { id: 'all', label: 'Alle Orte' },
                ...STORAGE_LOCATIONS.map((l) => ({ id: l, label: STORAGE_LOCATION_LABELS[l], count: kindBatches.filter((b) => b.location === l).length })),
              ]}
            />
          )}

          {loading ? (
            <p className="text-stone-500">Lade …</p>
          ) : view === 'locations' ? (
            <StockOverview batches={kindBatches} items={itemMap} location={location} onOpenBatch={(b) => setEditing({ type: 'batch', batch: b })} />
          ) : visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
              {rows.length === 0 ? 'Noch nichts im Vorrat.' : 'Nichts in diesem Filter.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {visible.map(({ item, batches: list }) => (
                <PrepItemCard
                  key={item.id}
                  item={item}
                  batches={list}
                  recipeNames={usedIn.get(item.id)?.map((r) => r.name)}
                  ownRecipe={ownRecipe(item)}
                  onEdit={() => setEditing({ type: 'item', item, isNew: false })}
                  onStore={() => setEditing({ type: 'batch', itemId: item.id })}
                  onOpenBatch={(b) => setEditing({ type: 'batch', batch: b })}
                />
              ))}
            </div>
          )}
        </>
      )}

      {editing?.type === 'item' && (
        <Sheet title={editing.isNew ? 'Neues Lebensmittel' : 'Lebensmittel bearbeiten'} onClose={close}>
          <PrepItemForm initial={editing.item} isNew={editing.isNew} compartments={compartments} recipes={recipes ?? []} onDone={close} />
        </Sheet>
      )}
      {editing?.type === 'batch' && (
        <Sheet title={editing.batch ? 'Einlagerung' : 'Einlagern'} onClose={close}>
          <BatchForm items={items ?? []} itemId={editing.itemId} batch={editing.batch} compartments={compartments} onDone={close} />
        </Sheet>
      )}
      {editing?.type === 'intake' && (
        <Sheet title="Mehrere einlagern" onClose={close}>
          <p className="mb-3 text-sm text-stone-600">
            Für Foodsharing-Abholungen oder große Kochaktionen: alles auf einmal erfassen. Bekannte Namen werden dem vorhandenen Lebensmittel zugeordnet.
          </p>
          <IntakeForm
            items={items ?? []}
            compartments={compartments}
            onDone={(msg) => {
              close()
              setFlash(msg)
              setTimeout(() => setFlash(null), 5000)
            }}
          />
        </Sheet>
      )}
    </section>
  )
}
