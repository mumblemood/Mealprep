import { useState, type FormEvent } from 'react'
import { PREP_CATEGORIES, type PrepCategory, type PrepItem } from '../../types'
import { Button } from '../../components/ui/Button'
import { Field, NumberInput, Select, TextArea, TextInput } from '../../components/ui/Field'
import { deletePrepItem, savePrepItem } from '../../db/repositories'
import { toISODate } from '../../lib/dates'
import { newId } from '../../lib/ids'

export function emptyPrepItem(): Omit<PrepItem, 'updatedAt'> {
  return {
    id: newId(),
    name: '',
    portionsAvailable: 1,
    unit: 'Portionen',
    frozenDate: toISODate(new Date()),
    shelfLifeDays: 90,
    category: 'Saucen & Basen',
    notes: '',
  }
}

interface Props {
  initial: Omit<PrepItem, 'updatedAt'>
  isNew: boolean
  onDone: () => void
}

export function PrepItemForm({ initial, isNew, onDone }: Props) {
  const [item, setItem] = useState(initial)
  const set = <K extends keyof typeof item>(key: K, value: (typeof item)[K]) => setItem((p) => ({ ...p, [key]: value }))
  const valid = item.name.trim() !== '' && item.shelfLifeDays > 0 && item.portionsAvailable >= 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    await savePrepItem({ ...item, name: item.name.trim() })
    onDone()
  }

  const remove = async () => {
    if (!window.confirm(`„${item.name}“ wirklich aus dem Tresor entfernen?`)) return
    await deletePrepItem(item.id)
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3">
      <Field label="Name" className="col-span-2">
        <TextInput value={item.name} onChange={(e) => set('name', e.target.value)} required autoFocus={isNew} placeholder="z. B. Curry-Würfel" />
      </Field>
      <Field label="Bestand">
        <NumberInput min={0} step={0.5} value={item.portionsAvailable} onValueChange={(n) => set('portionsAvailable', n)} />
      </Field>
      <Field label="Einheit">
        <TextInput value={item.unit} onChange={(e) => set('unit', e.target.value)} list="prep-units" />
        <datalist id="prep-units">
          <option value="Portionen" />
          <option value="Würfel" />
          <option value="Beutel" />
          <option value="Gläser" />
        </datalist>
      </Field>
      <Field label="Eingefroren am">
        <TextInput type="date" value={item.frozenDate} onChange={(e) => set('frozenDate', e.target.value)} required />
      </Field>
      <Field label="Haltbar (Tage)">
        <NumberInput min={1} value={item.shelfLifeDays} onValueChange={(n) => set('shelfLifeDays', n)} />
      </Field>
      <Field label="Kategorie" className="col-span-2">
        <Select value={item.category} onChange={(e) => set('category', e.target.value as PrepCategory)}>
          {PREP_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
      </Field>
      <Field label="Notizen" className="col-span-2">
        <TextArea value={item.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
      </Field>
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
