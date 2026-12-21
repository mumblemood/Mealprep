import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import {
  PREP_CATEGORIES,
  STOCK_SOURCE_LABELS,
  STOCK_SOURCES,
  type PrepCategory,
  type PrepItem,
  type StockSource,
  type StorageLocation,
} from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, NumberInput, Select, TextInput } from '../../components/ui/Field'
import { bulkIntake } from '../../db/repositories'
import { toISODate } from '../../lib/dates'
import { newId } from '../../lib/ids'
import { computeExpiry, defaultShelfLifeDays, normalizeItemName } from '../../lib/stock'
import { LocationPicker, shelfLifeFor } from './BatchForm'
import { useFeatures } from '../settings/useFeatures'

interface Row {
  key: string
  name: string
  quantity: number
  unit: string
  category: PrepCategory
  expiresOn: string
  expiryTouched: boolean
}

const UNITS = ['Stück', 'Packungen', 'Beutel', 'Portionen', 'g', 'kg', 'Gläser', 'Brote']

interface Props {
  items: PrepItem[]
  compartments: Record<StorageLocation, string[]>
  onDone: (message: string) => void
}

/**
 * Schnellerfassung vieler Lebensmittel auf einmal – gedacht für Foodsharing-Abholungen
 * oder große Kochaktionen. Gemeinsame Angaben (Datum, Ort, Herkunft) gelten für alle Zeilen.
 */
export function IntakeForm({ items, compartments, onDone }: Props) {
  const { locations, batchDetails } = useFeatures()
  const today = toISODate(new Date())
  const [storedDate, setStoredDate] = useState(today)
  const [location, setLocation] = useState<StorageLocation>('freezer')
  const [compartment, setCompartment] = useState('')
  const [source, setSource] = useState<StockSource>('foodsharing')
  const byName = new Map(items.map((i) => [normalizeItemName(i.name), i]))

  const shelfLife = (row: Pick<Row, 'name' | 'category'>, loc = location) => {
    const known = byName.get(normalizeItemName(row.name))
    return known ? shelfLifeFor(known, loc) : defaultShelfLifeDays(row.category, loc)
  }
  const blankRow = (): Row => ({
    key: newId(),
    name: '',
    quantity: 1,
    unit: 'Stück',
    category: 'Sonstiges',
    expiresOn: computeExpiry(storedDate, defaultShelfLifeDays('Sonstiges', location)),
    expiryTouched: false,
  })
  const [rows, setRows] = useState<Row[]>(() => [blankRow()])

  const reExpire = (list: Row[], date: string, loc: StorageLocation) =>
    list.map((r) => (r.expiryTouched ? r : { ...r, expiresOn: computeExpiry(date, shelfLife(r, loc)) }))

  const setRow = (key: string, patch: Partial<Row>) =>
    setRows((list) =>
      list.map((r) => {
        if (r.key !== key) return r
        let next = { ...r, ...patch }
        if (patch.name !== undefined) {
          const known = byName.get(normalizeItemName(patch.name))
          if (known) next = { ...next, unit: known.unit, category: known.category }
        }
        if (!next.expiryTouched && (patch.name !== undefined || patch.category !== undefined))
          next.expiresOn = computeExpiry(storedDate, shelfLife(next))
        return next
      }),
    )

  const filled = rows.filter((r) => r.name.trim() && r.quantity > 0)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (filled.length === 0) return
    const res = await bulkIntake(
      filled.map((r) => {
        const known = byName.get(normalizeItemName(r.name))
        return {
          name: r.name,
          quantity: r.quantity,
          unit: r.unit.trim() || 'Stück',
          category: r.category,
          kind: known?.kind ?? (source === 'selfmade' ? 'prep' : 'product'),
          expiresOn: r.expiresOn,
          shelfLifeDays: defaultShelfLifeDays(r.category, 'freezer'),
        }
      }),
      { storedDate, location, compartment, source },
    )
    onDone(`${res.batches} ${res.batches === 1 ? 'Einlagerung' : 'Einlagerungen'} gespeichert${res.createdItems ? `, ${res.createdItems} neu angelegt` : ''}.`)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Eingelagert am" className={batchDetails ? undefined : 'col-span-2'}>
          <TextInput
            type="date"
            value={storedDate}
            onChange={(e) => {
              setStoredDate(e.target.value)
              if (e.target.value) setRows((l) => reExpire(l, e.target.value, location))
            }}
            required
          />
        </Field>
        {batchDetails && (
          <Field label="Herkunft">
            <Select value={source} onChange={(e) => setSource(e.target.value as StockSource)}>
              {STOCK_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {STOCK_SOURCE_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {locations && (
          <div className="col-span-2">
            <LocationPicker
              value={location}
              onChange={(l) => {
                setLocation(l)
                setRows((list) => reExpire(list, storedDate, l))
              }}
            />
          </div>
        )}
        {batchDetails && (
          <Field label="Fach / Schublade (für alle)" className="col-span-2">
            <TextInput value={compartment} onChange={(e) => setCompartment(e.target.value)} list="intake-compartments" placeholder="optional" />
            <datalist id="intake-compartments">
              {compartments[location].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
        )}
      </div>

      <datalist id="intake-names">
        {items.map((i) => (
          <option key={i.id} value={i.name} />
        ))}
      </datalist>
      <datalist id="intake-units">
        {UNITS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>

      <ol className="flex flex-col gap-3">
        {rows.map((r, idx) => (
          <li key={r.key} className="grid grid-cols-6 gap-2 rounded-xl border border-stone-200 p-3">
            <Field label={`Lebensmittel ${idx + 1}`} className="col-span-5">
              <TextInput value={r.name} onChange={(e) => setRow(r.key, { name: e.target.value })} list="intake-names" placeholder="z. B. Brötchen" />
            </Field>
            <div className="flex items-end justify-end">
              <IconButton label={`Zeile ${idx + 1} entfernen`} onClick={() => setRows((l) => (l.length > 1 ? l.filter((x) => x.key !== r.key) : [blankRow()]))}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
            <Field label="Menge" className="col-span-2">
              <NumberInput min={0} step={0.5} value={r.quantity} onValueChange={(n) => setRow(r.key, { quantity: n })} />
            </Field>
            <Field label="Einheit" className="col-span-4">
              <TextInput value={r.unit} onChange={(e) => setRow(r.key, { unit: e.target.value })} list="intake-units" />
            </Field>
            <Field label="Kategorie" className="col-span-3">
              <Select value={r.category} onChange={(e) => setRow(r.key, { category: e.target.value as PrepCategory })}>
                {PREP_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Haltbar bis / MHD" className="col-span-3">
              <TextInput type="date" value={r.expiresOn} onChange={(e) => setRow(r.key, { expiresOn: e.target.value, expiryTouched: true })} required />
            </Field>
          </li>
        ))}
      </ol>

      <Button variant="secondary" onClick={() => setRows((l) => [...l, blankRow()])}>
        <Plus className="size-4" /> Weiteres Lebensmittel
      </Button>

      <Button type="submit" disabled={filled.length === 0}>
        {filled.length <= 1 ? 'Einlagern' : `${filled.length} Lebensmittel einlagern`}
      </Button>
    </form>
  )
}
