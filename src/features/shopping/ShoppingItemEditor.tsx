import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { formatAmount } from '../recipes/listUtils'
import { parseAmount, SHOPPING_UNITS } from '../../lib/shoppingEdits'

export interface ShoppingItemDraft {
  name: string
  amount?: number
  unit: string
}

/**
 * Bearbeiten-Formular für einen Einkaufslisten-Eintrag (eigene und berechnete):
 * Name, Menge, Einheit. Zusätzliche Aktionen (Zurücksetzen, Entfernen) kommen über `extra`.
 */
export function ShoppingItemEditor({
  initial,
  onSave,
  onCancel,
  extra,
  nameLabel = 'Artikel',
}: {
  initial: ShoppingItemDraft
  onSave: (draft: ShoppingItemDraft) => void
  onCancel: () => void
  extra?: ReactNode
  nameLabel?: string
}) {
  const unitsId = useId()
  const [name, setName] = useState(initial.name)
  const [amount, setAmount] = useState(initial.amount !== undefined ? formatAmount(initial.amount).replace(/\./g, '') : '')
  const [unit, setUnit] = useState(initial.unit)
  const parsed = parseAmount(amount)
  const amountInvalid = amount.trim() !== '' && parsed === undefined
  const invalid = !name.trim() || amountInvalid

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (invalid) return
    onSave({
      name: name.trim(),
      ...(parsed !== undefined ? { amount: parsed } : {}),
      unit: parsed !== undefined ? unit.trim() : '',
    })
  }

  return (
    <form onSubmit={submit} className="space-y-2 bg-stone-50 p-3" aria-label={`${initial.name || 'Artikel'} bearbeiten`}>
      <Field label={nameLabel}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} autoFocus enterKeyHint="done" />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Menge">
          <TextInput
            inputMode="decimal"
            placeholder="z. B. 2"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={amountInvalid || undefined}
          />
        </Field>
        <Field label="Einheit">
          <TextInput list={unitsId} placeholder="g, Stk, Pck …" value={unit} onChange={(e) => setUnit(e.target.value)} />
        </Field>
      </div>
      <datalist id={unitsId}>
        {SHOPPING_UNITS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      {amountInvalid && <p className="text-sm text-red-700">Menge bitte als Zahl angeben, z. B. 1,5.</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" disabled={invalid}>
          Speichern
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Abbrechen
        </Button>
        {extra}
      </div>
    </form>
  )
}
