import { useState, type FormEvent } from 'react'
import { PREP_CATEGORIES, STOCK_KIND_LABELS, type PrepCategory, type PrepItem, type Recipe, type StockKind, type StorageLocation } from '../../types'
import { recipeKind } from '../../lib/recipeKind'
import { Button } from '../../components/ui/Button'
import { Field, NumberInput, Select, TextArea, TextInput } from '../../components/ui/Field'
import { deletePrepItem, savePrepItem, storeBatch } from '../../db/repositories'
import { toISODate } from '../../lib/dates'
import { newId } from '../../lib/ids'
import { computeExpiry, defaultShelfLifeDays } from '../../lib/stock'
import { LocationPicker, shelfLifeFor } from './BatchForm'
import { useFeatures } from '../settings/useFeatures'

export function emptyPrepItem(kind: StockKind = 'prep'): Omit<PrepItem, 'updatedAt'> {
  const category: PrepCategory = kind === 'prep' ? 'Saucen & Basen' : 'Sonstiges'
  return {
    id: newId(),
    name: '',
    portionsAvailable: 0,
    unit: kind === 'prep' ? 'Portionen' : 'Stück',
    frozenDate: toISODate(new Date()),
    shelfLifeDays: defaultShelfLifeDays(category, 'freezer'),
    category,
    kind,
    notes: '',
  }
}

interface Props {
  initial: Omit<PrepItem, 'updatedAt'>
  isNew: boolean
  compartments: Record<StorageLocation, string[]>
  /** Aktive Rezepte für die Auswahl „Rezept zum Selbermachen“. */
  recipes?: Recipe[]
  onDone: () => void
}

export function PrepItemForm({ initial, isNew, compartments, recipes = [], onDone }: Props) {
  const { locations, batchDetails } = useFeatures()
  const [item, setItem] = useState(initial)
  const set = <K extends keyof typeof item>(key: K, value: (typeof item)[K]) => setItem((p) => ({ ...p, [key]: value }))
  // Erste Einlagerung (nur beim Anlegen)
  const [quantity, setQuantity] = useState(1)
  const [location, setLocation] = useState<StorageLocation>('freezer')
  const [compartment, setCompartment] = useState('')
  const kind = item.kind ?? 'prep'
  // Baustein- und Kochbasis-Rezepte; ein bereits gewähltes Gericht bleibt wählbar.
  const recipeOptions = recipes.filter((r) => recipeKind(r) === 'component' || recipeKind(r) === 'base' || r.id === item.recipeId)
  const valid = item.name.trim() !== '' && item.shelfLifeDays > 0 && quantity >= 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    await savePrepItem({ ...item, name: item.name.trim() })
    if (isNew && quantity > 0) {
      await storeBatch({
        itemId: item.id,
        quantity,
        storedDate: item.frozenDate,
        expiresOn: computeExpiry(item.frozenDate, shelfLifeFor(item, location)),
        location,
        compartment,
        source: kind === 'prep' ? 'selfmade' : 'bought',
      })
    }
    onDone()
  }

  const remove = async () => {
    if (!window.confirm(`„${item.name}“ mit allen Einlagerungen aus dem Vorrat entfernen?`)) return
    await deletePrepItem(item.id)
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3">
      <div className="col-span-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Art">
        {(['prep', 'product'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => set('kind', k)}
            className={`min-h-11 rounded-xl text-sm font-medium ${kind === k ? 'bg-green-800 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-300'}`}
          >
            {STOCK_KIND_LABELS[k]}
          </button>
        ))}
      </div>
      <Field label="Name" className="col-span-2">
        <TextInput
          value={item.name}
          onChange={(e) => set('name', e.target.value)}
          required
          autoFocus={isNew}
          placeholder={kind === 'prep' ? 'z. B. Curry-Würfel' : 'z. B. Vollkornbrot'}
        />
      </Field>
      <Field label="Einheit">
        <TextInput value={item.unit} onChange={(e) => set('unit', e.target.value)} list="prep-units" />
        <datalist id="prep-units">
          <option value="Portionen" />
          <option value="Würfel" />
          <option value="Beutel" />
          <option value="Gläser" />
          <option value="Stück" />
          <option value="Packungen" />
        </datalist>
      </Field>
      <Field label="Haltbar gefroren (Tage)">
        <NumberInput min={1} value={item.shelfLifeDays} onValueChange={(n) => set('shelfLifeDays', n)} />
      </Field>
      <Field label="Kategorie" className="col-span-2">
        <Select
          value={item.category}
          onChange={(e) => {
            const category = e.target.value as PrepCategory
            setItem((p) => ({ ...p, category, ...(isNew ? { shelfLifeDays: defaultShelfLifeDays(category, 'freezer') } : {}) }))
          }}
        >
          {PREP_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
      </Field>
      {kind === 'prep' && (
        <Field label="Rezept zum Selbermachen" className="col-span-2">
          <Select value={item.recipeId ?? ''} onChange={(e) => set('recipeId', e.target.value || undefined)}>
            <option value="">Automatisch (gleichnamiges Rezept)</option>
            {recipeOptions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Notizen" className="col-span-2">
        <TextArea value={item.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
      </Field>

      {isNew && (
        <fieldset className="col-span-2 grid grid-cols-2 gap-3 rounded-xl border border-stone-200 p-3">
          <legend className="px-1 text-sm font-semibold">Erste Einlagerung</legend>
          <Field label="Menge (0 = nur anlegen)">
            <NumberInput min={0} step={0.5} value={quantity} onValueChange={setQuantity} />
          </Field>
          <Field label="Eingelagert am">
            <TextInput type="date" value={item.frozenDate} onChange={(e) => set('frozenDate', e.target.value)} required />
          </Field>
          {locations && (
            <div className="col-span-2">
              <LocationPicker value={location} onChange={setLocation} />
            </div>
          )}
          {batchDetails && (
            <Field label="Fach / Schublade" className="col-span-2">
              <TextInput value={compartment} onChange={(e) => setCompartment(e.target.value)} list="new-item-compartments" placeholder="optional" />
              <datalist id="new-item-compartments">
                {compartments[location].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
          )}
        </fieldset>
      )}

      <div className="col-span-2 mt-2 flex justify-between gap-2">
        {!isNew ? (
          <Button variant="danger" onClick={() => void remove()}>
            Löschen
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={!valid}>
          Speichern
        </Button>
      </div>
    </form>
  )
}
