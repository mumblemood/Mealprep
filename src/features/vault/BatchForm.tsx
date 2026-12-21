import { useState, type FormEvent } from 'react'
import { Minus } from 'lucide-react'
import {
  STOCK_SOURCE_LABELS,
  STOCK_SOURCES,
  STORAGE_LOCATION_LABELS,
  STORAGE_LOCATIONS,
  type PrepItem,
  type StockBatch,
  type StockSource,
  type StorageLocation,
} from '../../types'
import { Button } from '../../components/ui/Button'
import { Field, NumberInput, Select, TextArea, TextInput } from '../../components/ui/Field'
import { deleteBatch, storeBatch, takeFromBatch, updateBatch } from '../../db/repositories'
import { toISODate } from '../../lib/dates'
import { batchLabel, computeExpiry, defaultShelfLifeDays } from '../../lib/stock'
import { formatQty, LOCATION_ICONS } from './stockUi'
import { useFeatures } from '../settings/useFeatures'

/** Haltbarkeit für ein Lebensmittel an einem Ort: im Gefrierschrank die eigene, sonst Richtwert. */
export function shelfLifeFor(item: Pick<PrepItem, 'shelfLifeDays' | 'category'>, location: StorageLocation): number {
  return location === 'freezer' ? item.shelfLifeDays : defaultShelfLifeDays(item.category, location)
}

