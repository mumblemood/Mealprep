import { Plus, Trash2 } from 'lucide-react'
import { SHOPPING_CATEGORIES, type Ingredient, type PrepItem, type ShoppingCategory } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { NumberInput, Select, TextInput } from '../../components/ui/Field'
import { newId } from '../../lib/ids'
import { removeAt, updateAt } from './listUtils'

interface Props {
  value: Ingredient[]
  onChange: (next: Ingredient[]) => void
  /** Basen, die als „steckt bereits in …“ wählbar sind. Leer → Spalte ausgeblendet. */
  prepBases?: PrepItem[]
  addLabel?: string
}

export function IngredientRows({ value, onChange, prepBases = [], addLabel = 'Zutat' }: Props) {
  return (
    <div className="space-y-2">
      {value.map((ing, i) => (
        <div key={ing.id} className="grid grid-cols-6 gap-2 rounded-xl border border-stone-200 bg-stone-50 p-2 sm:grid-cols-12">
          <TextInput
            aria-label="Zutat"
            placeholder="Zutat"
            value={ing.name}
            onChange={(e) => onChange(updateAt(value, i, { name: e.target.value }))}
            className="col-span-6 sm:col-span-4"
          />
          <NumberInput
            aria-label="Menge"
            min={0}
            step="any"
            value={ing.amount}
            onValueChange={(n) => onChange(updateAt(value, i, { amount: n }))}
            className="col-span-2 sm:col-span-2"
          />
          <TextInput
            aria-label="Einheit"
            placeholder="g"
            value={ing.unit}
            list="ingredient-units"
            onChange={(e) => onChange(updateAt(value, i, { unit: e.target.value }))}
            className="col-span-2 sm:col-span-2"
          />
          <Select
            aria-label="Kategorie"
            value={ing.category}
            onChange={(e) => onChange(updateAt(value, i, { category: e.target.value as ShoppingCategory }))}
            className="col-span-2 sm:col-span-3"
          >
            {SHOPPING_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <IconButton label="Zutat entfernen" onClick={() => onChange(removeAt(value, i))} className="col-span-1 justify-self-end text-red-700 sm:col-span-1">
            <Trash2 className="size-4" />
          </IconButton>
          {prepBases.length > 0 && (
            <Select
              aria-label="Steckt in Baukasten-Basis"
              value={ing.coveredByPrepBaseId ?? ''}
              onChange={(e) => {
                const { coveredByPrepBaseId: _old, ...rest } = ing
                const next = e.target.value ? { ...rest, coveredByPrepBaseId: e.target.value } : rest
                onChange(value.map((x, j) => (j === i ? next : x)))
              }}
              className="col-span-5 text-sm sm:col-span-11"
            >
              <option value="">Muss gekauft werden</option>
              {prepBases.map((p) => (
                <option key={p.id} value={p.id}>
                  Steckt in „{p.name}“
                </option>
              ))}
            </Select>
          )}
        </div>
      ))}
      <datalist id="ingredient-units">
        {['g', 'kg', 'ml', 'l', 'Stk', 'EL', 'TL', 'Bund', 'Prise', 'Zehen', 'Dosen'].map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      <Button
        variant="ghost"
        onClick={() => onChange([...value, { id: newId(), name: '', amount: 0, unit: 'g', category: 'Gemüse' }])}
      >
        <Plus className="size-4" /> {addLabel}
      </Button>
    </div>
  )
}