export function LocationPicker({ value, onChange }: { value: StorageLocation; onChange: (l: StorageLocation) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Lagerort">
      {STORAGE_LOCATIONS.map((l) => {
        const Icon = LOCATION_ICONS[l]
        const active = l === value
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(l)}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium ${
              active ? 'bg-green-800 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-300'
            }`}
          >
            <Icon className="size-5" aria-hidden />
            {STORAGE_LOCATION_LABELS[l]}
          </button>
        )
      })}
    </div>
  )
}

interface Props {
  items: PrepItem[]
  /** Vorauswahl für eine neue Einlagerung. */
  itemId?: string
  /** Vorhandene Einlagerung bearbeiten. */
  batch?: StockBatch
  /** Bekannte Fächer je Ort, für Vorschläge. */
  compartments: Record<StorageLocation, string[]>
  onDone: () => void
}

export function BatchForm({ items, itemId, batch, compartments, onDone }: Props) {
  const { locations, batchDetails } = useFeatures()
  const today = toISODate(new Date())
  const firstItem = items.find((i) => i.id === (batch?.itemId ?? itemId)) ?? items[0]
  const [selectedId, setSelectedId] = useState(firstItem?.id ?? '')
  const item = items.find((i) => i.id === selectedId)
  const [quantity, setQuantity] = useState(batch?.quantity ?? 1)
  const [storedDate, setStoredDate] = useState(batch?.storedDate ?? today)
  const [location, setLocation] = useState<StorageLocation>(batch?.location ?? 'freezer')
  const [compartment, setCompartment] = useState(batch?.compartment ?? '')
  const [source, setSource] = useState<StockSource>(batch?.source ?? (firstItem?.kind === 'product' ? 'foodsharing' : 'selfmade'))
  const [notes, setNotes] = useState(batch?.notes ?? '')
  const [expiresOn, setExpiresOn] = useState(batch?.expiresOn ?? (firstItem ? computeExpiry(today, shelfLifeFor(firstItem, 'freezer')) : today))
  // Solange das Datum nicht von Hand gesetzt wurde, folgt es Einlagerungsdatum und Ort.
  const [expiryTouched, setExpiryTouched] = useState(Boolean(batch))
  const [takeAmount, setTakeAmount] = useState(1)

  const autoExpiry = (next: { item?: PrepItem; storedDate?: string; location?: StorageLocation }) => {
    if (expiryTouched) return
    const it = next.item ?? item
    if (!it) return
    setExpiresOn(computeExpiry(next.storedDate ?? storedDate, shelfLifeFor(it, next.location ?? location)))
  }

  const valid = Boolean(item) && quantity >= (batch ? 0 : 0.01) && storedDate !== '' && expiresOn !== ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid || !item) return
    const fields = { quantity, storedDate, expiresOn, location, compartment, source, notes }
    if (batch) await updateBatch({ ...batch, ...fields, itemId: item.id })
    else await storeBatch({ ...fields, itemId: item.id })
    onDone()
  }

  const take = async () => {
    if (!batch) return
    await takeFromBatch(batch.id, takeAmount)
    onDone()
  }

  const remove = async () => {
    if (!batch || !item) return
    if (!window.confirm(`Einlagerung ${batchLabel(batch.id)} von „${item.name}“ löschen?`)) return
    await deleteBatch(batch.id)
    onDone()
  }

  if (items.length === 0) return <p className="text-stone-600">Lege zuerst ein Lebensmittel an.</p>

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3">
      {batch ? (
        <div className="col-span-2 flex items-center justify-between rounded-xl bg-stone-100 p-3">
          <div>
            <p className="font-semibold">{item?.name}</p>
            <p className="text-xs text-stone-500">
              Etikett <span className="font-mono">{batchLabel(batch.id)}</span> · ursprünglich {formatQty(batch.initialQuantity)} {item?.unit}
            </p>
          </div>
        </div>
      ) : (
        <Field label="Lebensmittel" className="col-span-2">
          <Select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value)
              const next = items.find((i) => i.id === e.target.value)
              if (next) {
                autoExpiry({ item: next })
                setSource(next.kind === 'product' ? 'foodsharing' : 'selfmade')
              }
            }}
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.unit})
              </option>
            ))}
          </Select>
        </Field>
      )}

      {batch && batch.quantity > 0 && (
        <div className="col-span-2 flex items-end gap-2 rounded-xl border border-stone-200 p-3">
          <Field label={`Entnehmen (${item?.unit ?? ''})`} className="flex-1">
            <NumberInput min={0.5} step={0.5} max={batch.quantity} value={takeAmount} onValueChange={setTakeAmount} />
          </Field>
          <Button variant="secondary" onClick={() => void take()} disabled={takeAmount <= 0}>
            <Minus className="size-4" /> Entnehmen
          </Button>
        </div>
      )}

      <Field label={batch ? 'Menge (korrigieren)' : `Menge (${item?.unit ?? ''})`}>
        <NumberInput min={0} step={0.5} value={quantity} onValueChange={setQuantity} />
      </Field>
      <Field label="Eingelagert am">
        <TextInput
          type="date"
          value={storedDate}
          onChange={(e) => {
            setStoredDate(e.target.value)
            if (e.target.value) autoExpiry({ storedDate: e.target.value })
          }}
          required
        />
      </Field>

      {locations && (
        <div className="col-span-2">
          <span className="mb-1 block text-sm font-medium text-stone-600">Lagerort</span>
          <LocationPicker
            value={location}
            onChange={(l) => {
              setLocation(l)
              autoExpiry({ location: l })
            }}
          />
        </div>
      )}

      {batchDetails && (
        <Field label="Fach / Schublade">
          <TextInput value={compartment} onChange={(e) => setCompartment(e.target.value)} list={`compartments-${location}`} placeholder="z. B. Schublade 2" />
          <datalist id={`compartments-${location}`}>
            {compartments[location].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      )}
      <Field label="Haltbar bis / MHD" className={batchDetails ? undefined : 'col-span-2'}>
        <TextInput
          type="date"
          value={expiresOn}
          onChange={(e) => {
            setExpiresOn(e.target.value)
            setExpiryTouched(true)
          }}
          required
        />
      </Field>

      {batchDetails && (
        <Field label="Herkunft" className="col-span-2">
          <Select value={source} onChange={(e) => setSource(e.target.value as StockSource)}>
            {STOCK_SOURCES.map((s) => (
              <option key={s} value={s}>
                {STOCK_SOURCE_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Notiz" className="col-span-2">
        <TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="z. B. ohne Salz, für Gäste" />
      </Field>

      <div className="col-span-2 mt-2 flex justify-between gap-2">
        {batch ? (
          <Button variant="danger" onClick={() => void remove()}>
            Löschen
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={!valid}>
          {batch ? 'Speichern' : 'Einlagern'}
        </Button>
      </div>
    </form>
  )
}
